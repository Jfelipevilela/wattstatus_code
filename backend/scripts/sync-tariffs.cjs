const { MongoClient } = require("mongodb");
const { AneelTariffSource } = require("../dist/modules/tariffs/aneel-source");
const { TariffRepository } = require("../dist/modules/tariffs/tariff.repository");
const { syncOfficialTariffs } = require("../dist/modules/tariffs/tariff-sync");

async function main() {
  const flags = process.argv.slice(2);
  const portFlags = flags.filter(arg => arg.startsWith("--port="));
  if (new Set(flags).size !== flags.length || portFlags.length > 1 ||
      flags.some(arg => !["--apply", "--dry-run", "--force", "--allow-csv"].includes(arg) && !/^--port=\d{2,5}$/.test(arg)) ||
      (flags.includes("--apply") && flags.includes("--dry-run"))) throw new Error("INVALID_ARGS");
  const port = Number(portFlags[0]?.split("=")[1] ?? 27017);
  if (port < 1024 || port > 65535) throw new Error("INVALID_PORT");
  // Administrative CLI deliberately ignores production credentials and uses an isolated database.
  const client = new MongoClient(`mongodb://127.0.0.1:${port}`, { timeoutMS: 4000, serverSelectionTimeoutMS: 3000 });
  try {
    const allowCsv = flags.includes("--allow-csv");
    const result = await syncOfficialTariffs(new AneelTariffSource(fetch, allowCsv), new TariffRepository(client.db("wattstatus_tariff_dev")), {
      dryRun: !flags.includes("--apply"), force: flags.includes("--force"),
      signal: AbortSignal.timeout(allowCsv ? 120_000 : 60_000),
    });
    if (result.status === "LOCKED") process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main().catch(() => {
  console.error("Sincronização tarifária não concluída. Confira os eventos do job e o MongoDB local.");
  process.exitCode = 1;
});
