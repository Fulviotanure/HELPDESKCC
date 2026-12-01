import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { formatarData } from "@/lib/datas";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { LIMITES_INICIO, listarAvisos, listarLinks } from "@/modulos/inicio/servico";
import { acaoCriarAviso, acaoCriarLink, acaoExcluirAviso, acaoExcluirLink } from "./acoes";

export const metadata: Metadata = { title: "Avisos e links úteis" };

const caixa = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

/** Cadastro dos avisos e links úteis que aparecem na página inicial do atendimento (D-051). */
async function Conteudo() {
  const autor = await exigirPermissao("avisos.gerenciar");
  const [avisos, links] = await Promise.all([listarAvisos(autor), listarLinks(autor)]);
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

  return (
    <>
      <Cabecalho titulo="Avisos e links úteis" />
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-cartao border border-borda bg-superficie p-6">
          <h2 className="mb-1 text-lg font-semibold">Avisos</h2>
          <p className="mb-4 text-sm text-texto-secundario">Aparecem para todos os agentes na página inicial até a data de validade (se houver).</p>
          <ul className="mb-6 divide-y divide-borda text-sm">
            {avisos.length === 0 && <li className="py-2 text-texto-secundario">Nenhum aviso cadastrado.</li>}
            {avisos.map((a) => {
              const vencido = a.validoAte !== null && a.validoAte.toISOString().slice(0, 10) < hoje;
              return (
                <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className={`font-semibold ${vencido ? "text-texto-secundario line-through" : ""}`}>{a.titulo}</p>
                    <p className="whitespace-pre-wrap break-words text-texto-secundario">{a.texto}</p>
                    <p className="mt-1 text-xs text-texto-secundario">
                      {a.criadoPor.nome} · {formatarData(a.criadoEm)}
                      {a.validoAte ? ` · ${vencido ? "venceu" : "vale até"} ${formatarData(new Date(`${a.validoAte.toISOString().slice(0, 10)}T12:00:00Z`))}` : " · sem validade"}
                    </p>
                  </div>
                  <BotaoAcao acao={acaoExcluirAviso.bind(null, a.id)} rotulo="excluir" confirmar="Excluir este aviso?" perigo />
                </li>
              );
            })}
          </ul>
          <FormularioLinha acao={acaoCriarAviso} rotuloBotao="Publicar aviso">
            <div className="grid w-full gap-2">
              <input name="titulo" required minLength={3} maxLength={LIMITES_INICIO.titulo} placeholder="Título" aria-label="Título do aviso" className={caixa} />
              <textarea name="texto" required rows={3} maxLength={LIMITES_INICIO.texto} placeholder="Texto do aviso" aria-label="Texto do aviso" className={caixa} />
              <label className="flex flex-wrap items-center gap-2 text-sm text-texto-secundario">
                Vale até (opcional)
                <input type="date" name="validoAte" min={hoje} className={caixa} />
              </label>
            </div>
          </FormularioLinha>
        </section>

        <section className="rounded-cartao border border-borda bg-superficie p-6">
          <h2 className="mb-1 text-lg font-semibold">Links úteis</h2>
          <p className="mb-4 text-sm text-texto-secundario">Atalhos para sistemas e documentos da equipe. Só endereços http e https.</p>
          <ul className="mb-6 divide-y divide-borda text-sm">
            {links.length === 0 && <li className="py-2 text-texto-secundario">Nenhum link cadastrado.</li>}
            {links.map((l) => (
              <li key={l.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div className="min-w-0">
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-link hover:underline">
                    {l.nome}
                  </a>
                  <p className="break-all text-xs text-texto-secundario">{l.url}</p>
                  {l.descricao && <p className="text-texto-secundario">{l.descricao}</p>}
                  <p className="text-xs text-texto-secundario">Ordem {l.ordem}</p>
                </div>
                <BotaoAcao acao={acaoExcluirLink.bind(null, l.id)} rotulo="excluir" confirmar="Excluir este link?" perigo />
              </li>
            ))}
          </ul>
          <FormularioLinha acao={acaoCriarLink} rotuloBotao="Adicionar link">
            <div className="grid w-full gap-2 sm:grid-cols-[minmax(0,1fr)_6rem]">
              <input name="nome" required minLength={2} maxLength={LIMITES_INICIO.nomeLink} placeholder="Nome" aria-label="Nome do link" className={caixa} />
              <input name="ordem" type="number" min={0} max={999} defaultValue={0} aria-label="Ordem" title="Ordem (menor aparece primeiro)" className={caixa} />
              <input name="url" type="url" required maxLength={LIMITES_INICIO.url} placeholder="https://…" aria-label="Endereço" className={`${caixa} sm:col-span-2`} />
              <input name="descricao" maxLength={LIMITES_INICIO.descricaoLink} placeholder="Descrição (opcional)" aria-label="Descrição" className={`${caixa} sm:col-span-2`} />
            </div>
          </FormularioLinha>
        </section>
      </div>
    </>
  );
}

export default function PaginaAvisos() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
