const assert = require("node:assert/strict");
const { test } = require("node:test");

const fixtures = {
  DatGeracaoConjuntoDados: "2026-11-24", DscREH: "RESOLUÇÃO HOMOLOGATÓRIA Nº 100",
  SigAgente: "EXEMPLO", NumCNPJDistribuidora: "11222333000181",
  DatInicioVigencia: "2026-11-01", DatFimVigencia: "2026-11-30",
  DscBaseTarifaria: "Tarifa de Aplicação", DscSubGrupo: "B1",
  DscModalidadeTarifaria: "Convencional", DscClasse: "Residencial",
  DscSubClasse: "Residencial", DscDetalhe: "Não se aplica",
  NomPostoTarifario: "Não se aplica", SigAgenteAcessante: "Não se aplica",
  DscUnidadeTerciaria: "MWh", VlrTE: "300,00", VlrTUSD: "450.00",
};

test("ANEEL: converte TE e TUSD preservando zero, precisão e correções", () => {
  const { normalizeTariff } = require("../dist/modules/tariffs/official-tariff");
  const tariff = normalizeTariff(fixtures);
  assert.equal(tariff.tariffPerKwh, 0.75);
  assert.equal(normalizeTariff({ ...fixtures, VlrTE: ",00" }).tariffPerKwh, 0.45);
  const correction = normalizeTariff({ ...fixtures, VlrTE: "301,01", DatFimVigencia: "2026-11-29" });
  assert.equal(correction.tariffPerKwh, 0.75101);
  assert.equal(correction.id, tariff.id);
  assert.notEqual(correction.fingerprint, tariff.fingerprint);
  assert.equal(normalizeTariff({ ...fixtures, DatGeracaoConjuntoDados: "2026-11-25" }).fingerprint, tariff.fingerprint);
});

test("ANEEL: exclui perfis especiais e rejeita registros residenciais inválidos", () => {
  const { normalizeTariff } = require("../dist/modules/tariffs/official-tariff");
  for (const fields of [{ DscDetalhe: "SCEE" }, { DscModalidadeTarifaria: "Branca" }, { DscSubClasse: "Baixa Renda" }, { DscClasse: "Comercial" }]) {
    assert.equal(normalizeTariff({ ...fixtures, ...fields }), null);
  }
  for (const fields of [{ DscUnidadeTerciaria: "kW" }, { VlrTE: "" }, { VlrTE: "NaN" }, { VlrTUSD: null }, { VlrTE: "1.200,00" },
    { NumCNPJDistribuidora: "11222333000182" }, { DatInicioVigencia: "2026-02-29" }, { DatFimVigencia: "2026-10-31" }]) {
    assert.throws(() => normalizeTariff({ ...fixtures, ...fields }));
  }
});

test("ANEEL: vigência civil inclui a data final e não mistura distribuidoras", () => {
  const { normalizeTariff, vigente, brasiliaDate } = require("../dist/modules/tariffs/official-tariff");
  const previous = normalizeTariff(fixtures);
  const future = normalizeTariff({ ...fixtures, DatInicioVigencia: "2026-12-01", DatFimVigencia: "2027-11-30", VlrTE: "340" });
  const other = normalizeTariff({ ...fixtures, NumCNPJDistribuidora: "11444777000161", VlrTE: "150" });
  const rows = [previous, future, other];
  assert.equal(vigente(rows, previous.distributorCnpj, brasiliaDate(new Date("2026-12-01T02:59:59Z"))).tariffPerKwh, 0.75);
  assert.equal(vigente(rows, previous.distributorCnpj, brasiliaDate(new Date("2026-12-01T03:00:00Z"))).tariffPerKwh, 0.79);
  assert.equal(vigente(rows, other.distributorCnpj, "2026-11-30").tariffPerKwh, 0.6);
  assert.equal(vigente(rows, other.distributorCnpj, "2026-12-01"), undefined);
  const overlap = normalizeTariff({ ...fixtures, DscREH: "DESPACHO Nº 100", VlrTE: "302" });
  assert.equal(vigente([...rows, overlap], previous.distributorCnpj, "2026-11-30"), undefined);
});

test("CEA: proveniência ausente só é reparada para a tarifa conferida no ato e na prorrogação", () => {
  const { normalizeTariff } = require("../dist/modules/tariffs/official-tariff");
  const row = { ...fixtures, DscREH: null, SigAgente: "CEA", NumCNPJDistribuidora: "05965546000109",
    DatInicioVigencia: "2026-04-13", DatFimVigencia: "2027-05-24", VlrTE: "41,05", VlrTUSD: "784,10" };
  const tariff = normalizeTariff(row);
  assert.equal(tariff.tariffPerKwh, 0.82515);
  assert.match(tariff.resolution, /3\.572\/2026.*3\.601\/2026/);
  assert.equal(tariff.id, normalizeTariff({ ...row, DscREH: "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.572, DE 7 DE ABRIL DE 2026" }).id);
  for (const change of [{ VlrTE: "41,06" }, { DatFimVigencia: "2027-05-25" }, { NumCNPJDistribuidora: fixtures.NumCNPJDistribuidora }]) {
    assert.throws(() => normalizeTariff({ ...row, ...change }));
  }
});

test("DataStore: exige ordenação e completude, sem aceitar páginas repetidas", async () => {
  const { AneelTariffSource } = require("../dist/modules/tariffs/aneel-source");
  const envelope = result => new Response(JSON.stringify({ success: true, result }), { headers: { "content-type": "application/json" } });
  const fields = Object.keys(fixtures).map(id => ({ id }));
  let repeat = false;
  const source = new AneelTariffSource(async url => {
    const offset = Number(url.searchParams.get("offset"));
    assert.equal(url.searchParams.get("sort"), "_id asc");
    assert.equal(JSON.parse(url.searchParams.get("filters")).DscDetalhe, "Não se aplica");
    const records = offset === 0
      ? Array.from({ length: 500 }, (_, index) => ({ ...fixtures, _id: index + 1 }))
      : [{ ...fixtures, _id: repeat ? 500 : 501 }];
    return envelope({ records, total: 501, fields });
  });
  const meta = { generatedOn: "2026-11-24", version: "fixture", datastoreActive: true };
  assert.equal((await source.read(meta, AbortSignal.timeout(5000))).length, 501);
  repeat = true;
  await assert.rejects(source.read(meta, AbortSignal.timeout(5000)), /PAGE_ORDER/);
});

test("CSV: lê separador e aspas entre chunks e rejeita conteúdo truncado", async () => {
  const { readAneelCsv } = require("../dist/modules/tariffs/aneel-source");
  const { officialFields } = require("../dist/modules/tariffs/official-tariff");
  const encode = row => officialFields.map(field => '"' + row[field].replaceAll('"', '""') + '"').join(";");
  const header = officialFields.map(field => '"' + field + '"').join(";") + "\r\n";
  const csv = header + encode({ ...fixtures, SigAgente: 'EXEMPLO; "SUL"' }) + "\r\n" + encode({ ...fixtures, DscDetalhe: "SCEE" });
  const stream = async function* (content) { for (const byte of Buffer.from(content)) yield Uint8Array.of(byte); };
  const result = await readAneelCsv(stream(csv), undefined, undefined);
  assert.equal(result.length, 1);
  assert.equal(result[0].SigAgente, 'EXEMPLO; "SUL"');
  await assert.rejects(readAneelCsv(stream(csv.slice(0, -1)), undefined, undefined), /CSV_INVALID/);
});

const isolatedPort = process.env.TEST_TARIFF_MONGO_PORT;
const mongoTest = (name, callback) => test(name, {
  skip: !isolatedPort || !/^\d{4,5}$/.test(isolatedPort) || isolatedPort === "27017",
}, async () => {
  const { MongoClient } = require("mongodb");
  const { randomUUID } = require("node:crypto");
  const { TariffRepository } = require("../dist/modules/tariffs/tariff.repository");
  const client = new MongoClient(`mongodb://127.0.0.1:${isolatedPort}`, { serverSelectionTimeoutMS: 3000 });
  const db = client.db(`wattstatus_tariff_test_${randomUUID().replaceAll("-", "")}`);
  try { await callback(new TariffRepository(db), db); } finally { await client.close(); }
});

function syntheticPublication() {
  let version = "version1";
  let rows = [fixtures, { ...fixtures, DatInicioVigencia: "2026-12-01", DatFimVigencia: "2027-11-30", VlrTE: "340" }];
  let unavailable = false;
  let reads = 0;
  return {
    source: {
      metadata: async () => ({ generatedOn: "2026-11-24", lastModified: "2026-11-24T10:05:10", version, datastoreActive: true }),
      read: async () => { reads++; if (unavailable) throw new Error("unavailable"); return rows; },
    },
    replace: (value, nextRows) => { version = value; rows = nextRows; },
    fail: () => { unavailable = true; },
    reads: () => reads,
  };
}

mongoTest("Mongo real: simulação, idempotência, correção e transição futura", async (store, db) => {
  const { syncOfficialTariffs } = require("../dist/modules/tariffs/tariff-sync");
  const publication = syntheticPublication();
  const run = options => syncOfficialTariffs(publication.source, store, { ...options, minimumDistributors: 1, now: new Date("2026-11-24T14:00:00Z") });
  assert.equal((await run({ dryRun: true })).inserted, 2);
  assert.deepEqual(await db.listCollections().toArray(), []);

  await db.collection("user_settings").insertOne({ tariffValue: 1.25 });
  await db.collection("energy_samples").insertOne({ costEstimated: 17 });
  assert.equal((await run({})).inserted, 2);
  assert.equal((await run({})).status, "UNCHANGED");
  assert.equal(publication.reads(), 2); // Simulação e primeira publicação.
  assert.equal((await store.findCurrent("11222333000181", "2026-11-30")).tariffPerKwh, 0.75);
  assert.equal((await store.findCurrent("11222333000181", "2026-12-01")).tariffPerKwh, 0.79);
  const future = { ...fixtures, DatInicioVigencia: "2026-12-01", DatFimVigencia: "2027-11-30", VlrTE: "340" };
  publication.replace("version2", [{ ...fixtures, VlrTE: "315" }, future, future]);
  assert.equal((await run({})).updated, 1);
  assert.equal((await store.state()).recordCount, 2);
  assert.equal((await store.findCurrent("11222333000181", "2026-11-30")).tariffPerKwh, 0.765);
  assert.equal(await store.findCurrent("11444777000161", "2026-11-30"), undefined);
  assert.equal((await db.collection("user_settings").findOne()).tariffValue, 1.25);
  assert.equal((await db.collection("energy_samples").findOne()).costEstimated, 17);
});

mongoTest("Mongo real: lote vazio, conflito, perda de cobertura e falha preservam publicação", async store => {
  const { syncOfficialTariffs } = require("../dist/modules/tariffs/tariff-sync");
  const publication = syntheticPublication();
  const run = (repo = store) => syncOfficialTariffs(publication.source, repo, {
    minimumDistributors: 1, now: new Date("2026-11-24T14:00:00Z"),
  });
  await run();
  for (const badRows of [[], [fixtures], [fixtures, { ...fixtures, VlrTE: "999" }], [{ ...fixtures, DscUnidadeTerciaria: "kW" }]]) {
    publication.replace("invalid", badRows);
    await assert.rejects(run());
    assert.equal((await store.state()).sourceVersion, "version1");
  }
  publication.replace("write-failure", [fixtures, { ...fixtures, DatInicioVigencia: "2026-12-01", DatFimVigencia: "2027-11-30" }]);
  const failingStore = Object.create(store);
  failingStore.finish = async () => { throw new Error("write failed"); };
  await assert.rejects(run(failingStore), /write failed/);
  publication.fail();
  await assert.rejects(run(), /unavailable/);
  assert.equal((await store.state()).status, "FAILED");
  assert.equal((await store.state()).sourceVersion, "version1");
  assert.equal((await store.findCurrent("11222333000181", "2026-11-24")).tariffPerKwh, 0.75);
});

mongoTest("Mongo real: expiração impede que o proprietário antigo publique", async (store, db) => {
  const first = "worker-1", second = "worker-2";
  const results = await Promise.all([store.acquire(first, 30000), store.acquire(second, 30000)]);
  assert.equal(results.filter(Boolean).length, 1);
  const owner = results[0] ? first : second;
  const next = results[0] ? second : first;
  await db.collection("official_tariffs").updateOne({ _id: "aneel-b1" }, { $set: { "lock.expiresAt": new Date(0) } });
  assert.equal(await store.acquire(next, 30000), true);
  await assert.rejects(store.finish(owner, { status: "UNCHANGED" }), /LOCK_LOST/);
  await store.fail(owner, "STALE");
  assert.equal(await store.acquire(owner, 30000), false);
  await store.finish(next, { status: "UNCHANGED" });
  assert.equal(await store.acquire(owner, 30000), true);
});
