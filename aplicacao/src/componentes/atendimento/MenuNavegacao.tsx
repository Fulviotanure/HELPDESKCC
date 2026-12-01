"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { useEstrutura } from "./EstruturaAtendimento";

export interface ItemNavegacao {
  rotulo: string;
  href: string;
  icone: NomeIcone;
  contador?: number;
  /** Só ativo no endereço exato (ex.: Início em /atendimento). */
  exato?: boolean;
  /** Outros caminhos que também deixam o item ativo (ex.: Configurações vale para Empresas, Pessoas...). */
  ativoEm?: string[];
}

/** Grupo com título em letras pequenas (Atendimento, Configurações), como no desenho de Design (D-068). */
export interface GrupoNavegacao {
  titulo?: string;
  itens: ItemNavegacao[];
}

const classeItem =
  "relative flex min-h-11 items-center gap-3 rounded-campo px-3 text-sm font-medium text-barra-texto hover:bg-primaria-texto/10 hover:text-primaria-texto " +
  "aria-[current=page]:bg-primaria-texto/15 aria-[current=page]:font-semibold aria-[current=page]:text-primaria-texto " +
  "aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2.5 aria-[current=page]:before:-left-3 aria-[current=page]:before:w-1 " +
  "aria-[current=page]:before:rounded-r aria-[current=page]:before:bg-destaque";

/**
 * Menu da área de atendimento (D-037, D-068): grupos com título e itens com ícone; o item da página atual leva a marca
 * verde à esquerda. Recolhido, só os ícones. O item ativo é o de endereço mais específico que casa com a página.
 */
export function MenuNavegacao({ grupos }: { grupos: GrupoNavegacao[] }) {
  const caminho = usePathname();
  const parametros = useSearchParams();
  const { recolhida } = useEstrutura();

  const todos = grupos.flatMap((g) => g.itens);
  // O endereço do item pode ter parâmetros (Agendamentos é uma visão da lista de tickets): então só vale com os mesmos.
  const casa = (i: ItemNavegacao) => {
    const [base, consulta] = i.href.split("?");
    const caminhoCasa = caminho === base || (!i.exato && caminho.startsWith(`${base}/`)) || (i.ativoEm?.some((p) => caminho === p || caminho.startsWith(`${p}/`)) ?? false);
    return caminhoCasa && (!consulta || [...new URLSearchParams(consulta)].every(([k, v]) => parametros.get(k) === v));
  };
  const melhor = todos.filter(casa).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const visiveis = grupos.filter((g) => g.itens.length > 0);
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Menu principal">
      {visiveis.map((g, n) => (
        <div key={g.titulo ?? n} className="flex flex-col gap-0.5">
          {g.titulo &&
            (recolhida ? (
              <div className="mx-2 my-3 h-px bg-primaria-texto/15" aria-hidden="true" />
            ) : (
              <p className="px-3 pb-1.5 pt-[18px] text-[11px] font-bold uppercase tracking-[0.08em] text-barra-suave">{g.titulo}</p>
            ))}
          <ul className="flex flex-col gap-0.5">
            {g.itens.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={recolhida ? item.rotulo : undefined}
                  aria-current={item.href === melhor ? "page" : undefined}
                  className={`${classeItem} ${recolhida ? "justify-center px-0 aria-[current=page]:before:-left-2.5" : ""}`}
                >
                  <Icone nome={item.icone} />
                  <span className={recolhida ? "sr-only" : ""}>{item.rotulo}</span>
                  {item.contador !== undefined && !recolhida && (
                    <span className="ml-auto inline-flex h-[22px] min-w-6 items-center justify-center rounded-full bg-primaria-texto/20 px-[7px] text-xs font-bold tabular-nums text-primaria-texto">
                      {item.contador}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
