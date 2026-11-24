import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { CONFIGURACOES, type ItemMenu } from "@/componentes/atendimento/BarraLateral";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { banco } from "@/lib/banco";
import { formatarData } from "@/lib/datas";
import { exigirArea } from "@/modulos/acesso/sessao";
import { situacaoFila } from "@/modulos/chamados/filas";
import { contarVisoes } from "@/modulos/chamados/visoes/consulta";
import { avisosEmVigor, listarLinks } from "@/modulos/inicio/servico";

export const metadata: Metadata = { title: "Início" };

function Cartao({ titulo, icone, acao, children, className = "" }: { titulo: string; icone: NomeIcone; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col rounded-cartao border border-borda bg-superficie p-5 ${className}`}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Icone nome={icone} className="h-5 w-5 text-link" />
          {titulo}
        </h2>
        {acao}
      </header>
      {children}
    </section>
  );
}

const linkGerenciar = "text-sm font-semibold text-link hover:underline";

/**
 * Página inicial do atendimento (D-051, especificação 04, seção 4.3; substitui o redirecionamento ao Dashboard da
 * D-037): cartões Tickets (contadores das visões, os mesmos do menu), Avisos, Links úteis, Dashboard e Configurações.
 */
async function Conteudo() {
  const pessoa = await exigirArea("atendimento");
  const verTickets = pessoa.permissoes.has("chamados.ver_todos");
  const [visoes, contagens, fila, avisos, links] = await Promise.all([
    verTickets
      ? banco.visaoChamados.findMany({ where: { ativa: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true, nome: true, chaveFabrica: true } })
      : Promise.resolve([]),
    verTickets ? contarVisoes(pessoa) : Promise.resolve(new Map<string, number>()),
    situacaoFila(pessoa),
    avisosEmVigor(pessoa),
    listarLinks(pessoa),
  ]);
  const pode = (i: ItemMenu) => i.permissoes.length === 0 || i.permissoes.some((p) => pessoa.permissoes.has(p));
  const configuracoes = CONFIGURACOES.flatMap((e) => ("itens" in e ? e.itens : [e])).filter(pode);
  const podeAvisos = pessoa.permissoes.has("avisos.gerenciar");
  const filaAtual = fila.todas ? "todas as filas" : (fila.atual?.nome ?? null);

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-semibold">Olá, {pessoa.nome.split(" ")[0]}.</h1>
        {filaAtual && <p className="text-sm text-texto-secundario">Fila acompanhada: {filaAtual} (troque no menu, embaixo do seu nome).</p>}
      </header>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {verTickets && (
          <Cartao
            titulo="Tickets"
            icone="tickets"
            className="md:row-span-2"
            acao={
              pessoa.permissoes.has("chamados.editar") && (
                <Link href="/atendimento/tickets/novo" className="rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
                  Novo ticket
                </Link>
              )
            }
          >
            <ul className="grid gap-2 sm:grid-cols-2">
              {visoes.map((v) => {
                const n = contagens.get(v.id) ?? 0;
                const urgente = v.chaveFabrica === "urgentes" && n > 0;
                return (
                  <li key={v.id}>
                    <Link
                      href={`/atendimento/tickets?visao=${v.id}`}
                      className={`flex items-center justify-between rounded-campo border px-3 py-2.5 text-sm font-medium hover:bg-selecao ${urgente ? "border-erro text-erro" : "border-borda"}`}
                    >
                      <span className="flex items-center gap-2">
                        {urgente && <Icone nome="urgente" className="h-4 w-4" />}
                        {v.nome}
                      </span>
                      <span className={`rounded-full px-2 text-xs font-semibold tabular-nums ${urgente ? "bg-erro text-primaria-texto" : "bg-selecao"}`}>{n}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Cartao>
        )}

        <Cartao
          titulo="Avisos"
          icone="aviso"
          acao={
            podeAvisos && (
              <Link href="/atendimento/configuracoes/avisos" className={linkGerenciar}>
                gerenciar
              </Link>
            )
          }
        >
          {avisos.length === 0 ? (
            <p className="text-sm text-texto-secundario">Nenhum aviso no momento.</p>
          ) : (
            <ul className="space-y-3">
              {avisos.map((a) => (
                <li key={a.id} className="rounded-campo border-l-4 border-aviso bg-fundo px-3 py-2">
                  <p className="text-sm font-semibold">{a.titulo}</p>
                  <p className="whitespace-pre-wrap break-words text-sm text-texto-secundario">{a.texto}</p>
                  <p className="mt-1 text-xs text-texto-secundario">
                    {a.criadoPor.nome} · {formatarData(a.criadoEm)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao
          titulo="Links úteis"
          icone="link"
          acao={
            podeAvisos && (
              <Link href="/atendimento/configuracoes/avisos" className={linkGerenciar}>
                gerenciar
              </Link>
            )
          }
        >
          {links.length === 0 ? (
            <p className="text-sm text-texto-secundario">Nenhum link cadastrado.</p>
          ) : (
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.id}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-link hover:underline">
                    {l.nome} <span aria-hidden="true">↗</span>
                  </a>
                  {l.descricao && <p className="text-xs text-texto-secundario">{l.descricao}</p>}
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Dashboard" icone="painel">
          <p className="mb-3 text-sm text-texto-secundario">Indicadores do atendimento (em definição).</p>
          <Link href="/atendimento/dashboard" className="mt-auto text-sm font-semibold text-link hover:underline">
            Abrir o Dashboard
          </Link>
        </Cartao>

        {configuracoes.length > 0 && (
          <Cartao titulo="Configurações" icone="configuracoes">
            <ul className="flex flex-wrap gap-2">
              {configuracoes.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="inline-block rounded-campo border border-borda px-3 py-1.5 text-sm hover:bg-selecao">
                    {c.rotulo}
                  </Link>
                </li>
              ))}
            </ul>
          </Cartao>
        )}
      </div>
    </>
  );
}

export default function PaginaInicio() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
