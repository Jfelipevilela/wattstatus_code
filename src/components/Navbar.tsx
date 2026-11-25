import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Menu, Palette } from "lucide-react";
import { LandingLogo } from "@/components/landing/LandingHeader";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/use-theme";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { setTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--l-line)] bg-[var(--l-bg)]">
      <div className="l-container flex h-16 items-center justify-between gap-2 md:h-[72px]">
        <Link to="/" aria-label="WattStatus, página inicial" className="max-[359px]:[&>span>span:last-child]:hidden"><LandingLogo /></Link>
        <nav aria-label="Nesta página" className="hidden items-center gap-8 lg:flex">
          <a className="l-navlink" href="#primeiros-passos">Como começar</a>
          <a className="l-navlink" href="#consumo">Origem dos dados</a>
          <a className="l-navlink" href="#na-pratica">Na prática</a>
        </nav>
        <div className="flex items-center gap-1.5">
          <Button asChild className="l-btn l-btn-primary !min-h-11 !px-3 !text-sm sm:!px-4">
            <Link to="/dashboard"><ArrowLeft aria-hidden="true" />Visão geral</Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menu da conta" className="size-11 text-[var(--l-text)] hover:bg-[var(--l-surface)] hover:text-[var(--l-text)]"><Menu aria-hidden="true" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {user && <DropdownMenuLabel>{user.name || user.email || "Minha conta"}</DropdownMenuLabel>}
              <DropdownMenuItem asChild><Link to="/">Página inicial</Link></DropdownMenuItem>
              {!user && <>
                <DropdownMenuItem asChild><Link to="/login">Entrar</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/signup">Criar conta</Link></DropdownMenuItem>
              </>}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger><Palette className="mr-2 size-4" aria-hidden="true" />Tema do painel</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onSelect={() => setTheme("light")}>Claro</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setTheme("dark")}>Escuro</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setTheme("system")}>Sistema</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {user && <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={async () => { if (await logout()) navigate("/"); }}>Sair</DropdownMenuItem>
              </>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
