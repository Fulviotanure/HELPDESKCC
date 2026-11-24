"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { Icone } from "@/componentes/Icones";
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

export function AbasAtendimento() {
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
  const aba = "flex h-9 shrink-0 items-center gap-1.5 rounded-t-campo px-3 text-sm font-medium";
  const ativa = "bg-primaria text-primaria-texto";
  const inativa = "bg-selecao/60 text-texto hover:bg-selecao";

  return (
    <div className="flex items-end gap-1 border-b-2 border-primaria bg-superficie px-2 pt-2">
      <button type="button" onClick={abrirGaveta} className="mb-1 rounded-campo p-1.5 hover:bg-selecao md:hidden" aria-label="Abrir menu">
        <Icone nome="menu" />
      </button>
      <nav aria-label="Abas abertas" className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto">
        <Link href={geral} aria-current={numeroAtivo ? undefined : "page"} className={`${aba} ${numeroAtivo ? inativa : ativa}`}>
          <Icone nome="inicio" className="h-4 w-4" />
          {rotuloGeral(geral)}
        </Link>
        {estado.abas.map((a) => {
          const atual = a.numero === numeroAtivo;
          const rotulo = `#${a.numero}${a.assunto ? ` - ${a.assunto}` : ""}`;
          return (
            <span key={a.numero} className={`${aba} max-w-60 pr-1 ${atual ? ativa : inativa}`}>
              <Link href={`/atendimento/tickets/${a.numero}`} aria-current={atual ? "page" : undefined} title={rotulo} className="flex min-w-0 items-center gap-1.5">
                <Icone nome="tickets" className="h-4 w-4" />
                <span className="truncate">{rotulo}</span>
              </Link>
              <button
                type="button"
                onClick={() => fechar(a.numero)}
                aria-label={`Fechar aba do ticket #${a.numero}`}
                className="rounded p-0.5 opacity-70 hover:bg-texto/15 hover:opacity-100"
              >
                <Icone nome="fechar" className="h-3.5 w-3.5" />
              </button>
            </span>
          );
        })}
        <Link href="/atendimento/tickets/novo" title="Novo ticket" aria-label="Novo ticket" className={`${aba} px-2 text-texto-secundario hover:bg-selecao`}>
          <Icone nome="mais" className="h-4 w-4" />
        </Link>
      </nav>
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
