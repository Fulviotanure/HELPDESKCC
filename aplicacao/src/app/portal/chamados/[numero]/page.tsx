import type { Metadata } from "next";
import { RegistrarAbaPortal } from "@/componentes/portal/AbasPortal";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { AvisoPresencaCliente } from "@/componentes/chamados/Presenca";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { DecisaoSolucao, ResponderChamado } from "@/componentes/portal/FormulariosChamado";
import { ConteudoMensagem } from "@/componentes/chamados/ConteudoMensagem";
import { formatarDataHora } from "@/lib/datas";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { chamadoDoClientePorNumero, chamadoParaCliente, linhaDoTempoDoCliente } from "@/modulos/chamados/cliente";
import { statusEncerrado } from "@/modulos/chamados/regras";
import { acaoAprovarSolucao, acaoPresencaCliente, acaoRecusarSolucao, acaoResponderCliente } from "../../acoes";

export const metadata: Metadata = { title: "Chamado" };

function Item({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="py-1.5 text-sm">
      <dt className="text-texto-secundario">{rotulo}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </div>
  );
}

function Bolha({ daEquipe, autor, quando, copiada = false, children }: { daEquipe: boolean; autor: string; quando: Date; copiada?: boolean; children: ReactNode }) {
  return (
    <li className={`flex ${daEquipe ? "justify-start" : "justify-end"}`}>
      <div className={`max-w-[85%] rounded-cartao border px-4 py-3 ${daEquipe ? "border-borda bg-superficie" : "border-primaria/30 bg-primaria/10"}`}>
        <p className="mb-1 text-xs text-texto-secundario">
          <span className="font-semibold text-texto">{autor}</span>
          {daEquipe && " · Suporte"} · {formatarDataHora(quando)}
          {/* D-112: o número do ticket de origem não aparece (pode ser de outra pessoa). */}
          {copiada && " · trazida de outro chamado"}
        </p>
        {children}
      </div>
    </li>
  );
}

/**
 * Tela do chamado no portal (especificação 03, seção 5). Toda leitura passa por cliente.ts, que só devolve o que o
 * cliente pode ver; número alheio, interno ou inexistente dá a mesma página "não encontrado".
 */
async function Conteudo({ params, searchParams }: PageProps<"/portal/chamados/[numero]">) {
  const cliente = await exigirPortal();
  const { numero } = await params;
  const recemAberto = (await searchParams).aberto === "1";
  const id = await chamadoDoClientePorNumero(cliente.id, numero);
  if (!id) notFound();
  const [chamado, linha] = await Promise.all([chamadoParaCliente(cliente.id, id), linhaDoTempoDoCliente(cliente.id, id)]);
  if (!chamado || !linha) notFound();

  const encerrado = statusEncerrado(chamado.codigoStatus);
  const decide = chamado.codigoStatus === "RESOLVIDO" && chamado.papel === "SOLICITANTE";

  return (
    <>
      {/* D-132: avisa que o cliente está vendo (aparece no olho do agente e no histórico); nada aparece aqui. */}
      <AvisoPresencaCliente avisar={acaoPresencaCliente.bind(null, id)} />
      <nav className="mb-2 text-sm">
        <Link href="/portal/chamados" className="text-link hover:underline">
          ← Meus chamados
        </Link>
      </nav>
      {recemAberto && (
        <p role="status" className="mb-4 rounded-cartao border border-sucesso bg-sucesso/10 px-4 py-3 text-sm">
          <span className="font-semibold">Chamado #{chamado.numero} aberto.</span> A equipe de suporte vai responder por aqui.
        </p>
      )}
      <header className="mb-6">
        <p className="text-sm text-texto-secundario">Chamado #{chamado.numero}</p>
        <RegistrarAbaPortal numero={chamado.numero} assunto={chamado.assunto} />
        <h1 className="mt-1 text-2xl font-semibold break-words">{chamado.assunto}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <SeloStatus status={chamado.codigoStatus} rotulo={chamado.status} />
          <span className="text-texto-secundario">Aberto em {formatarDataHora(chamado.criadoEm)}</span>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-4">
          {decide && (
            <DecisaoSolucao aprovar={acaoAprovarSolucao.bind(null, chamado.id)} recusar={acaoRecusarSolucao.bind(null, chamado.id)} />
          )}

          <ol className="space-y-3" aria-label="Conversa">
            <Bolha daEquipe={false} autor="Descrição do chamado" quando={chamado.criadoEm}>
              <ConteudoMensagem texto={chamado.descricao} />
            </Bolha>
            {linha.map((item) =>
              item.tipo === "mensagem" ? (
                <Bolha key={item.id} daEquipe={item.daEquipe} autor={item.autor} quando={item.criadoEm} copiada={item.copiada}>
                  <ConteudoMensagem texto={item.texto} html={item.html} area="portal" />
                </Bolha>
              ) : (
                <li key={item.id} className="text-center text-xs text-texto-secundario">
                  Situação: <span className="font-semibold">{item.rotulo}</span> · {formatarDataHora(item.criadoEm)}
                </li>
              ),
            )}
          </ol>

          {encerrado ? (
            <p className="rounded-cartao border border-borda bg-superficie p-4 text-sm text-texto-secundario">
              Este chamado foi encerrado.{" "}
              <Link href="/portal/chamados/novo" className="font-semibold text-link hover:underline">
                Abra um novo chamado
              </Link>{" "}
              se precisar de mais ajuda.
            </p>
          ) : (
            <ResponderChamado acao={acaoResponderCliente.bind(null, chamado.id)} />
          )}
        </div>

        <aside className="h-fit rounded-cartao border border-borda bg-superficie p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-texto-secundario">Dados do chamado</h2>
          <dl>
            <Item rotulo="Situação">{chamado.status}</Item>
            <Item rotulo="Serviço">{chamado.servico ?? "A definir pela equipe"}</Item>
            <Item rotulo="Responsável">{chamado.responsavel ?? "Aguardando atendimento"}</Item>
            {chamado.justificativa && <Item rotulo="Justificativa">{chamado.justificativa}</Item>}
            {chamado.campos.map((c) => (
              <Item key={c.nome} rotulo={c.nome}>
                {c.valor}
              </Item>
            ))}
            <Item rotulo="Última atualização">{formatarDataHora(chamado.atualizadoEm)}</Item>
          </dl>
          {chamado.relacionados.length > 0 && (
            <>
              <h2 className="mb-2 mt-4 border-t border-borda pt-3 text-sm font-semibold uppercase tracking-wide text-texto-secundario">Chamados relacionados</h2>
              <ul className="space-y-2">
                {chamado.relacionados.map((r) => (
                  <li key={r.numero} className="text-sm">
                    <Link href={`/portal/chamados/${r.numero}`} className="font-medium text-link hover:underline">
                      #{r.numero} · {r.assunto}
                    </Link>
                    <span className="block text-xs text-texto-secundario">
                      {r.relacao === "pai" ? "Chamado pai" : "Chamado filho"} · {r.status}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

export default function PaginaChamadoDoCliente(props: PageProps<"/portal/chamados/[numero]">) {
  return (
    <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
      <Conteudo {...props} />
    </Suspense>
  );
}
