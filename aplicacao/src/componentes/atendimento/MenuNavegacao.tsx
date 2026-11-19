"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";

export interface ItemNavegacao {
  rotulo: string;
  href: string;
  contador?: number;
}

export interface GrupoNavegacao {
  /** Grupo sem título: itens soltos. Com `chave`: grupo que abre e fecha ao clicar no título. */
  titulo?: string;
  chave?: string;
  /** Aberto enquanto a pessoa não fechar (ex.: Tickets). */
  abertoPorPadrao?: boolean;
  itens: ItemNavegacao[];
}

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
  const casa = (href: string) => {
    const [base, consulta] = href.split("?");
    if (caminho !== base && !caminho.startsWith(`${base}/`)) return false;
    return !consulta || [...new URLSearchParams(consulta)].every(([k, v]) => parametros.get(k) === v);
  };
  const melhor = grupos
    .flatMap((g) => g.itens.map((i) => i.href))
    .filter(casa)
    .sort((a, b) => b.split("?")[0].length - a.split("?")[0].length || b.length - a.length)[0];
  const ativo = (href: string) => href === melhor;

  const estaAberto = (g: GrupoNavegacao) => !g.chave || (salvos[g.chave] ?? (Boolean(g.abertoPorPadrao) || g.itens.some((i) => ativo(i.href))));
  const alternar = (g: GrupoNavegacao) => salvar({ ...salvos, [g.chave!]: !estaAberto(g) });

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
                {g.titulo}
                <span aria-hidden="true" className={`text-xs transition-transform ${aberto ? "rotate-90" : ""}`}>
                  ▸
                </span>
              </button>
            )}
            {aberto && (
              <ul id={idLista} className={`space-y-1 ${g.chave ? "mt-1 pl-3" : ""}`}>
                {g.itens.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={ativo(item.href) ? "page" : undefined}
                      className="flex items-center justify-between rounded-campo px-3 py-2 text-sm font-medium hover:bg-primaria-hover aria-[current=page]:bg-primaria-hover"
                    >
                      <span>{item.rotulo}</span>
                      {item.contador !== undefined && (
                        <span className="rounded-full bg-primaria-hover px-2 text-xs font-semibold tabular-nums">{item.contador}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
