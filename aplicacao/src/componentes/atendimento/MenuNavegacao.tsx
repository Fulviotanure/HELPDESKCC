"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { useEstrutura } from "./EstruturaAtendimento";

export interface ItemNavegacao {
  rotulo: string;
  href: string;
  contador?: number;
  /** Ícone na barra recolhida (itens soltos do primeiro grupo). */
  icone?: NomeIcone;
  /** Só ativo no endereço exato (ex.: Início em /atendimento). */
  exato?: boolean;
}

/** Subgrupo dentro de um grupo (ex.: Pessoas em Configurações): abre e fecha como o grupo; um nível só. */
export interface SubgrupoNavegacao {
  titulo: string;
  chave: string;
  itens: ItemNavegacao[];
}

export type EntradaNavegacao = ItemNavegacao | SubgrupoNavegacao;

export interface GrupoNavegacao {
  /** Grupo sem título: itens soltos. Com `chave`: grupo que abre e fecha ao clicar no título. */
  titulo?: string;
  chave?: string;
  /** Aberto enquanto a pessoa não fechar (ex.: Tickets). */
  abertoPorPadrao?: boolean;
  /** Ícone do grupo na barra recolhida: clicar expande a barra e abre o grupo. */
  icone?: NomeIcone;
  itens: EntradaNavegacao[];
}

const ehSubgrupo = (e: EntradaNavegacao): e is SubgrupoNavegacao => "itens" in e;
const links = (entradas: EntradaNavegacao[]): ItemNavegacao[] => entradas.flatMap((e) => (ehSubgrupo(e) ? e.itens : [e]));

const CHAVE_ARMAZENAMENTO = "menu-atendimento-grupos";
const ouvintes = new Set<() => void>();
// Cópia em memória para quando o navegador não deixa gravar (janela privada, bloqueio): funciona, só não lembra.
let emMemoria = "{}";

function assinar(aviso: () => void) {
  ouvintes.add(aviso);
  window.addEventListener("storage", aviso);
  return () => {
    ouvintes.delete(aviso);
    window.removeEventListener("storage", aviso);
  };
}

function lerBruto(): string {
  try {
    return window.localStorage.getItem(CHAVE_ARMAZENAMENTO) ?? emMemoria;
  } catch {
    return emMemoria;
  }
}

function salvar(abertos: Record<string, boolean>) {
  emMemoria = JSON.stringify(abertos);
  try {
    window.localStorage.setItem(CHAVE_ARMAZENAMENTO, emMemoria);
  } catch {
    // fica só em memória
  }
  for (const aviso of ouvintes) aviso();
}

/**
 * Menu da área de atendimento (D-037). Grupos com título abrem e fecham; o estado fica no navegador (conveniência).
 * O grupo da página atual abre sozinho, a menos que a pessoa o tenha fechado.
 */
export function MenuNavegacao({ grupos }: { grupos: GrupoNavegacao[] }) {
  const caminho = usePathname();
  const parametros = useSearchParams();
  const bruto = useSyncExternalStore(assinar, lerBruto, () => "{}");
  const salvos = useMemo<Record<string, boolean>>(() => {
    try {
      return JSON.parse(bruto) as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [bruto]);

  // Item ativo = o mais específico que casa com o endereço (caminho e, se houver, os parâmetros do link).
  const exatos = new Set(grupos.flatMap((g) => links(g.itens).filter((i) => i.exato).map((i) => i.href)));
  const casa = (href: string) => {
    const [base, consulta] = href.split("?");
    if (caminho !== base && (exatos.has(href) || !caminho.startsWith(`${base}/`))) return false;
    return !consulta || [...new URLSearchParams(consulta)].every(([k, v]) => parametros.get(k) === v);
  };
  const melhor = grupos
    .flatMap((g) => links(g.itens).map((i) => i.href))
    .filter(casa)
    .sort((a, b) => b.split("?")[0].length - a.split("?")[0].length || b.length - a.length)[0];
  const ativo = (href: string) => href === melhor;

  const estaAberto = (g: GrupoNavegacao | SubgrupoNavegacao) =>
    !g.chave || (salvos[g.chave] ?? (("abertoPorPadrao" in g && Boolean(g.abertoPorPadrao)) || links(g.itens).some((i) => ativo(i.href))));
  const alternar = (g: GrupoNavegacao | SubgrupoNavegacao) => salvar({ ...salvos, [g.chave!]: !estaAberto(g) });

  const { recolhida, expandir } = useEstrutura();
  if (recolhida) {
    const icone = "flex h-10 w-10 items-center justify-center rounded-campo hover:bg-primaria-hover aria-[current=page]:bg-primaria-hover";
    return (
      <nav className="flex flex-1 flex-col items-center gap-1" aria-label="Menu principal">
        {grupos.flatMap((g, i) => {
          if (!g.itens.length) return [];
          if (!g.titulo || !g.chave) {
            return links(g.itens)
              .filter((item) => item.icone)
              .map((item) => (
                <Link key={item.href} href={item.href} title={item.rotulo} aria-current={ativo(item.href) ? "page" : undefined} className={icone}>
                  <Icone nome={item.icone!} />
                  <span className="sr-only">{item.rotulo}</span>
                </Link>
              ));
          }
          const temAtivo = links(g.itens).some((item) => ativo(item.href));
          return [
            <button
              key={g.chave ?? i}
              type="button"
              title={g.titulo}
              aria-current={temAtivo ? "page" : undefined}
              onClick={() => {
                salvar({ ...salvos, [g.chave!]: true });
                expandir();
              }}
              className={icone}
            >
              <Icone nome={g.icone ?? "menu"} />
              <span className="sr-only">{g.titulo} (expande o menu)</span>
            </button>,
          ];
        })}
      </nav>
    );
  }

  const link = (item: ItemNavegacao) => (
    <li key={item.href}>
      <Link
        href={item.href}
        aria-current={ativo(item.href) ? "page" : undefined}
        className="flex items-center justify-between gap-2 rounded-campo px-3 py-2 text-sm font-medium hover:bg-primaria-hover aria-[current=page]:bg-primaria-hover"
      >
        <span className="flex items-center gap-2">
          {item.icone && <Icone nome={item.icone} className="h-4 w-4" />}
          {item.rotulo}
        </span>
        {item.contador !== undefined && <span className="rounded-full bg-primaria-hover px-2 text-xs font-semibold tabular-nums">{item.contador}</span>}
      </Link>
    </li>
  );

  const subgrupo = (sub: SubgrupoNavegacao) => {
    const aberto = estaAberto(sub);
    const idLista = `menu-grupo-${sub.chave}`;
    return (
      <li key={sub.chave}>
        <button
          type="button"
          onClick={() => alternar(sub)}
          aria-expanded={aberto}
          aria-controls={idLista}
          className="flex w-full items-center justify-between rounded-campo px-3 py-2 text-left text-sm font-medium hover:bg-primaria-hover"
        >
          {sub.titulo}
          <span aria-hidden="true" className={`text-xs transition-transform ${aberto ? "rotate-90" : ""}`}>
            ▸
          </span>
        </button>
        {aberto && (
          <ul id={idLista} className="mt-1 space-y-1 border-l border-primaria-hover pl-3">
            {sub.itens.map(link)}
          </ul>
        )}
      </li>
    );
  };

  return (
    <nav className="flex-1 space-y-4" aria-label="Menu principal">
      {grupos.map((g, i) => {
        if (!g.itens.length) return null;
        const aberto = estaAberto(g);
        const idLista = g.chave ? `menu-grupo-${g.chave}` : undefined;
        return (
          <div key={g.chave ?? i}>
            {g.titulo && g.chave && (
              <button
                type="button"
                onClick={() => alternar(g)}
                aria-expanded={aberto}
                aria-controls={idLista}
                className="flex w-full items-center justify-between rounded-campo px-3 py-2 text-left text-sm font-semibold hover:bg-primaria-hover"
              >
                <span className="flex items-center gap-2">
                  {g.icone && <Icone nome={g.icone} className="h-4 w-4" />}
                  {g.titulo}
                </span>
                <span aria-hidden="true" className={`text-xs transition-transform ${aberto ? "rotate-90" : ""}`}>
                  ▸
                </span>
              </button>
            )}
            {aberto && (
              <ul id={idLista} className={`space-y-1 ${g.chave ? "mt-1 pl-3" : ""}`}>
                {g.itens.map((e) => (ehSubgrupo(e) ? subgrupo(e) : link(e)))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
