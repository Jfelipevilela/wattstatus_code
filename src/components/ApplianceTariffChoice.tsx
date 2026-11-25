import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/api";
import { locateRegionalTariff } from "@/lib/regional-tariff";
import RegionalTariffHint from "./RegionalTariffHint";

export type OfficialRate = { rate: number; distributor: string; validFrom: string; validTo: string };

// Automatic matching is limited to documented service areas. Multiple
// concessionaires or unverified coverage require checking the user's bill.
const confirmedDistributors: Record<string, string> = {
  AP: "05965546000109", // CEA, outorga estadual (MME/ME nº 2/2021).
  DF: "07522669000192", // Neoenergia Brasília, concessão exclusiva no DF.
};
const dateLabel = (iso: string) => iso.split("-").reverse().join("/");
const displayRate = (rate: number) => rate.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 5 });

export default function ApplianceTariffChoice({ state, rate, onApply, children, showManual, editing, official, onManualEdit }: {
  state: string;
  rate?: number;
  onApply: (tariff: { state: string; rate: number }, official?: OfficialRate) => void;
  official?: OfficialRate;
  onManualEdit: () => void;
  children: ReactNode;
  showManual?: boolean;
  editing?: boolean;
}) {
  const id = useId();
  const pending = useRef<AbortController>();
  const [busy, setBusy] = useState(false);
  const [locationState, setLocationState] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState(false);
  const [byDistributor, setByDistributor] = useState(false);
  useEffect(() => () => pending.current?.abort(), []);

  async function lookup(distributor: string, uf: string, signal: AbortSignal) {
    const query = new URLSearchParams({ cnpj: distributor });
    const { tariff } = await apiRequest<{ tariff: OfficialRate | null }>(`/api/calculations/tariffs/official?${query}`, {
      signal, skipErrorToast: true, timeoutMs: 5000,
    });
    if (signal.aborted) return;
    if (!tariff) {
      setMessage("A API não encontrou uma tarifa vigente para essa distribuidora. Você pode informar o valor da conta.");
      return;
    }
    onApply({ state: uf, rate: tariff.rate }, tariff);
  }

  async function run(useLocation: boolean) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage("");
    try {
      if (useLocation) {
        const location = await locateRegionalTariff({
          geolocation: navigator.geolocation, fetch: window.fetch.bind(window), requireInterior: true,
        });
        if (controller.signal.aborted) return;
        setLocationState(location.state);
        const distributor = confirmedDistributors[location.state];
        if (!distributor) {
          setByDistributor(true);
          setMessage(`${location.state} identificado. Confira a distribuidora na conta para consultar a tarifa oficial.`);
          return;
        }
        await lookup(distributor, location.state, controller.signal);
      } else {
        const uf = locationState || state;
        if (!uf) {
          setManual(true);
          setMessage("Selecione o estado abaixo para consultar pela distribuidora.");
          return;
        }
        await lookup(cnpj.replace(/[./\s-]/g, ""), uf, controller.signal);
      }
    } catch {
      if (!controller.signal.aborted) setMessage(useLocation
        ? "Não foi possível aplicar a tarifa pela localização. Consulte pelo CNPJ da distribuidora ou informe sua tarifa."
        : "Não foi possível consultar a tarifa. Confira o CNPJ da distribuidora ou informe sua tarifa.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function editTariff() {
    pending.current?.abort();
    setBusy(false);
    onManualEdit();
    setLocationState("");
    setMessage("");
  }

  if (editing) return <section className="appliance-field-section">
    <h3>Tarifa da sua conta</h3>
    {children}
    <RegionalTariffHint onApply={onApply} />
    <p className="text-xs text-muted-foreground">Use a tarifa da sua conta para maior precisão.</p>
  </section>;

  return <section className="appliance-field-section">
    <h3>Tarifa de energia</h3>
    <p className="text-xs text-muted-foreground">A API do WattStatus consulta a tarifa residencial vigente da ANEEL. Sua localização fica no navegador.</p>
    <div><Button type="button" size="sm" disabled={busy} onClick={() => void run(true)}>
      {busy ? "Consultando tarifa…" : "Usar minha localização"}
    </Button></div>
    <div aria-live="polite" className="text-sm">
      {message && <p>{message}</p>}
      {official ? <>
        <p><strong className="font-semibold text-foreground">R$ {displayRate(official.rate)}/kWh</strong> · {official.distributor}</p>
        <p className="mt-1 text-xs text-muted-foreground">Fonte: ANEEL · Vigência de {dateLabel(official.validFrom)} a {dateLabel(official.validTo)}. O valor da fatura pode incluir tributos e bandeiras.</p>
      </> : <>
        {rate !== undefined && Number.isFinite(rate) && rate > 0 &&
          <p className="text-xs text-muted-foreground">Valor atual: R$ {displayRate(rate)}/kWh{state && ` · ${state}`}.</p>}
      </>}
    </div>
    {(!official || Boolean(message)) && <details className="appliance-origin" open={byDistributor} onToggle={event => setByDistributor(event.currentTarget.open)}>
      <summary>Consultar pela distribuidora</summary>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-cnpj`}>CNPJ da distribuidora na conta</Label>
        <Input id={`${id}-cnpj`} value={cnpj} onChange={event => setCnpj(event.target.value)}
          placeholder="Ex.: 00.000.000/0000-00" inputMode="numeric" maxLength={22} disabled={busy} />
        <div><Button type="button" variant="outline" size="sm" disabled={busy || !/^\d{14}$/.test(cnpj.replace(/[./\s-]/g, ""))}
          onClick={() => void run(false)}>Buscar tarifa oficial</Button></div>
      </div>
    </details>}
    <details className="appliance-origin" open={manual || showManual} onToggle={event => setManual(event.currentTarget.open)}>
      <summary>Informar tarifa manualmente</summary>
      <div onChangeCapture={editTariff}>
        <p className="mb-3 text-xs text-muted-foreground">Digite o valor em R$/kWh indicado na sua conta.</p>
        {children}
      </div>
    </details>
  </section>;
}
