import { useState, type CSSProperties } from "react";
import { Building2, House, ShieldCheck } from "lucide-react";
import { furnitureFor, type FurnitureFinish } from "@/components/floorplan/three/furniture";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import "./simulation-room.css";

const WIDTH = 4.4;
const DEPTH = 3.5;
const models = {
  house: { title: "Sala de estar", pieces: furnitureFor("living", WIDTH, DEPTH) },
  building: { title: "Sala comercial", pieces: furnitureFor("office", WIDTH, DEPTH) },
};
const finishes: Record<FurnitureFinish, string> = {
  fabric: "#538173", wood: "#af8865", white: "#e4e5d9", dark: "#293a3d",
  metal: "#aebfba", glass: "#a6d4d7", accent: "#789b8c", plant: "#639569",
};

// The floor plan uses X/Z for the floor and Y for height. CSS uses X/Y
// for the floor and positive Z towards the viewer. One em is one model unit.
function Solid({ x, y, z, size, color, round = false }: {
  x: number; y: number; z: number; size: [number, number, number]; color: string; round?: boolean;
}) {
  const [w, h, d] = size;
  const style = {
    "--w": w + "em", "--h": h + "em", "--d": d + "em", "--finish": color,
    transform: `translate3d(${x - w / 2}em, ${z - d / 2}em, ${y + h / 2}em)`,
  } as CSSProperties;
  return <div className={round ? "room-solid room-rounded" : "room-solid"} style={style}>
    <i className="room-face-top" /><i className="room-face-front" /><i className="room-face-side" />
  </div>;
}

export default function SimulationRoomPreview({ commercial }: { commercial: boolean }) {
  const [model, setModel] = useState<keyof typeof models>(commercial ? "building" : "house");
  const { title, pieces } = models[model];
  const optionClass = "min-h-11 gap-2 px-3 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

  return <header className="sim-intro">
    <div className="flex min-w-0 flex-col items-start gap-3">
      <h1 className="text-balance text-3xl font-semibold tracking-tight">Simulação por ambiente</h1>
      <p className="text-base font-medium">Quanto custa deixar vários aparelhos ligados em uma sala vazia?</p>
      <p className="max-w-prose text-pretty text-sm leading-relaxed text-muted-foreground">
        Imagine viajar por cinco dias e esquecer a luz e o ar-condicionado do quarto ligados. No escritório, o mesmo pode acontecer quando a equipe vai embora e as luzes, os monitores e o ar-condicionado ficam ligados até o dia seguinte.
      </p>
      <p className="max-w-prose text-pretty text-sm leading-relaxed text-muted-foreground">
        Para estimar esse gasto, adicione os aparelhos e indique quantos ficaram ligados, por quantas horas e em quantos dias do mês. O WattStatus estima o custo total e mostra a parte de cada aparelho.
      </p>
      <div className="sim-temporary"><ShieldCheck className="size-4" aria-hidden="true" /><span>Temporário · não altera seus cadastros</span></div>
    </div>
    <figure className="sim-room-preview">
      <div className="room-stage" role="img" aria-label={model === "house" ? "Sala em 3D com sofá, mesa de centro e TV" : "Escritório em 3D com mesa, computador, cadeira e estante"}>
        <div className="room-world" aria-hidden="true" style={{ width: WIDTH + "em", height: DEPTH + "em" }}>
          <Solid x={WIDTH / 2} z={DEPTH / 2} y={-0.09} size={[WIDTH + 0.16, 0.18, DEPTH + 0.16]} color="#cdbc9e" />
          <Solid x={WIDTH / 2} z={-0.04} y={0.77} size={[WIDTH, 1.54, 0.08]} color="#d7e2d8" />
          <Solid x={-0.04} z={DEPTH / 2} y={0.77} size={[0.08, 1.54, DEPTH]} color="#adc7bd" />
          <Solid x={0.02} z={DEPTH / 2} y={1.03} size={[0.06, 0.69, 1.84]} color="#f0eee3" />
          {[DEPTH / 2 - 0.44, DEPTH / 2 + 0.44].map(z => <Solid key={z} x={0.06} z={z} y={1.03} size={[0.02, 0.55, 0.79]} color="#9dced4" />)}
          {pieces.map(piece => <Solid key={piece.key} x={piece.x} y={piece.y} z={piece.z} size={piece.size} color={finishes[piece.finish]} round={piece.shape === "cylinder"} />)}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="text-xs text-muted-foreground">Exemplo em 3D</p><p className="font-semibold" aria-live="polite">{title}</p></div>
        <ToggleGroup type="single" value={model} aria-label="Modelo da ilustração" className="rounded-2xl border bg-background p-1"
          onValueChange={value => { if (value === "house" || value === "building") setModel(value); }}>
          <ToggleGroupItem value="house" className={optionClass}><House className="size-4" aria-hidden="true" />Casa</ToggleGroupItem>
          <ToggleGroupItem value="building" className={optionClass}><Building2 className="size-4" aria-hidden="true" />Prédio</ToggleGroupItem>
        </ToggleGroup>
      </figcaption>
    </figure>
  </header>;
}
