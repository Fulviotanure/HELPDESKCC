import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { banco } from "@/lib/banco";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { PROFUNDIDADE_MAXIMA } from "@/modulos/chamados/arvore";
import { listarCatalogo } from "@/modulos/chamados/catalogo";
import { acaoAlternarServico, acaoAtualizarServico, acaoCriarServico, acaoMoverServico } from "../acoes-catalogo";

export const metadata: Metadata = { title: "Serviços" };

const campo = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

type Servico = Awaited<ReturnType<typeof listarCatalogo>>[number];

function CamposServico({
  servico,
  pais,
  equipes,
}: {
  servico?: Servico;
  pais: { id: string; caminho: string }[];
  equipes: { id: string; nome: string }[];
}) {
  return (
    <>
      <label className="text-sm">
        <span className="block font-medium">Nome</span>
        <input name="nome" required maxLength={100} defaultValue={servico?.nome} className={`${campo} mt-1 w-56`} />
      </label>
      <label className="text-sm">
        <span className="block font-medium">Dentro de</span>
        <select name="paiId" defaultValue={servico?.paiId ?? ""} className={`${campo} mt-1 w-64`}>
          <option value="">(raiz do catálogo)</option>
          {pais.map((p) => (
            <option key={p.id} value={p.id}>
              {p.caminho}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="block font-medium">Equipe responsável</span>
        <select name="equipeId" defaultValue={servico?.equipeId ?? ""} className={`${campo} mt-1 w-48`}>
          <option value="">—</option>
          {equipes.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="w-full text-sm">
        <span className="block font-medium">Orientação ao cliente (aparece na abertura)</span>
        <textarea name="orientacao" rows={2} maxLength={2000} defaultValue={servico?.orientacao ?? ""} className={`${campo} mt-1 w-full`} />
      </label>
    </>
  );
}

async function Conteudo() {
  const autor = await exigirPermissao("catalogo.gerenciar");
  const [arvore, equipes] = await Promise.all([
    listarCatalogo(autor),
    banco.equipe.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ]);
  // Pai possível: até o 2º nível (o filho fica no máximo no 3º). O servidor recusa ciclo e profundidade.
  const pais = arvore.filter((s) => s.nivel < PROFUNDIDADE_MAXIMA).map((s) => ({ id: s.id, caminho: s.caminho }));

  return (
    <>
      <Cabecalho titulo="Serviços" />
      <p className="mb-4 text-sm text-texto-secundario">
        Catálogo em até {PROFUNDIDADE_MAXIMA} níveis. No ticket só se escolhe o último nível (serviço sem filhos ativos).
        Desativar esconde o serviço e os filhos da abertura; tickets antigos continuam com ele.
      </p>
      <section className="mb-6 rounded-cartao border border-borda bg-superficie">
        {arvore.length === 0 && <p className="p-6 text-sm text-texto-secundario">Nenhum serviço cadastrado.</p>}
        <ul className="divide-y divide-borda">
          {arvore.map((s) => (
            <li key={s.id} className="px-4 py-3" style={{ paddingLeft: `${1 + (s.nivel - 1) * 1.75}rem` }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className={`text-sm ${s.ativo ? "font-semibold" : "text-texto-secundario line-through"}`}>{s.nome}</span>
                  <span className="ml-2 text-xs text-texto-secundario">
                    {s.equipe?.nome ?? "sem equipe"} · {s._count.chamados} tickets
                    {s.campos.length > 0 && ` · campos: ${s.campos.map((c) => c.campo.nome + (c.obrigatorio ? "*" : "")).join(", ")}`}
                  </span>
                  {s.orientacao && <p className="mt-0.5 truncate text-xs text-texto-secundario">Orientação: {s.orientacao}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <BotaoAcao acao={acaoMoverServico.bind(null, s.id, "acima")} rotulo="↑" />
                  <BotaoAcao acao={acaoMoverServico.bind(null, s.id, "abaixo")} rotulo="↓" />
                  <BotaoAcao acao={acaoAlternarServico.bind(null, s.id)} rotulo={s.ativo ? "desativar" : "reativar"} />
                </div>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm font-semibold text-link">editar</summary>
                <div className="mt-3">
                  <FormularioLinha acao={acaoAtualizarServico.bind(null, s.id)} rotuloBotao="Salvar">
                    <CamposServico servico={s} pais={pais.filter((p) => p.id !== s.id)} equipes={equipes} />
                  </FormularioLinha>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-cartao border border-borda bg-superficie p-6">
        <h2 className="mb-4 font-semibold">Novo serviço</h2>
        <FormularioLinha acao={acaoCriarServico} rotuloBotao="Adicionar">
          <CamposServico pais={pais} equipes={equipes} />
        </FormularioLinha>
      </section>
    </>
  );
}

export default function PaginaServicos() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
