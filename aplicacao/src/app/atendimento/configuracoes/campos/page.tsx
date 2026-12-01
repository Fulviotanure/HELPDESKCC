import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { listarCampos, listarCatalogo, ROTULO_TIPO_CAMPO, TIPOS_CAMPO } from "@/modulos/chamados/catalogo";
import { acaoAlternarCampo, acaoAtualizarCampo, acaoCriarCampo, acaoDesvincularCampo, acaoVincularCampo } from "../acoes-catalogo";

export const metadata: Metadata = { title: "Campos adicionais" };

const campo = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

type Campo = Awaited<ReturnType<typeof listarCampos>>[number];

function CamposDoFormulario({ atual }: { atual?: Campo }) {
  return (
    <>
      <label className="text-sm">
        <span className="block font-medium">Nome</span>
        <input name="nome" required maxLength={80} defaultValue={atual?.nome} className={`${campo} mt-1 w-56`} />
      </label>
      <label className="text-sm">
        <span className="block font-medium">Tipo</span>
        <select name="tipo" defaultValue={atual?.tipo ?? "TEXTO"} className={`${campo} mt-1 w-44`}>
          {TIPOS_CAMPO.map((t) => (
            <option key={t} value={t}>
              {ROTULO_TIPO_CAMPO[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <input type="checkbox" name="visivelCliente" defaultChecked={atual?.visivelCliente ?? false} className="accent-primaria" />
        Visível ao cliente
      </label>
      <label className="w-full text-sm">
        <span className="block font-medium">Opções (só para lista; uma por linha)</span>
        <textarea name="opcoes" rows={3} defaultValue={atual?.opcoes.join("\n")} className={`${campo} mt-1 w-full max-w-md`} />
      </label>
    </>
  );
}

async function Conteudo() {
  const autor = await exigirPermissao("catalogo.gerenciar");
  const [campos, arvore] = await Promise.all([listarCampos(autor), listarCatalogo(autor)]);

  return (
    <>
      <Cabecalho titulo="Campos adicionais" />
      <p className="mb-4 text-sm text-texto-secundario">
        Campo ligado a um serviço vale também para os filhos dele. Campo <strong>não visível ao cliente</strong> é interno
        (DB, CS responsável...) e nunca aparece no portal.
      </p>
      <section className="mb-6 space-y-4">
        {campos.length === 0 && <p className="text-sm text-texto-secundario">Nenhum campo cadastrado.</p>}
        {campos.map((c) => (
          <article key={c.id} className="rounded-cartao border border-borda bg-superficie p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className={`font-semibold ${c.ativo ? "" : "text-texto-secundario line-through"}`}>{c.nome}</span>
                <span className="ml-2 text-xs text-texto-secundario">
                  {ROTULO_TIPO_CAMPO[c.tipo]} · {c.visivelCliente ? "visível ao cliente" : "interno"} · preenchido em {c._count.valores} tickets
                </span>
                {c.tipo === "LISTA" && <p className="text-xs text-texto-secundario">Opções: {c.opcoes.join(", ")}</p>}
              </div>
              <BotaoAcao acao={acaoAlternarCampo.bind(null, c.id)} rotulo={c.ativo ? "desativar" : "reativar"} />
            </div>

            <div className="mt-3 text-sm">
              <p className="font-medium">Serviços</p>
              {c.servicos.length === 0 ? (
                <p className="text-texto-secundario">Ainda não ligado a nenhum serviço.</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {c.servicos.map((v) => (
                    <li key={v.servicoId} className="flex items-center gap-3">
                      <span>
                        {arvore.find((s) => s.id === v.servicoId)?.caminho ?? v.servico.nome}
                        {v.obrigatorio && <span className="ml-1 text-xs text-texto-secundario">(obrigatório)</span>}
                      </span>
                      <BotaoAcao acao={acaoDesvincularCampo.bind(null, c.id, v.servicoId)} rotulo="remover" perigo />
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2">
                <FormularioLinha acao={acaoVincularCampo.bind(null, c.id)} rotuloBotao="Ligar">
                  <select name="servicoId" required aria-label="Serviço" className={`${campo} w-72`} defaultValue="">
                    <option value="" disabled>
                      Escolha o serviço
                    </option>
                    {arvore.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.caminho}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 pb-2 text-sm">
                    <input type="checkbox" name="obrigatorio" className="accent-primaria" />
                    Obrigatório
                  </label>
                </FormularioLinha>
              </div>
            </div>

            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-link">editar</summary>
              <div className="mt-3">
                <FormularioLinha acao={acaoAtualizarCampo.bind(null, c.id)} rotuloBotao="Salvar">
                  <CamposDoFormulario atual={c} />
                </FormularioLinha>
              </div>
            </details>
          </article>
        ))}
      </section>
      <section className="rounded-cartao border border-borda bg-superficie p-6">
        <h2 className="mb-4 font-semibold">Novo campo</h2>
        <FormularioLinha acao={acaoCriarCampo} rotuloBotao="Adicionar">
          <CamposDoFormulario />
        </FormularioLinha>
      </section>
    </>
  );
}

export default function PaginaCampos() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
