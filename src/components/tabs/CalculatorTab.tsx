import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Calculator, Check, ChevronDown, Loader2, Plus, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/components/ui/use-toast";
import { notifyError } from "@/lib/error-toast";
import { useUserPreferences } from "@/hooks/useUserPreferences";
import type { ApplianceInput } from "@/hooks/useAppliances";
import { applianceVisual } from "@/components/appliances/applianceVisual";
import { STATE_TARIFFS, formatCurrency, formatDuration, formatNumber } from "@/lib/energy";
import { cn } from "@/lib/utils";
import RegionalTariffHint from "@/components/RegionalTariffHint";
import { useRegionalTariffDefault } from "@/hooks/useRegionalTariff";
import { APPLIANCE_PRESETS } from "@/lib/appliance-presets";

const PRESETS = APPLIANCE_PRESETS;
const HOUR_CHIPS = [0.5, 1, 4, 8, 24];

interface Props {
  onAddAppliance: (appliance: ApplianceInput) => Promise<void>;
  householdCost?: number;
}

const numberFrom = (value: string) => Number(value.replace(",", "."));
const explanationNumber = new Intl.NumberFormat("pt-BR", { maximumSignificantDigits: 12 });

const otherMethods = [
  {
    id: "cycle",
    title: "Por ciclo · Máquina de lavar",
    description: "Quando o perfil informa kWh por ciclo, o WattStatus multiplica o consumo de um programa completo pela quantidade de ciclos. Se você informa ciclos por semana, o sistema usa a média mensal: ciclos por semana × 52 ÷ 12. Duração e potência não entram nessa conta.",
    example: "3 ciclos/semana × 52 ÷ 12 = 13 ciclos/mês. Com 0,8 kWh por ciclo, o consumo estimado é 10,4 kWh/mês.",
  },
  {
    id: "reference",
    title: "Por referência de ensaio · Geladeira",
    description: "Quando o perfil traz um consumo padronizado, o WattStatus usa o valor mensal direto. Para uma referência anual, divide por 12. Para uma referência diária, multiplica por 365 e divide por 12. A referência não é ajustada pelas horas nem pelos dias informados. Se você escolher estimar pelo seu uso, o cálculo passa a pedir potência e tempo.",
    example: "Uma referência de 360 kWh/ano equivale a uma média de 30 kWh/mês.",
  },
  {
    id: "standby",
    title: "Potência com modo de espera · TV",
    description: "Quando o perfil tem uma potência em espera e a opção está ativada, o WattStatus soma o consumo em uso ao consumo nas horas restantes dos dias informados.",
    example: "100 W × 4 h em uso + 1 W × 20 h em espera = 420 Wh por dia. Em 30 dias, são 12,6 kWh.",
  },
  {
    id: "measurement",
    title: "Por leitura real · Aparelho com medição",
    description: "Quando há leituras acumuladas válidas, o WattStatus subtrai a leitura inicial da final e soma apenas os intervalos medidos no período. Lacunas não viram consumo zero. A medição e a estimativa aparecem separadas. Sem leitura válida nem dados suficientes para estimar, o consumo fica indisponível.",
    example: "Leitura final de 37,8 kWh menos leitura inicial de 35,3 kWh: 2,5 kWh medidos no intervalo.",
  },
] as const;

export default function CalculatorTab({ onAddAppliance, householdCost = 0 }: Props) {
  const { preferences, updatePreferences } = useUserPreferences();
  const [name, setName] = useState("Ar-condicionado");
  const [power, setPower] = useState("1400");
  const [hours, setHours] = useState(6);
  const [days, setDays] = useState(30);
  const [state, setState] = useState("");
  const [tariff, setTariff] = useState("");
  const tariffTouched = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Start from the user's saved tariff once preferences load.
  useEffect(() => {
    if (!tariffTouched.current && preferences.tariffState && STATE_TARIFFS[preferences.tariffState]) {
      setState(preferences.tariffState);
      setTariff(String(preferences.tariffValue ?? STATE_TARIFFS[preferences.tariffState]));
    }
  }, [preferences.tariffState, preferences.tariffValue]);
  const applyRegionalTariff = (suggestion: { state: string; rate: number }) => {
    tariffTouched.current = true; setState(suggestion.state); setTariff(String(suggestion.rate)); setSaved(false);
  };
  useRegionalTariffDefault(applyRegionalTariff, () => !tariffTouched.current);

  const powerW = numberFrom(power);
  const rate = numberFrom(tariff);
  const valid = name.trim().length >= 2 && powerW > 0 && hours > 0 && rate > 0 && Boolean(STATE_TARIFFS[state]);
  const monthlyKWh = valid ? (powerW * hours * days) / 1000 : 0;
  const monthlyCost = monthlyKWh * rate;
  const showCalculation = valid && Number.isFinite(monthlyCost);
  const savingPerHour = valid && hours >= 1 ? ((powerW * days) / 1000) * rate : 0;
  const shareOfHome = householdCost > 0 && valid ? (monthlyCost / (householdCost + monthlyCost)) * 100 : null;
  const { icon: Icon, tone } = applianceVisual(name);

  const touch = () => setSaved(false);

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      await onAddAppliance({
        name: name.trim(),
        power: powerW,
        usageHours: hours,
        days,
        tariff: state,
        tariffValue: rate,
      });
      updatePreferences({ tariffState: state, tariffValue: rate }).catch(() => undefined);
      setSaved(true);
      toast({ title: "Aparelho adicionado", description: `${name.trim()} agora entra nas suas estimativas.` });
    } catch (err) {
      notifyError(err, { title: "Erro ao salvar", fallbackMessage: "Não foi possível adicionar o aparelho." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-energy-green-light/10 px-3 py-1 text-xs font-medium text-energy-700 dark:text-energy-400">
          <Calculator className="h-3.5 w-3.5" aria-hidden="true" /> Simulador em tempo real
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Quanto custa ligar isso?</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          Escolha um aparelho, ajuste o uso e veja o impacto na conta de luz na hora.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <section aria-label="Dados do aparelho" className="space-y-6 rounded-[28px] border bg-card p-5 shadow-sm sm:p-7">
          <div>
            <h2 className="text-sm font-semibold">Comece por um aparelho comum</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRESETS.map((preset) => {
                const visual = applianceVisual(preset.name);
                const active = name === preset.name && powerW === preset.power;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setName(preset.name);
                      setPower(String(preset.power));
                      setHours(preset.hours);
                      touch();
                    }}
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border p-2.5 text-left text-sm transition-all hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active && "border-energy-green-light bg-energy-green-light/5 ring-1 ring-energy-green-light",
                    )}
                  >
                    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", visual.tone)}>
                      <visual.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 truncate font-medium">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <label className="space-y-2">
              <span className="text-sm font-medium">Nome</span>
              <div className="flex items-center gap-3 rounded-2xl border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", tone)}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <input
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    touch();
                  }}
                  placeholder="Ex.: Geladeira da cozinha"
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm focus-visible:outline-none"
                />
              </div>
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Potência</span>
              <div className="flex items-center rounded-2xl border bg-background px-4 focus-within:ring-2 focus-within:ring-ring">
                <input
                  inputMode="decimal"
                  value={power}
                  onChange={(event) => {
                    setPower(event.target.value.replace(/[^\d.,]/g, ""));
                    touch();
                  }}
                  aria-describedby="power-help"
                  className="h-12 min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums focus-visible:outline-none"
                />
                <span className="text-sm text-muted-foreground">W</span>
              </div>
            </label>
          </div>
          <p id="power-help" className="-mt-2 text-xs text-muted-foreground">
            Está na etiqueta ou no manual, em watts (W). Aparelhos com ciclos, como geladeiras, raramente usam a potência máxima o tempo todo.
          </p>

          <div>
            <div className="flex items-baseline justify-between">
              <span id="hours-label" className="text-sm font-medium">Uso por dia</span>
              <span className="text-2xl font-bold tabular-nums">{formatDuration(hours)}</span>
            </div>
            <Slider
              aria-labelledby="hours-label"
              className="mt-4"
              min={0.25}
              max={24}
              step={0.25}
              value={[hours]}
              onValueChange={([value]) => {
                setHours(value);
                touch();
              }}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {HOUR_CHIPS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setHours(value);
                    touch();
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    hours === value ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
                  )}
                >
                  {value < 1 ? `${value * 60} min` : `${value} h`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span id="days-label" className="text-sm font-medium">Dias de uso no mês</span>
              <span className="text-2xl font-bold tabular-nums">{days}</span>
            </div>
            <Slider
              aria-labelledby="days-label"
              className="mt-4"
              min={1}
              max={31}
              step={1}
              value={[days]}
              onValueChange={([value]) => {
                setDays(value);
                touch();
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium">Estado</span>
              <div className="relative">
                <select
                  value={state}
                  onChange={(event) => {
                    tariffTouched.current = true;
                    setState(event.target.value);
                    setTariff(String(STATE_TARIFFS[event.target.value] ?? ""));
                    touch();
                  }}
                  className="h-12 w-full appearance-none rounded-2xl border bg-background px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Selecione seu estado</option>
                  {Object.keys(STATE_TARIFFS).map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              </div>
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Tarifa</span>
              <div className="flex items-center rounded-2xl border bg-background px-4 focus-within:ring-2 focus-within:ring-ring">
                <span className="text-sm text-muted-foreground">R$</span>
                <input
                  inputMode="decimal"
                  value={tariff}
                  onChange={(event) => {
                    tariffTouched.current = true;
                    setTariff(event.target.value.replace(/[^\d.,]/g, ""));
                    touch();
                  }}
                  className="h-12 min-w-0 flex-1 bg-transparent px-2 text-sm font-medium tabular-nums focus-visible:outline-none"
                />
                <span className="text-sm text-muted-foreground">/kWh</span>
              </div>
            </label>
          </div>
          <RegionalTariffHint onApply={applyRegionalTariff} />
          <p className="-mt-2 text-xs text-muted-foreground">
            Tarifas de referência por estado. Use o valor da sua conta para mais precisão (impostos e bandeiras mudam o total).
          </p>
        </section>

        <aside aria-live="polite" className="lg:sticky lg:top-6 lg:self-start">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-zinc-900 via-zinc-900 to-emerald-950 p-6 text-white shadow-xl sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-energy-green-light/25 blur-3xl" />
            <p className="relative text-xs uppercase tracking-widest text-white/50">Custo estimado por mês</p>
            <p className="relative mt-2 text-5xl font-bold tracking-tight tabular-nums">
              {valid ? formatCurrency(monthlyCost) : "—"}
            </p>
            <p className="relative mt-1 text-white/60">
              {valid ? `${formatNumber(monthlyKWh, 1)} kWh no mês` : "Preencha nome, potência e tarifa"}
            </p>

            <dl className="relative mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/5 p-3">
                <dt className="text-[11px] text-white/50">Por dia de uso</dt>
                <dd className="mt-1 font-semibold tabular-nums">{valid ? formatCurrency(monthlyCost / days) : "—"}</dd>
              </div>
              <div className="rounded-2xl bg-white/5 p-3">
                <dt className="text-[11px] text-white/50">Em 12 meses</dt>
                <dd className="mt-1 font-semibold tabular-nums">{valid ? formatCurrency(monthlyCost * 12) : "—"}</dd>
              </div>
            </dl>

            {savingPerHour > 0 && (
              <p className="relative mt-4 flex gap-3 rounded-2xl border border-energy-green-light/20 bg-energy-green-light/10 p-3 text-sm">
                <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-energy-green-light" aria-hidden="true" />
                <span>
                  Usar <strong>1 h a menos por dia</strong> economiza{" "}
                  <strong className="text-energy-green-light">{formatCurrency(savingPerHour)}</strong> por mês.
                </span>
              </p>
            )}

            {shareOfHome !== null && (
              <div className="relative mt-4">
                <div className="flex justify-between text-xs text-white/60">
                  <span>Peso no seu imóvel</span>
                  <span className="font-semibold text-white">{formatNumber(shareOfHome, 0)}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10" role="presentation">
                  <div className="h-full rounded-full bg-gradient-to-r from-energy-green-light to-energy-teal" style={{ width: `${Math.min(shareOfHome, 100)}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-white/50">
                  Comparado ao custo estimado dos seus aparelhos cadastrados ({formatCurrency(householdCost)}/mês).
                </p>
              </div>
            )}

            {saved ? (
              <div className="relative mt-6 flex items-center justify-between gap-3 rounded-2xl bg-white/10 p-3 text-sm">
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-energy-green-light" /> Adicionado
                </span>
                <Link to="/aparelhos" className="font-medium text-energy-green-light hover:underline">
                  Ver aparelhos →
                </Link>
              </div>
            ) : (
              <Button
                onClick={save}
                disabled={!valid || saving}
                className="relative mt-6 h-12 w-full rounded-full bg-energy-green-light font-semibold text-zinc-950 hover:bg-energy-400"
              >
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                Adicionar aos meus aparelhos
              </Button>
            )}
          </div>
        </aside>
      </div>

      <section aria-labelledby="calculation-walkthrough" className="space-y-5 rounded-[28px] border bg-card p-5 shadow-sm sm:p-7">
        <header>
          <h2 id="calculation-walkthrough" className="text-xl font-semibold tracking-tight sm:text-2xl">
            Como calculamos a estimativa
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Nesta demonstração, usamos a potência, o tempo de uso e a tarifa para estimar o custo.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {showCalculation
              ? <>Veja a conta de <strong className="font-medium text-foreground">{name.trim()}</strong> com os valores do simulador.</>
              : "Preencha os dados no simulador para ver seus valores em cada etapa."}
          </p>
        </header>

        <ol role="list" className="grid gap-4 border-y py-4 md:grid-cols-2 xl:grid-cols-3">
          <li className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold">1. Convertemos watts em quilowatts</h3>
            <p className="text-sm text-muted-foreground">Dividimos a potência do aparelho por 1.000 para obter o valor em kW.</p>
            <p className="break-words rounded-lg bg-muted px-3 py-2 text-sm font-medium tabular-nums">
              {showCalculation
                ? `${explanationNumber.format(powerW)} W ÷ 1.000 = ${explanationNumber.format(powerW / 1000)} kW`
                : "Potência em W ÷ 1.000 = potência em kW"}
            </p>
          </li>
          <li className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold">2. Calculamos o consumo do mês</h3>
            <p className="text-sm text-muted-foreground">Multiplicamos a potência em kW pelas horas por dia e pelos dias de uso.</p>
            <p className="break-words rounded-lg bg-muted px-3 py-2 text-sm font-medium tabular-nums">
              {showCalculation
                ? `${explanationNumber.format(powerW / 1000)} kW × ${explanationNumber.format(hours)} h/dia × ${days} dias = ${explanationNumber.format(monthlyKWh)} kWh`
                : "kW × horas por dia × dias de uso = kWh no mês"}
            </p>
          </li>
          <li className="min-w-0 space-y-2 md:col-span-2 xl:col-span-1">
            <h3 className="text-sm font-semibold">3. Aplicamos a tarifa</h3>
            <p className="text-sm text-muted-foreground">Multiplicamos o consumo do mês pelo preço por kWh informado no campo Tarifa.</p>
            <p className="break-words rounded-lg bg-energy-green-light/10 px-3 py-2 text-sm tabular-nums">
              {showCalculation
                ? <>
                    {explanationNumber.format(monthlyKWh)} kWh × R$ {explanationNumber.format(rate)}/kWh
                    <strong className="mt-1 block text-base">= {formatCurrency(monthlyCost)} no mês</strong>
                  </>
                : "Consumo do mês × tarifa em R$/kWh = custo do mês"}
            </p>
          </li>
        </ol>

        <div className="space-y-2">
          <h3 className="text-base font-semibold">Quando o aparelho usa outro método</h3>
          <p className="text-sm text-muted-foreground">
            Na biblioteca e no monitoramento, o método depende do perfil disponível para o aparelho. Os exemplos abaixo são ilustrativos.
            Quando há uma tarifa, estimamos o custo multiplicando os kWh do período pelo preço por kWh.
          </p>
          <Accordion type="single" collapsible className="rounded-xl border px-4">
            {otherMethods.map(method => (
              <AccordionItem key={method.id} value={method.id} className="last:border-b-0">
                <AccordionTrigger className="gap-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {method.title}
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-muted-foreground">
                  <p>{method.description}</p>
                  <p className="rounded-lg bg-muted px-3 py-2 tabular-nums text-foreground">{method.example}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </div>
  );
}
