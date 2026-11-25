import { BSON, MongoServerError, type Collection, type Db, type Document } from "mongodb";
import { brasiliaDate, civilDate, validCnpj, vigente, TariffError, type OfficialTariff } from "./official-tariff";

type Counts = { inserted: number; updated: number; unchanged: number; rejected: number };
export type SyncState = {
  status: "SUCCESS" | "UNCHANGED" | "FAILED";
  lastAttemptAt: Date;
  lastSuccessfulCheckAt?: Date;
  lastSuccessfulImportAt?: Date;
  sourceVersion?: string;
  sourceResourceId?: string;
  sourceLastModified?: string;
  sourceHash?: string | null;
  contentHash?: string;
  recordCount?: number;
  distributorCount?: number;
  counts?: Counts;
  reason?: string;
};
type TariffDocument = {
  _id: "aneel-b1";
  lock?: { owner: string; expiresAt: Date };
  state?: SyncState;
  rows?: Record<string, Record<string, OfficialTariff>>;
};
const id = "aneel-b1";
const _id = { _id: id } as const;

export class TariffRepository {
  private readonly collection: Collection<TariffDocument>;
  constructor(db: Db) {
    this.collection = db.collection<TariffDocument>("official_tariffs", {
      readPreference: "primary", readConcern: { level: "majority" }, writeConcern: { w: "majority" },
    });
  }

  async state() {
    return (await this.collection.findOne(_id, { projection: { state: 1 } }))?.state;
  }

  async records() {
    const doc = await this.collection.findOne(_id, { projection: { rows: 1 } });
    return Object.values(doc?.rows ?? {}).flatMap(rows => Object.values(rows));
  }

  async findCurrent(cnpj: string, date = brasiliaDate()) {
    if (!validCnpj(cnpj)) return undefined;
    const doc = await this.collection.findOne(_id, { projection: { [`rows.${cnpj}`]: 1 } });
    return vigente(Object.values(doc?.rows?.[cnpj] ?? {}), cnpj, civilDate(date));
  }

  async acquire(owner: string, leaseMs: number) {
    try { await this.collection.updateOne(_id, { $setOnInsert: { rows: {} } }, { upsert: true }); }
    catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
    }
    const result = await this.collection.updateOne({
      ..._id, $expr: { $lte: [{ $ifNull: ["$lock.expiresAt", new Date(0)] }, "$$NOW"] },
    }, [{ $set: {
      lock: { owner: { $literal: owner }, expiresAt: { $add: ["$$NOW", leaseMs] } },
      "state.lastAttemptAt": "$$NOW",
    } }]);
    return result.modifiedCount === 1;
  }

  private owned(owner: string) {
    return { ..._id, "lock.owner": owner, $expr: { $gt: ["$lock.expiresAt", "$$NOW"] } };
  }

  async finish(owner: string, state: Partial<SyncState>, changed: OfficialTariff[] = []) {
    const set: Document = Object.fromEntries(Object.entries(state).map(([key, value]) => [`state.${key}`, value]));
    for (const row of changed) {
      if (!/^[a-f0-9]{64}$/.test(row.id) || !validCnpj(row.distributorCnpj)) throw new TariffError("INVALID_RECORD_KEY");
      set[`rows.${row.distributorCnpj}.${row.id}`] = row;
    }
    const result = await this.collection.updateOne(this.owned(owner), { $set: set, $unset: { lock: "", "state.reason": "" } });
    if (result.matchedCount !== 1) throw new TariffError("LOCK_LOST");
  }

  async fail(owner: string, reason: string, rejected = 0) {
    await this.collection.updateOne(this.owned(owner), {
      $set: { "state.status": "FAILED", "state.reason": reason, "state.counts": { inserted: 0, updated: 0, unchanged: 0, rejected } },
      $unset: { lock: "" },
    });
  }
}

export function verifySnapshotSize(rows: OfficialTariff[]) {
  // Leave ample room below MongoDB's 16 MiB BSON limit for metadata and update paths.
  if (rows.length > 10_000 || BSON.calculateObjectSize({ rows }) > 6 * 1024 * 1024) throw new TariffError("SNAPSHOT_LIMIT");
}
