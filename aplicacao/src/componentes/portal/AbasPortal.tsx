"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useMemo } from "react";
import { useEstrutura } from "@/componentes/atendimento/EstruturaAtendimento";
import { Icone } from "@/componentes/Icones";
import { criarArmazenamento } from "@/lib/armazenamento-local";
import { abrirAba, type EstadoAbas, fecharAba, lerEstadoPortal, numeroDaRotaPortal, registrarGeralPortal, rotuloGeralPortal } from "./abas-portal";

/** Faixa de abas do portal (D-091): a página geral e um chamado por aba, com a pessoa à direita. */
const armazenamento = criarArmazenamento("portal-abas");

function atualizar(f: (e: EstadoAbas) => EstadoAbas) {
  const atual = lerEstadoPortal(armazenamento.ler());
  const novo = f(atual);
  if (novo !== atual) armazenamento.gravar(JSON.stringify(novo));
}

export function AbasPortal({ direita }: { direita?: ReactNode }) {
  const caminho = usePathname();
  const parametros = useSearchParams();
  const router = useRouter();
  const { abrirGaveta } = useEstrutura();
  const bruto = armazenamento.useValor();
  const estado = useMemo(() => lerEstadoPortal(bruto), [bruto]);
  const numeroAtivo = numeroDaRotaPortal(caminho);
  const consulta = parametros.toString();
  const endereco = consulta ? `${caminho}?${consulta}` : caminho;

  useEffect(() => {
    atualizar((e) => (numeroAtivo ? abrirAba(e, numeroAtivo) : registrarGeralPortal(e, endereco)));
  }, [numeroAtivo, endereco]);

  const fechar = (numero: number) => {
    const { estado: novo, vizinha } = fecharAba(lerEstadoPortal(armazenamento.ler()), numero);
    armazenamento.gravar(JSON.stringify(novo));
    if (numero === numeroAtivo) router.push(vizinha ? `/portal/chamados/${vizinha}` : novo.geral);
  };

  const geral = numeroAtivo ? estado.geral : endereco;
  const { rotulo: rotuloDaGeral, icone } = rotuloGeralPortal(geral);
  const aba = "relative flex h-11 shrink-0 items-center border-r border-borda font-medium whitespace-nowrap";
  const ativa = "bg-fundo font-semibold text-texto shadow-[inset_0_3px_0_var(--color-primaria)]";
  const inativa = "text-texto-secundario hover:bg-hover-linha hover:text-texto";
  const ligacao = "inline-flex h-full items-center gap-2 pl-4 pr-2 last:pr-4";

  return (
    <div className="relative z-30 flex min-h-11 items-stretch border-b border-borda bg-superficie">
      <button type="button" onClick={abrirGaveta} className="flex w-12 shrink-0 items-center justify-center border-r border-borda hover:bg-hover-linha md:hidden" aria-label="Abrir menu">
        <Icone nome="menu" />
      </button>
      <nav aria-label="Abas abertas" className="flex min-w-0 flex-1 overflow-x-auto">
        <div className={`${aba} ${numeroAtivo ? inativa : ativa}`}>
          <Link href={geral} aria-current={numeroAtivo ? undefined : "page"} className={ligacao}>
            <Icone nome={icone} className="h-4 w-4" />
            {rotuloDaGeral}
          </Link>
        </div>
        {estado.abas.map((a) => {
          const atual = a.numero === numeroAtivo;
          return (
            <div key={a.numero} className={`${aba} ${atual ? ativa : inativa}`}>
              <Link href={`/portal/chamados/${a.numero}`} aria-current={atual ? "page" : undefined} title={`#${a.numero}${a.assunto ? ` - ${a.assunto}` : ""}`} className={ligacao}>
                <span className="font-bold tabular-nums text-link">#{a.numero}</span>
                {a.assunto && <span className="max-w-[150px] truncate">{a.assunto}</span>}
              </Link>
              <button
                type="button"
                onClick={() => fechar(a.numero)}
                aria-label={`Fechar aba do chamado #${a.numero}`}
                className="mr-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md text-texto-secundario hover:bg-selecao hover:text-texto"
              >
                <Icone nome="fechar" className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center gap-1 px-3">{direita}</div>
    </div>
  );
}

/** Colocado na página do chamado do portal: informa o assunto para o título da aba. */
export function RegistrarAbaPortal({ numero, assunto }: { numero: number; assunto: string }) {
  useEffect(() => {
    atualizar((e) => abrirAba(e, numero, assunto));
  }, [numero, assunto]);
  return null;
}
