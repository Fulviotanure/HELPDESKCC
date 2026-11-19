import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao } from "@/componentes/FormularioLinha";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { COLUNAS, type ChaveColuna } from "@/modulos/chamados/visoes/definicoes";
import { listarVisoesParaConfigurar } from "@/modulos/chamados/visoes/servico";
import { acaoAlternarVisao, acaoMoverVisao } from "../acoes-visoes";

export const metadata: Metadata = { title: "Visões de tickets" };

async function Lista() {
  const autor = await exigirPermissao("visoes.gerenciar");
  const visoes = await listarVisoesParaConfigurar(autor);
  return (
    <>
      <Cabecalho
        titulo="Visões de tickets"
        acoes={
          <Link href="/atendimento/configuracoes/visoes/nova" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
            Nova visão
          </Link>
        }
      />
      <p className="mb-4 text-sm text-texto-secundario">
        As visões ativas aparecem no menu <strong>Tickets</strong>, nesta ordem, para todos os agentes. Cada agente ordena e busca na
        lista só no momento; filtros e colunas são definidos aqui.
      </p>
      <section className="rounded-cartao border border-borda bg-superficie">
        <ul className="divide-y divide-borda">
          {visoes.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/atendimento/configuracoes/visoes/${v.id}`} className={`font-semibold hover:underline ${v.ativa ? "" : "text-texto-secundario line-through"}`}>
                  {v.nome}
                </Link>
                {v.chaveFabrica && <span className="ml-2 rounded-full bg-selecao px-2 text-xs">fábrica</span>}
                <p className="truncate text-xs text-texto-secundario">
                  {v.colunas.map((c) => COLUNAS[c as ChaveColuna]?.rotulo ?? c).join(" · ")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <BotaoAcao acao={acaoMoverVisao.bind(null, v.id, "acima")} rotulo="↑" />
                <BotaoAcao acao={acaoMoverVisao.bind(null, v.id, "abaixo")} rotulo="↓" />
                <BotaoAcao acao={acaoAlternarVisao.bind(null, v.id)} rotulo={v.ativa ? "desativar" : "ativar"} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function PaginaVisoes() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}
