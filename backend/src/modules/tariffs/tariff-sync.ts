import { randomUUID } from "node:crypto";
import { logger } from "../../logging/logger";
import { resourceId, type AneelTariffSource } from "./aneel-source";
import { brasiliaDate, normalizeTariff, sha256, TariffError, type OfficialTariff } from "./official-tariff";
import { verifySnapshotSize, type TariffRepository } from "./tariff.repository";

type Options = { dryRun?: boolean; force?: boolean; signal?: AbortSignal; now?: Date; minimumDistributors?: number };
type Counts = { inserted: number; updated: number; unchanged: number; rejected: number };
type SyncReport = Counts & {
  status: "SUCCESS" | "UNCHANGED" | "LOCKED";
  received?: number; valid?: number; distributors?: number;
};

function groupByDistributor(rows: Iterable<OfficialTariff>) {
  const grouped = new Map<string, OfficialTariff[]>();
  for (const row of rows) {
    const group = grouped.get(row.distributorCnpj);
    if (group) group.push(row); else grouped.set(row.distributorCnpj, [row]);
  }
  return grouped;
}

export async function syncOfficialTariffs(source: Pick<AneelTariffSource, "metadata" | "read">, store: TariffRepository, options: Options = {}) {
  const executionId = randomUUID();
  const started = Date.now();
  const now = options.now ?? new Date();
  const signal = options.signal ?? AbortSignal.timeout(20_000);
  const dryRun = options.dryRun ?? false;
  const finish = <T extends object>(report: T) => ({ executionId, dryRun, durationMs: Date.now() - started, ...report });
  let acquired = false;
  let rejected = 0;
  let received = 0;
  logger.info("tariff.sync.started", { executionId, dryRun });
  try {
    if (!dryRun) {
      acquired = await store.acquire(executionId, 180_000);
      if (!acquired) {
        logger.info("tariff.sync.lock_unavailable", { executionId });
        return finish<SyncReport>({ status: "LOCKED", inserted: 0, updated: 0, unchanged: 0, rejected: 0 });
      }
    }
    const state = await store.state();
    const metadata = await source.metadata(signal);
    const checkAt = new Date();
    const lastImport = state?.lastSuccessfulImportAt?.getTime() ?? 0;
    const revalidate = started - lastImport >= 7 * 24 * 60 * 60 * 1000;
    logger.info("tariff.source.checked", { executionId, version: metadata.version, sourceLastModified: metadata.lastModified });
    if (!options.force && !revalidate && state?.sourceVersion === metadata.version) {
      if (!dryRun) await store.finish(executionId, { status: "UNCHANGED", lastSuccessfulCheckAt: checkAt,
        counts: { inserted: 0, updated: 0, unchanged: state.recordCount ?? 0, rejected: 0 } });
      const report = finish<SyncReport>({ status: "UNCHANGED", inserted: 0, updated: 0, unchanged: state.recordCount ?? 0, rejected: 0 });
      logger.info("tariff.source.unchanged", report);
      return report;
    }
    if (state?.sourceLastModified && metadata.lastModified < state.sourceLastModified) throw new TariffError("SOURCE_VERSION_REGRESSED");
    const raw = await source.read(metadata, signal);
    received = raw.length;
    const latestMetadata = await source.metadata(signal);
    if (latestMetadata.version !== metadata.version) throw new TariffError("SOURCE_CHANGED_DURING_READ");
    const sourceRows = new Map<string, OfficialTariff>();
    for (const row of raw) {
      try {
        const tariff = normalizeTariff(row);
        if (!tariff) throw new TariffError("UNFILTERED_RECORD");
        const old = sourceRows.get(tariff.id);
        if (old && old.fingerprint !== tariff.fingerprint) throw new TariffError("CONFLICTING_RECORD");
        sourceRows.set(tariff.id, tariff);
      } catch (error) {
        rejected++;
        if (rejected === 1) logger.warn("tariff.import.invalid_record", {
          executionId, reason: error instanceof TariffError ? error.message : "INVALID_RECORD",
        });
      }
    }
    if (rejected) throw new TariffError("RECORDS_REJECTED");
    const groups = groupByDistributor(sourceRows.values());
    const today = brasiliaDate(now);
    if (groups.size < (options.minimumDistributors ?? 100)
        || ![...sourceRows.values()].some(row => row.validFrom <= today && row.validTo >= today)) throw new TariffError("INSUFFICIENT_COVERAGE");

    const previous = await store.records();
    const merged = new Map(previous.map(row => [row.id, row]));
    // The full B1 extract should still contain all unexpired records. An unexplained
    // disappearance could indicate a partial import or a change of official identity.
    if (previous.some(row => row.validTo >= today && !sourceRows.has(row.id))) throw new TariffError("COVERAGE_REGRESSION");
    const changed: OfficialTariff[] = [];
    const changes = [];
    let inserted = 0, updated = 0, unchanged = 0;
    for (const row of sourceRows.values()) {
      const old = merged.get(row.id);
      if (old?.fingerprint === row.fingerprint) { unchanged++; continue; }
      if (old) updated++; else inserted++;
      changed.push(row);
      merged.set(row.id, row);
      const previousRate = old ?? groups.get(row.distributorCnpj)?.filter(item => item.validTo < row.validFrom)
        .sort((a, b) => b.validTo.localeCompare(a.validTo))[0];
      if (previousRate && row.validTo >= today && previousRate.tariffPerKwh !== row.tariffPerKwh) {
        const variationPercent = (row.tariffPerKwh / previousRate.tariffPerKwh - 1) * 100;
        changes.push({ distributorCnpj: row.distributorCnpj, profile: row.profile, validFrom: row.validFrom, resolution: row.resolution,
          previousRate: previousRate.tariffPerKwh, rate: row.tariffPerKwh, variationPercent });
      }
    }
    for (const rows of groups.values()) {
      const relevant = rows.filter(row => row.validTo >= today).sort((a, b) => a.validFrom.localeCompare(b.validFrom));
      if (relevant.some((row, index) => index > 0 && relevant[index - 1].validTo >= row.validFrom)) {
        throw new TariffError("AMBIGUOUS_VALIDITY");
      }
    }
    verifySnapshotSize([...merged.values()]);
    const contentHash = sha256(JSON.stringify([...sourceRows.values()].map(row => row.fingerprint).sort()));
    signal.throwIfAborted();
    // Values, source metadata and lock release become visible in one atomic update.
    const counts = { inserted, updated, unchanged, rejected };
    const status = changed.length ? "SUCCESS" : "UNCHANGED";
    if (!dryRun) {
      await store.finish(executionId, {
        status, counts, lastSuccessfulCheckAt: checkAt, lastSuccessfulImportAt: new Date(),
        sourceVersion: metadata.version, sourceLastModified: metadata.lastModified, sourceResourceId: resourceId,
        sourceHash: metadata.hash ?? null, contentHash,
        recordCount: merged.size, distributorCount: groups.size,
      }, changed);
    }
    for (const variation of changes.sort((a, b) => Math.abs(b.variationPercent) - Math.abs(a.variationPercent)).slice(0, 20)) {
      (Math.abs(variation.variationPercent) > 30 ? logger.warn : logger.info)("tariff.rate.changed", { executionId, dryRun, ...variation });
    }
    const report = finish<SyncReport>({ status, received, valid: sourceRows.size, distributors: groups.size, ...counts });
    logger.info("tariff.sync.completed", report);
    return report;
  } catch (error) {
    const reason = error instanceof TariffError ? error.message : signal.aborted ? "DEADLINE" : "SOURCE_OR_STORAGE_FAILURE";
    if (acquired) await store.fail(executionId, reason, rejected).catch(() => undefined);
    logger.error("tariff.sync.failed", finish({ reason, received, rejected }));
    throw error;
  }
}
