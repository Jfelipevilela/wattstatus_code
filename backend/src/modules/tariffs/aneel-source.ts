import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { civilDate, officialFields, residentialFilters, sha256, TariffError } from "./official-tariff";

const origin = "https://dadosabertos.aneel.gov.br";
export const dataset = "tarifas-distribuidoras-energia-eletrica";
export const datasetId = "5a583f3e-1646-4f67-bf0f-69db4203e89e";
export const resourceId = "fcf2906c-7c32-4b9b-a637-054e7a5234f4";
const csvUrl = `${origin}/dataset/${datasetId}/resource/${resourceId}/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv`;
const pageSize = 500;
const maxRecords = 6_000;
const csvLimit = 128 * 1024 * 1024;
type RawRow = Record<string, unknown>;
class AneelUnavailable extends TariffError {}

const resource = z.object({
  id: z.literal(resourceId), format: z.literal("CSV"), url: z.literal(csvUrl),
  datastore_active: z.boolean(), last_modified: z.string().datetime({ local: true }),
  hash: z.string().max(128).nullish(), size: z.number().int().positive().max(csvLimit).nullish(),
});
const pageSchema = z.object({
  total: z.number().int().positive().max(maxRecords),
  total_was_estimated: z.literal(false).nullish(),
  fields: z.array(z.object({ id: z.string() })).max(64),
  records: z.array(z.record(z.unknown())).max(pageSize),
});
export type SourceMetadata = {
  generatedOn: string; version: string; datastoreActive: boolean;
  lastModified: string; hash?: string; size?: number;
};

async function* responseChunks(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new TariffError("EMPTY_BODY");
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      yield chunk.value;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function mediaType(response: Response) {
  return response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
}

export class AneelTariffSource {
  constructor(private readonly request: typeof fetch = fetch, private readonly allowCsv = false) {}

  private async open(url: URL, accept: string, signal: AbortSignal, timeoutMs: number) {
    // Requests are built exclusively from constants and validated counters, with no redirects.
    for (let attempt = 0; ; attempt++) {
      const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
      let response: Response | undefined;
      try {
        response = await this.request(url, { signal: requestSignal, redirect: "error", headers: { Accept: accept, "Accept-Encoding": "identity" } });
      } catch {
        signal.throwIfAborted();
      }
      if (response?.status === 200) return response;
      await response?.body?.cancel();
      const retryable = !response || response.status === 429 || response.status >= 500;
      if (!retryable) throw new AneelUnavailable("HTTP_UNAVAILABLE");
      const retryAfter = response?.headers.get("retry-after");
      const wait = !retryAfter ? 250 + Math.random() * 250
        : /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Math.max(0, Date.parse(retryAfter) - Date.now());
      if (attempt > 0 || !Number.isFinite(wait) || wait > 2000) throw new AneelUnavailable("SOURCE_UNAVAILABLE");
      await delay(wait, undefined, { signal });
    }
  }

  private async json(action: "package_show" | "datastore_search", params: Record<string, string>, signal: AbortSignal) {
    const url = new URL(`/api/3/action/${action}`, origin);
    url.search = new URLSearchParams(params).toString();
    const response = await this.open(url, "application/json", signal, 6000);
    if (mediaType(response) !== "application/json") {
      await response.body?.cancel();
      throw new TariffError("INVALID_JSON_RESPONSE");
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of responseChunks(response)) {
      size += chunk.length;
      if (size > 1024 * 1024) throw new TariffError("JSON_LIMIT");
      chunks.push(chunk);
    }
    let body: unknown;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
    catch { throw new TariffError("INVALID_JSON"); }
    const envelope = z.object({ success: z.literal(true), result: z.unknown() }).safeParse(body);
    if (!envelope.success) throw new TariffError("INVALID_CKAN_ENVELOPE");
    return envelope.data.result;
  }

  async metadata(signal: AbortSignal): Promise<SourceMetadata> {
    const result = await this.json("package_show", { id: dataset }, signal);
    const pkg = z.object({ id: z.literal(datasetId), name: z.literal(dataset), resources: z.array(z.object({ id: z.string() }).passthrough()) }).safeParse(result);
    if (!pkg.success) throw new TariffError("INVALID_DATASET");
    const matches = pkg.data.resources.filter(item => item.id === resourceId);
    const parsed = resource.safeParse(matches.length === 1 ? matches[0] : undefined);
    if (!parsed.success) throw new TariffError("INVALID_RESOURCE");
    const item = parsed.data;
    return {
      generatedOn: civilDate(item.last_modified.slice(0, 10)),
      version: sha256(JSON.stringify([item.id, item.hash, item.last_modified, item.size])),
      datastoreActive: item.datastore_active, lastModified: item.last_modified,
      hash: item.hash || undefined, size: item.size ?? undefined,
    };
  }

  private async datastore(signal: AbortSignal) {
    const rows: RawRow[] = [];
    let total: number | undefined;
    let lastId = 0;
    while (total === undefined || rows.length < total) {
      const result = await this.json("datastore_search", {
        resource_id: resourceId, filters: JSON.stringify(residentialFilters), fields: ["_id", ...officialFields].join(","),
        sort: "_id asc", limit: String(pageSize), offset: String(rows.length), include_total: "true",
      }, signal);
      const parsed = pageSchema.safeParse(result);
      if (!parsed.success) throw new TariffError("INVALID_PAGE");
      const page = parsed.data;
      total ??= page.total;
      const fields = new Set(page.fields.map(({ id }) => id));
      if (page.total !== total || page.records.length !== Math.min(pageSize, total - rows.length)
          || !officialFields.every(field => fields.has(field))) throw new TariffError("INCOMPLETE_PAGE");
      for (const row of page.records) {
        if (typeof row._id !== "number" || !Number.isSafeInteger(row._id) || row._id <= lastId) throw new TariffError("PAGE_ORDER");
        if (!Object.keys(residentialFilters).every(key => row[key] === residentialFilters[key as keyof typeof residentialFilters])) {
          throw new TariffError("UNFILTERED_PAGE");
        }
        lastId = row._id;
        rows.push(row);
      }
    }
    return rows;
  }

  async read(meta: SourceMetadata, signal: AbortSignal) {
    let rows: RawRow[] | undefined;
    if (meta.datastoreActive) {
      try { rows = await this.datastore(signal); }
      catch (error) {
        if (!(error instanceof AneelUnavailable) || !this.allowCsv) throw error;
      }
    }
    if (!rows) {
      if (!this.allowCsv) throw new AneelUnavailable("DATASTORE_DISABLED");
      if (!meta.size && !/^[\da-f]{32}$/i.test(meta.hash ?? "")) throw new TariffError("MISSING_CSV_INTEGRITY");
      const response = await this.open(new URL(csvUrl), "text/csv", signal, 90_000);
      if (!["text/csv", "application/csv", "application/octet-stream"].includes(mediaType(response) || "")) {
        await response.body?.cancel();
        throw new TariffError("INVALID_CSV_RESPONSE");
      }
      rows = await readAneelCsv(responseChunks(response), meta.size, meta.hash);
    }
    if (!rows.length || rows.some(row => row.DatGeracaoConjuntoDados !== meta.generatedOn)) throw new TariffError("SOURCE_GENERATION_MISMATCH");
    return rows;
  }
}

export async function readAneelCsv(chunks: AsyncIterable<Uint8Array>, size: number | undefined, sourceHash: string | undefined) {
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  const md5 = /^[\da-f]{32}$/i.test(sourceHash || "") ? createHash("md5") : undefined; // Official file integrity, not authentication.
  const result: RawRow[] = [];
  let headers: string[] | undefined;
  let fields: string[] = [];
  let field = "";
  let state: "start" | "text" | "quoted" | "closed" = "start";
  let afterCR = false;
  let bytes = 0;
  let rowCount = 0;
  const pushField = () => { fields.push(field); field = ""; state = "start"; };
  const pushRow = () => {
    if (fields.length === 1 && fields[0] === "") { fields = []; return; }
    if (++rowCount > 450_000) throw new TariffError("CSV_LIMIT");
    if (!headers) {
      if (fields.length !== new Set(fields).size || !officialFields.every(name => fields.includes(name))) throw new TariffError("CSV_HEADERS");
      headers = fields;
    } else {
      if (fields.length !== headers.length) throw new TariffError("CSV_COLUMNS");
      const cells = fields;
      if (Object.entries(residentialFilters).every(([key, value]) => cells[headers!.indexOf(key)] === value)) {
        result.push(Object.fromEntries(officialFields.map(key => [key, cells[headers!.indexOf(key)]])));
        if (result.length > maxRecords) throw new TariffError("CSV_LIMIT");
      }
    }
    fields = [];
  };
  for await (const chunk of chunks) {
    bytes += chunk.byteLength;
    if (bytes > csvLimit) throw new TariffError("CSV_LIMIT");
    md5?.update(chunk);
    for (const char of utf8.decode(chunk, { stream: true })) {
      if (afterCR && char === "\n") { afterCR = false; continue; }
      afterCR = false;
      if (state === "quoted") {
        if (char === '"') state = "closed"; else field += char;
      } else if (char === '"') {
        if (state === "closed") { field += char; state = "quoted"; }
        else if (state === "start") state = "quoted";
        else throw new TariffError("CSV_INVALID");
      } else if (char === ";" || char === "\n" || char === "\r") {
        pushField();
        if (char !== ";") pushRow();
        afterCR = char === "\r";
      } else {
        if ((state as string) === "closed") throw new TariffError("CSV_INVALID");
        state = "text";
        field += char;
      }
      if (field.length > 4096 || fields.length > 64) throw new TariffError("CSV_LIMIT");
    }
  }
  utf8.decode();
  if ((state as string) === "quoted") throw new TariffError("CSV_INVALID");
  if (fields.length || state !== "start") { pushField(); pushRow(); }
  if (!headers || (size !== undefined && bytes !== size) || (md5 && md5.digest("hex") !== sourceHash?.toLowerCase())) {
    throw new TariffError("CSV_INTEGRITY");
  }
  return result;
}
