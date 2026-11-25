import { createHash } from "node:crypto";

export const residentialFilters = {
  DscBaseTarifaria: "Tarifa de Aplicação",
  DscSubGrupo: "B1",
  DscModalidadeTarifaria: "Convencional",
  DscClasse: "Residencial",
  DscSubClasse: "Residencial",
  DscDetalhe: "Não se aplica",
  NomPostoTarifario: "Não se aplica",
  SigAgenteAcessante: "Não se aplica",
} as const;

export const officialFields = [
  ...Object.keys(residentialFilters), "DatGeracaoConjuntoDados", "DscREH", "SigAgente", "NumCNPJDistribuidora",
  "DatInicioVigencia", "DatFimVigencia", "DscUnidadeTerciaria", "VlrTE", "VlrTUSD",
];
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export class TariffError extends Error {}

export function civilDate(input: unknown): string {
  if (typeof input !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input)) throw new TariffError("INVALID_DATE");
  const date = new Date(input + "T00:00:00Z");
  if (!Number.isFinite(+date) || !date.toISOString().startsWith(input + "T")) throw new TariffError("INVALID_DATE");
  return input;
}

const brasilia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
export function brasiliaDate(at = new Date()) {
  const parts = brasilia.formatToParts(at);
  return civilDate(["year", "month", "day"].map(kind => parts.find(part => part.type === kind)?.value).join("-"));
}

export function validCnpj(value: string) {
  if (!/^\d{14}$/.test(value) || /^(\d)\1{13}$/.test(value)) return false;
  return [12, 13].every(length => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(value[i]) * (2 + (length - i - 1) % 8);
    const digit = sum % 11 < 2 ? 0 : 11 - sum % 11;
    return Number(value[length]) === digit;
  });
}

function text(value: unknown, max = 256) {
  if (typeof value !== "string") throw new TariffError("INVALID_TEXT");
  const normalized = value.trim().normalize("NFC");
  if (!normalized || normalized.length > max || [...normalized].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    throw new TariffError("INVALID_TEXT");
  }
  return normalized;
}

// Convert to integer millionths of R$/MWh before summing. CKAN uses decimal
// commas and omits leading zero on some amounts. Thousands separators are not accepted.
function component(value: unknown) {
  const amount = text(value, 24);
  if (!/^(?:\d{1,7}(?:[,.]\d{1,6})?|[,.]\d{1,6})$/.test(amount)) throw new TariffError("INVALID_COMPONENT");
  const [whole, fraction = ""] = amount.split(/[,.]/);
  return Number(whole) * 1_000_000 + Number(fraction.padEnd(6, "0"));
}

export function normalizeTariff(row: Record<string, unknown>) {
  for (const [key, expected] of Object.entries(residentialFilters)) {
    if (text(row[key]) !== expected) return null;
  }
  if (text(row.DscUnidadeTerciaria) !== "MWh") throw new TariffError("INVALID_UNIT");
  const distributorCnpj = text(row.NumCNPJDistribuidora, 14);
  if (!validCnpj(distributorCnpj)) throw new TariffError("INVALID_CNPJ");
  const validFrom = civilDate(row.DatInicioVigencia);
  const validTo = civilDate(row.DatFimVigencia);
  civilDate(row.DatGeracaoConjuntoDados);
  if (validFrom > validTo) throw new TariffError("INVALID_VALIDITY");
  const te = component(row.VlrTE);
  const tusd = component(row.VlrTUSD);
  const tariffPerKwh = (te + tusd) / 1_000_000_000;
  if (tariffPerKwh <= 0) throw new TariffError("INVALID_RATE");
  // CKAN omitted DscREH for the CEA publication extended by REH 3.601/2026.
  // Reconcile only the exact B1 rates and dates corroborated by both acts.
  const resolutionText = typeof row.DscREH === "string" ? row.DscREH.trim() : row.DscREH;
  const cea = distributorCnpj === "05965546000109" && validFrom === "2026-04-13" && validTo === "2027-05-24"
    && te === 41_050_000 && tusd === 784_100_000
    && (resolutionText === null || resolutionText === "" || (typeof resolutionText === "string"
      && /(?:^|\s)(?:3\.?572|3\.?601)(?:[\s,/]|$)/u.test(resolutionText)));
  const resolution = cea ? "REH 3.572/2026, prorrogada pela REH 3.601/2026" : text(row.DscREH);
  const id = sha256(JSON.stringify(["ANEEL", "B1_CONVENCIONAL_RESIDENCIAL", "BRL_PER_MWH", distributorCnpj, validFrom, resolution]));
  const tariff = {
    id, distributorCnpj, distributor: text(row.SigAgente, 140), resolution, validFrom, validTo,
    te: te / 1_000_000, tusd: tusd / 1_000_000, unit: "BRL_PER_MWH" as const, tariffPerKwh,
    provider: "ANEEL" as const, profile: "B1_CONVENCIONAL_RESIDENCIAL" as const,
    taxTreatment: "AS_HOMOLOGATED" as const, includesTariffFlags: false,
    ...(cea ? { resolutionEvidence: [
      "https://ri.equatorialenergia.com.br/a-companhia/ambiente-regulatorio-energia-eletrica/",
      "https://www.gov.br/aneel/pt-br/assuntos/noticias/2026/agencia-decide-nova-data-para-reajuste-e-revisao-de-tarifas-da-cea-amapa",
    ] } : {}),
  };
  return { ...tariff, fingerprint: sha256(JSON.stringify(tariff)) };
}

export type OfficialTariff = NonNullable<ReturnType<typeof normalizeTariff>>;
export function vigente(rows: Iterable<OfficialTariff>, cnpj: string, on: string) {
  const applicable = [...rows].filter(row => row.distributorCnpj === cnpj && row.validFrom <= on && on <= row.validTo);
  return applicable.length === 1 ? applicable[0] : undefined;
}
