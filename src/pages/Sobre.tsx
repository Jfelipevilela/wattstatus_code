import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, Building2, House } from "lucide-react";
import { LandingLogo } from "@/components/landing/LandingHeader";
import Navbar from "@/components/Navbar";
import "@/components/landing/landing.css";

const setup = [
  { title: "Organize o imóvel", text: "Cadastre sua casa ou empresa e separe os ambientes, como cozinha, quarto ou escritório. Na planta 3D, você pode localizar os aparelhos de cada espaço." },
  { title: "Adicione os aparelhos", text: "Escolha o modelo na biblioteca ou cadastre os dados da etiqueta. Informe o uso que faz sentido para ele, como horas por dia para um ventilador ou ciclos por semana para uma lavadora." },
  { title: "Confira a tarifa", text: "Use o preço do quilowatt-hora (kWh) da sua conta. É ele que converte o consumo em reais. Impostos, bandeiras e outras cobranças podem fazer o total da fatura variar." },
];

export default function Sobre() {
  useEffect(() => {
    const previous = document.title;
    document.title = "Sobre o WattStatus";
    return () => { document.title = previous; };
  }, []);

  return (
    <div className="landing min-h-screen pt-16 md:pt-[72px]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-[var(--l-accent)] focus:px-4 focus:py-2 focus:text-[var(--l-bg)]">
        Pular para o conteúdo
      </a>
      <Navbar />

      <main id="conteudo" className="scroll-mt-20" tabIndex={-1}>
        <section aria-labelledby="sobre-titulo" className="relative isolate">
          <div className="l-container relative z-10 grid md:min-h-[460px] md:grid-cols-2 md:items-center lg:min-h-[520px]">
            <div className="pb-2 pt-10 md:py-16 md:pr-6">
              <p className="l-eyebrow">Sobre o WattStatus</p>
              <h1 id="sobre-titulo" className="mt-4 text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                Sua conta de luz,<br /><span className="l-accent-text">ambiente por ambiente.</span>
              </h1>
              <p className="l-lead mt-5 max-w-lg">
                A conta mostra o total do mês. O WattStatus ajuda você a entender quanto desse gasto vem de cada aparelho da sua casa ou empresa e a testar mudanças na rotina.
              </p>
              <a href="#primeiros-passos" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--l-accent)] hover:underline">
                Veja como começar <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <picture className="block md:absolute md:inset-y-0 md:right-0 md:-z-10 md:w-1/2 md:[mask-image:linear-gradient(to_right,transparent,black_12%)]">
            <source media="(min-width: 1024px)" srcSet="/landing/hero-poster.webp" />
            <img src="/landing/hero-poster-mobile.webp" width={780} height={858} alt="Maquete demonstrativa do WattStatus com cozinha, sala, quarto e escritório."
              className="h-60 w-full object-cover object-center sm:h-80 md:h-full md:object-right" />
          </picture>
        </section>

        <section id="primeiros-passos" aria-labelledby="passos-titulo" className="scroll-mt-16 border-y border-[var(--l-line)] bg-[var(--l-surface)] md:scroll-mt-[72px]">
          <div className="l-container grid gap-8 py-12 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:py-16">
            <div>
              <h2 id="passos-titulo" className="l-h2 max-w-sm text-balance">Comece com um ambiente.</h2>
              <p className="mt-4 max-w-sm leading-relaxed text-[var(--l-muted)]">Você já pode fazer a primeira estimativa com os dados de um aparelho comum, mesmo sem ter um dispositivo conectado.</p>
            </div>
            <ol className="divide-y divide-[var(--l-line-strong)]">
              {setup.map(({ title, text }, index) => (
                <li key={title} className="grid grid-cols-[2rem_1fr] gap-3 py-5 first:pt-0 last:pb-0">
                  <span aria-hidden="true" className="pt-1 text-sm font-semibold tabular-nums text-[var(--l-accent)]">0{index + 1}</span>
                  <div><h3 className="text-xl font-semibold">{title}</h3><p className="mt-2 max-w-prose leading-relaxed text-[var(--l-muted)]">{text}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="consumo" aria-labelledby="consumo-titulo" className="l-container scroll-mt-16 py-12 md:scroll-mt-[72px] md:py-20">
          <h2 id="consumo-titulo" className="l-h2 mb-8 text-balance">De onde vêm os números</h2>
          <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
            <figure>
              <img src="/landing/app-dashboard.webp" loading="lazy" decoding="async" width={1600} height={1000} alt="Visão geral com indicadores separados de consumo estimado e medido." className="w-full rounded-2xl border border-[var(--l-line-strong)]" />
              <figcaption className="mt-3 text-sm text-[var(--l-muted)]">Visão geral de uma conta de demonstração.</figcaption>
            </figure>
            <dl className="grid gap-6">
              <div>
                <dt className="flex items-center gap-3 text-xl font-semibold"><span aria-hidden="true" className="l-swatch bg-[var(--l-estimated)]" />Consumo estimado</dt>
                <dd className="mt-2 leading-relaxed text-[var(--l-muted)]">Para uma lâmpada, a estimativa considera a potência e o tempo de uso. Para uma lavadora, pode usar o gasto por ciclo. Outros modelos trazem uma referência mensal ou anual de ensaio. A rotina real pode produzir um consumo diferente.</dd>
              </div>
              <div>
                <dt className="flex items-center gap-3 text-xl font-semibold"><span aria-hidden="true" className="l-swatch bg-[var(--l-measured)]" />Consumo medido</dt>
                <dd className="mt-2 leading-relaxed text-[var(--l-muted)]">Ao conectar um dispositivo compatível pelo SmartThings ou pela Tuya, o WattStatus pode receber leituras de energia. O valor medido cobre os aparelhos e períodos com leitura disponível. Uma lacuna no histórico indica que faltam dados.</dd>
              </div>
            </dl>
          </div>
        </section>

        <section id="na-pratica" aria-labelledby="pratica-titulo" className="scroll-mt-16 bg-[var(--l-surface)] md:scroll-mt-[72px]">
          <div className="l-container py-12 md:py-16">
            <h2 id="pratica-titulo" className="l-h2 text-balance">Teste uma mudança na sua rotina.</h2>
            <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-16">
              <div>
                <h3 className="flex items-center gap-3 text-xl font-semibold"><House aria-hidden="true" className="size-5 text-[var(--l-accent)]" />Em casa</h3>
                <p className="mt-3 max-w-prose leading-relaxed text-[var(--l-muted)]">Na calculadora, experimente reduzir o tempo de um banho. Mantenha a potência do chuveiro e a tarifa, mude os minutos de uso e veja a diferença no custo estimado do mês.</p>
              </div>
              <div>
                <h3 className="flex items-center gap-3 text-xl font-semibold"><Building2 aria-hidden="true" className="size-5 text-[var(--l-accent)]" />Na empresa</h3>
                <p className="mt-3 max-w-prose leading-relaxed text-[var(--l-muted)]">Na simulação por ambiente, reúna as luzes, os monitores e o ar-condicionado de uma sala. Compare o expediente normal com uma semana em que tudo ficou ligado à noite. O cenário é temporário e preserva seus cadastros.</p>
              </div>
            </div>
            <p className="mt-8 max-w-3xl border-t border-[var(--l-line-strong)] pt-6 leading-relaxed text-[var(--l-muted)]">
              Depois, use os <strong className="font-semibold text-[var(--l-text)]">relatórios</strong> para acompanhar o consumo ao longo dos meses. Se um valor chamar a atenção, o <strong className="font-semibold text-[var(--l-text)]">WattStatus AI</strong> ajuda a investigar a variação com os dados disponíveis do imóvel.
            </p>
          </div>
        </section>
      </main>
      <footer className="border-t border-[var(--l-line)]">
        <div className="l-container flex flex-wrap items-center justify-between gap-6 py-8">
          <Link to="/" aria-label="WattStatus, página inicial"><LandingLogo /></Link>
          <nav aria-label="Links da plataforma" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--l-muted)]">
            <Link to="/login" className="hover:text-[var(--l-text)]">Entrar</Link>
            <Link to="/signup" className="hover:text-[var(--l-text)]">Criar conta</Link>
            <Link to="/privacidade" className="hover:text-[var(--l-text)]">Privacidade</Link>
            <Link to="/termos" className="hover:text-[var(--l-text)]">Termos de uso</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
