import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { listarClassificacoes } from "@/modulos/configuracoes/servico";
import { acaoAlternarClassificacao, acaoCriarClassificacao } from "../acoes";

export const metadata: Metadata = { title: "Classificações" };

async function Lista() {
  const autor = await exigirPermissao("catalogo.gerenciar");
  const classificacoes = await listarClassificacoes(autor);
  return (
    <>
      <Cabecalho titulo="Classificações" />
      <section className="rounded-cartao border border-borda bg-superficie p-6">
        <ul className="mb-6 divide-y divide-borda text-sm">
          {classificacoes.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className={c.ativa ? "font-semibold" : "text-texto-secundario line-through"}>{c.nome}</span>
              <span className="flex items-center gap-4 text-texto-secundario">
                {c._count.organizacoes} empresas · {c._count.pessoas} pessoas
                <BotaoAcao acao={acaoAlternarClassificacao.bind(null, c.id)} rotulo={c.ativa ? "desativar" : "reativar"} />
              </span>
            </li>
          ))}
        </ul>
        <FormularioLinha acao={acaoCriarClassificacao} rotuloBotao="Adicionar">
          <input
            name="nome"
            required
            maxLength={50}
            placeholder="Nova classificação"
            aria-label="Nova classificação"
            className="rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm"
          />
        </FormularioLinha>
      </section>
    </>
  );
}

export default function PaginaClassificacoes() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}
