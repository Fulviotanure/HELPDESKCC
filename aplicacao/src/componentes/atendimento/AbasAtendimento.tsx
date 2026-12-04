"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useMemo } from "react";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { criarArmazenamento } from "@/lib/armazenamento-local";
import { abrirAba, type EstadoAbas, fecharAba, lerEstado, numeroDaRota, registrarGeral, rotuloGeral } from "./abas";
import { useEstrutura } from "./EstruturaAtendimento";

/**
 * Faixa de abas no topo do atendimento (D-051, especificação 04, seção 4.2), como no Movidesk: a primeira aba é a
 * página geral (lista, configurações...); cada ticket aberto vira uma aba. Cada aba é um link (uma URL); o estado
 * fica no navegador da pessoa.
 */
const armazenamento = criarArmazenamento("atendimento-abas");

function atualizar(f: (e: EstadoAbas) => EstadoAbas) {
  const atual = lerEstado(armazenamento.ler());
  const novo = f(atual);
  if (novo !== atual) armazenamento.gravar(JSON.stringify(novo));
}

/** `direita`: menu da pessoa (nome e Sair), vindo do layout porque depende da sessão (D-064). */
export function AbasAtendimento({ direita }: { direita?: ReactNode }) {
  const caminho = usePathname();
  const parametros = useSearchParams();
  const router = useRouter();
  const { abrirGaveta } = useEstrutura();
  const bruto = armazenamento.useValor();
  const estado = useMemo(() => lerEstado(bruto), [bruto]);
  const numeroAtivo = numeroDaRota(caminho);
  const consulta = parametros.toString();
  const endereco = consulta ? `${caminho}?${consulta}` : caminho;

  useEffect(() => {
    atualizar((e) => (numeroAtivo ? abrirAba(e, numeroAtivo) : registrarGeral(e, endereco)));
  }, [numeroAtivo, endereco]);

  const fechar = (numero: number) => {
    const { estado: novo, vizinha } = fecharAba(lerEstado(armazenamento.ler()), numero);
    armazenamento.gravar(JSON.stringify(novo));
    if (numero === numeroAtivo) router.push(vizinha ? `/atendimento/tickets/${vizinha}` : novo.geral);
  };

  const geral = numeroAtivo ? estado.geral : endereco;
  const rotuloDaGeral = rotuloGeral(geral);
  const iconeDaGeral: NomeIcone = { Tickets: "caixa", Agendamentos: "agenda", Dashboard: "grafico", Configurações: "ajustes" }[rotuloDaGeral] as NomeIcone | undefined ?? "inicio";
  const aba = "relative flex h-12 shrink-0 items-center border-r border-borda font-medium whitespace-nowrap";
  const ativa = "bg-fundo font-semibold text-texto shadow-[inset_0_3px_0_var(--color-primaria)]";
  const inativa = "text-texto-secundario hover:bg-hover-linha hover:text-texto";
  const ligacao = "inline-flex h-full items-center gap-2 pl-4 pr-2 last:pr-4";
  // Abas de ticket encolhem juntas conforme acumulam (D-096): o assunto vai sendo cortado e some quando a aba fica
  // estreita; o número e o X ficam sempre. Só depois do mínimo a faixa rola de lado.
  const abaTicket = "@container relative flex h-12 min-w-[5.5rem] flex-[0_1_15rem] items-center border-r border-borda font-medium whitespace-nowrap";

  return (
    <div data-empurrar="" className="relative z-30 flex min-h-12 items-stretch border-b border-borda bg-superficie">
      {/* O botão do menu só existe no celular e onde há barra lateral, ou seja, fora da tela do ticket (D-069). */}
      <button
        type="button"
        onClick={abrirGaveta}
        className="flex w-12 shrink-0 items-center justify-center border-r border-borda hover:bg-hover-linha md:hidden group-has-[[data-sem-barra]]/estrutura:hidden"
        aria-label="Abrir menu"
      >
        <Icone nome="menu" />
      </button>
      <nav aria-label="Abas abertas" className="flex min-w-0 flex-1 overflow-x-auto">
        <div className={`${aba} ${numeroAtivo ? inativa : ativa}`}>
          <Link href={geral} aria-current={numeroAtivo ? undefined : "page"} className={ligacao}>
            <Icone nome={iconeDaGeral} className="h-4 w-4" />
            {rotuloDaGeral}
          </Link>
        </div>
        {estado.abas.map((a) => {
          const atual = a.numero === numeroAtivo;
          const rotulo = `#${a.numero}${a.assunto ? ` - ${a.assunto}` : ""}`;
          return (
            <div key={a.numero} className={`${abaTicket} ${atual ? ativa : inativa}`}>
              <Link href={`/atendimento/tickets/${a.numero}`} aria-current={atual ? "page" : undefined} title={rotulo} className={`${ligacao} min-w-0 flex-1 pl-3`}>
                <span className="shrink-0 font-bold tabular-nums text-link">#{a.numero}</span>
                {a.assunto && <span className="hidden min-w-0 truncate @[8.5rem]:block">{a.assunto}</span>}
              </Link>
              <button
                type="button"
                onClick={() => fechar(a.numero)}
                aria-label={`Fechar aba do ticket #${a.numero}`}
                className="mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-texto-secundario hover:bg-selecao hover:text-texto"
              >
                <Icone nome="fechar" className="h-4 w-4" />
              </button>
            </div>
          );
        })}
        <div className={`${aba} ${inativa}`}>
          <Link href="/atendimento/tickets/novo" title="Novo ticket" aria-label="Novo ticket" className="mx-2 inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-selecao">
            <Icone nome="mais" />
          </Link>
        </div>
      </nav>
      <div className="flex shrink-0 items-center gap-1 px-3">
        {direita}
      </div>
    </div>
  );
}

/** Colocado na página do ticket: informa o assunto para o título da aba. */
export function RegistrarAba({ numero, assunto }: { numero: number; assunto: string }) {
  useEffect(() => {
    atualizar((e) => abrirAba(e, numero, assunto));
  }, [numero, assunto]);
  return null;
}
