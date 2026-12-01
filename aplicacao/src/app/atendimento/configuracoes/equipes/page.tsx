import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { agentesAtivos, listarEquipes } from "@/modulos/configuracoes/servico";
import { acaoAdicionarMembro, acaoAlternarEquipe, acaoCriarEquipe, acaoRemoverMembro } from "../acoes";

export const metadata: Metadata = { title: "Equipes" };

const campo = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

async function Lista() {
  const autor = await exigirPermissao("equipes.gerenciar");
  const [equipes, agentes] = await Promise.all([listarEquipes(autor), agentesAtivos()]);
  return (
    <>
      <Cabecalho titulo="Equipes" />
      <section className="mb-6 rounded-cartao border border-borda bg-superficie p-6">
        <h2 className="mb-3 text-lg font-semibold">Nova equipe</h2>
        <FormularioLinha acao={acaoCriarEquipe} rotuloBotao="Criar equipe">
          <input name="nome" required placeholder="Nome" aria-label="Nome da equipe" className={campo} />
          <input name="descricao" placeholder="Descrição (opcional)" aria-label="Descrição" className={`${campo} min-w-64 flex-1`} />
        </FormularioLinha>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {equipes.map((e) => {
          const membros = new Set(e.membros.map((m) => m.pessoaId));
          return (
            <section key={e.id} className={`rounded-cartao border border-borda bg-superficie p-6 ${e.ativa ? "" : "opacity-70"}`}>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{e.nome}</h2>
                  {e.descricao && <p className="text-sm text-texto-secundario">{e.descricao}</p>}
                  {!e.ativa && <p className="text-xs font-semibold text-aviso">Inativa</p>}
                </div>
                <BotaoAcao acao={acaoAlternarEquipe.bind(null, e.id)} rotulo={e.ativa ? "desativar" : "reativar"} />
              </div>
              <ul className="mb-3 space-y-1 text-sm">
                {e.membros.map((m) => (
                  <li key={m.pessoaId} className="flex items-center gap-3">
                    <Link href={`/atendimento/pessoas/${m.pessoa.id}`} className="text-link hover:underline">
                      {m.pessoa.nome}
                    </Link>
                    <BotaoAcao acao={acaoRemoverMembro.bind(null, e.id, m.pessoaId)} rotulo="remover" perigo />
                  </li>
                ))}
                {e.membros.length === 0 && <li className="text-texto-secundario">Sem agentes.</li>}
              </ul>
              <FormularioLinha acao={acaoAdicionarMembro.bind(null, e.id)} rotuloBotao="Adicionar">
                <select name="pessoaId" required aria-label="Agente" className={campo} defaultValue="">
                  <option value="" disabled>
                    Escolha um agente
                  </option>
                  {agentes
                    .filter((a) => !membros.has(a.id))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nome}
                      </option>
                    ))}
                </select>
              </FormularioLinha>
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function PaginaEquipes() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}
