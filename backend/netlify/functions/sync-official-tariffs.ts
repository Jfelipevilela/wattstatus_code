import { schedule } from "@netlify/functions";
import { MongoClient } from "mongodb";
import { logger } from "../../src/logging/logger";
import { AneelTariffSource } from "../../src/modules/tariffs/aneel-source";
import { TariffRepository } from "../../src/modules/tariffs/tariff.repository";
import { syncOfficialTariffs } from "../../src/modules/tariffs/tariff-sync";

export const handler = schedule("0 9 * * *", async () => {
  if (process.env.TARIFF_SYNC_ENABLED !== "true") return { statusCode: 200 };
  const uri = process.env.TARIFF_SYNC_MONGO_URL;
  const database = process.env.MONGO_DB_NAME;
  if (!uri || !database) {
    logger.error("tariff.sync.configuration_missing");
    return { statusCode: 503 };
  }
  const signal = AbortSignal.timeout(19_000);
  let client: MongoClient | undefined;
  try {
    client = new MongoClient(uri, { timeoutMS: 2500, serverSelectionTimeoutMS: 2500, maxPoolSize: 2 });
    await syncOfficialTariffs(new AneelTariffSource(), new TariffRepository(client.db(database)), { signal });
    return { statusCode: 200 };
  } catch {
    logger.error("tariff.schedule.failed");
    return { statusCode: 503 };
  } finally {
    await client?.close();
  }
});
