import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AbasDaFicha } from "@/componentes/atendimento/AbasDaFicha";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { TicketsDaFicha } from "@/componentes/chamados/TicketsDaFicha";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { SelecaoCampo } from "@/componentes/SelecaoFlutuante";
import { banco } from "@/lib/banco";
import { lerPagina } from "@/lib/busca";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { contarTicketsDaPessoa, contarTicketsDoAgente, ticketsDaPessoa, ticketsDoAgente } from "@/modulos/chamados/ficha";
import { lerFiltroTickets } from "@/modulos/chamados/ficha-regras";
import { opcoesOrganizacao } from "@/modulos/organizacoes/servico";
import {
  buscarOrganizacoesParaVinculo,
  obterPessoa,
  perfisAtribuiveis,
  ROTULO_SITUACAO_ACESSO,
  TIPOS_EMAIL,
  TIPOS_TELEFONE,
} from "@/modulos/pessoas/servico";
import { motivoParaNaoGerenciarPessoa } from "@/modulos/permissoes/regras";
import {
  acaoAdicionarEmail,
  acaoAdicionarTelefone,
  acaoAlterarPerfil,
  acaoAlternarGestor,
  acaoAtualizarPessoa,
  acaoBloquear,
  acaoDefinirEquipes,
  acaoDesbloquear,
  acaoDesvincular,
  acaoEnviarConvite,
  acaoExcluirPessoa,
  acaoRemoverEmail,
  acaoRemoverTelefone,
  acaoVincular,
} from "./acoes";
import { FormularioPessoa } from "./FormularioPessoa";
import { BotaoComRetorno } from "@/componentes/BotaoComRetorno";
import { FormularioPerfil } from "./[id]/PainelAcesso";

const ROTULO_EMAIL: Record<(typeof TIPOS_EMAIL)[number], string> = { PESSOAL: "Pessoal", PROFISSIONAL: "Profissional", CUSTOMER_SUCCESS: "Customer Success" };
const ROTULO_TELEFONE: Record<(typeof TIPOS_TELEFONE)[number], string> = { CELULAR: "Celular", COMERCIAL: "Comercial", WHATSAPP: "WhatsApp", OUTRO: "Outro" };
const campoLinha = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-6">
      <h2 className="mb-4 text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

/** Parâmetros da URL (aba, filtro, página, busca). */
export type ParametrosDaFicha = Record<string, string | string[] | undefined>;

/**
 * Conteúdo da ficha, usado na tela de Configurações e dentro do ticket (D-111). `caminho` é o endereço desta ficha (abas, filtros
 * e paginação ficam nele); `topo`, quando vem, toma o lugar da trilha (ex.: a trilha empresa › pessoa › ticket).
 */
export async function FichaPessoa({ id, sp, caminho, topo }: { id: string; sp: ParametrosDaFicha; caminho?: string; topo?: ReactNode }) {
  const autor = await exigirPermissao("pessoas.ver");
  const pessoa = await obterPessoa(autor, id);
  if (!pessoa) notFound();
  const buscaOrg = typeof sp.org === "string" ? sp.org : "";

  // Tickets da pessoa (D-061, D-073): só para quem tem chamados.ver_todos, na aba Tickets (?aba=tickets).
  const podeVerTickets = autor.permissoes.has("chamados.ver_todos");
  const filtroTickets = lerFiltroTickets(sp.filtro);
  const tickets = podeVerTickets && sp.aba === "tickets" ? await ticketsDaPessoa(autor, pessoa.id, { filtro: filtroTickets, pagina: lerPagina(sp.pagina) }) : null;
  const contagemTickets = !podeVerTickets ? null : tickets ? tickets.contagens : await contarTicketsDaPessoa(autor, pessoa.id);
  // D-110: na ficha de agente, a aba Atendimentos lista os tickets em que ele é o responsável (?aba=atendimentos).
  const ehAgente = pessoa.tipo === "AGENTE";
  const atendimentos = podeVerTickets && ehAgente && sp.aba === "atendimentos" ? await ticketsDoAgente(autor, pessoa.id, { filtro: filtroTickets, pagina: lerPagina(sp.pagina) }) : null;
  const contagemAtendimentos = !podeVerTickets || !ehAgente ? null : atendimentos ? atendimentos.contagens : await contarTicketsDoAgente(autor, pessoa.id);
  const enderecoDaPessoa = caminho ?? `/atendimento/pessoas/${pessoa.id}`;

  const chaveCadastro = pessoa.tipo === "AGENTE" ? "pessoas.cadastrar_agente" : "pessoas.cadastrar_cliente";
  const podeGerenciar =
    Boolean(pessoa.tipo) &&
    autor.permissoes.has(chaveCadastro) &&
    motivoParaNaoGerenciarPessoa({
      autorId: autor.id,
      permissoesDoAutor: autor.permissoes,
      pessoaAlvoId: pessoa.id,
      permissoesDoPerfilAtual: pessoa.perfilAcesso?.permissoes.map((p) => p.chave) ?? [],
    }) === null;

  const [{ classificacoes }, perfis, equipes, resultadosOrg] = await Promise.all([
    opcoesOrganizacao(),
    pessoa.tipo ? perfisAtribuiveis(autor, pessoa.tipo) : Promise.resolve([]),
    pessoa.tipo === "AGENTE" ? banco.equipe.findMany({ where: { ativa: true }, orderBy: { nome: "asc" } }) : Promise.resolve([]),
    podeGerenciar && buscaOrg ? buscarOrganizacoesParaVinculo(autor, buscaOrg) : Promise.resolve([]),
  ]);
  const minhasEquipes = new Set(pessoa.equipes.map((e) => e.equipeId));
  const temSenha = pessoa.contas.some((c) => c.provedor === "credential");
  const temGoogle = pessoa.contas.some((c) => c.provedor === "google");

  return (
    <>
      {topo}
      <Cabecalho
        titulo={pessoa.nome}
        trilha={topo ? undefined : [pessoa.tipo === "CLIENTE" ? { rotulo: "Clientes", href: "/atendimento/pessoas?tipo=CLIENTE" } : pessoa.tipo === "AGENTE" ? { rotulo: "Agentes", href: "/atendimento/pessoas?tipo=AGENTE" } : { rotulo: "Pessoas", href: "/atendimento/pessoas" }]}
        acoes={
          podeGerenciar &&
          autor.permissoes.has("pessoas.excluir") && (
            <BotaoAcao
              acao={acaoExcluirPessoa.bind(null, pessoa.id)}
              rotulo="Excluir pessoa"
              confirmar="Excluir esta pessoa? Ela perde o acesso e some das listas, mas continua no histórico."
              perigo
            />
          )
        }
      />
      {contagemTickets && (
        <AbasDaFicha
          caminho={enderecoDaPessoa}
          ativa={tickets ? "tickets" : atendimentos ? "atendimentos" : "cadastro"}
          abas={[
            { id: "cadastro", rotulo: "Cadastro" },
            { id: "tickets", rotulo: "Tickets", contagem: contagemTickets.todos, href: `${enderecoDaPessoa}?aba=tickets` },
            ...(contagemAtendimentos
              ? [{ id: "atendimentos", rotulo: "Atendimentos", contagem: contagemAtendimentos.todos, href: `${enderecoDaPessoa}?aba=atendimentos` }]
              : []),
          ]}
        />
      )}
      {tickets ? (
        <TicketsDaFicha caminho={enderecoDaPessoa} parametros={{}} filtro={filtroTickets} dados={tickets} coluna="empresa" rotulo="Tickets desta pessoa" />
      ) : atendimentos ? (
        <TicketsDaFicha caminho={enderecoDaPessoa} parametros={{}} filtro={filtroTickets} dados={atendimentos} coluna="empresa" rotulo="Tickets em que é o agente" aba="atendimentos" />
      ) : (
      <div className="space-y-6">
        <Cartao titulo="Acesso">
          <dl className="mb-4 grid gap-2 text-sm md:grid-cols-3">
            <div>
              <dt className="text-texto-secundario">Tipo</dt>
              <dd className="font-semibold">{pessoa.tipo === "AGENTE" ? "Agente" : pessoa.tipo === "CLIENTE" ? "Cliente" : "—"}</dd>
            </div>
            <div>
              <dt className="text-texto-secundario">Situação</dt>
              <dd className="font-semibold">{ROTULO_SITUACAO_ACESSO[pessoa.situacaoAcesso]}</dd>
            </div>
            <div>
              <dt className="text-texto-secundario">Entra com</dt>
              <dd className="font-semibold">{[temGoogle && "Google", temSenha && "senha"].filter(Boolean).join(" e ") || "—"}</dd>
            </div>
            {pessoa.motivoRecusa && (
              <div className="md:col-span-3">
                <dt className="text-texto-secundario">Motivo da recusa</dt>
                <dd>{pessoa.motivoRecusa}</dd>
              </div>
            )}
          </dl>
          {podeGerenciar ? (
            <div className="space-y-4">
              {pessoa.perfilAcessoId && (
                <FormularioPerfil
                  acao={acaoAlterarPerfil.bind(null, pessoa.id)}
                  perfilAtual={pessoa.perfilAcessoId}
                  perfis={perfis.some((p) => p.id === pessoa.perfilAcessoId) ? perfis : [{ id: pessoa.perfilAcessoId, nome: pessoa.perfilAcesso?.nome ?? "" }, ...perfis]}
                />
              )}
              <div className="flex flex-wrap gap-3">
                {(pessoa.situacaoAcesso === "SEM_ACESSO" || pessoa.situacaoAcesso === "CONVIDADA") && autor.permissoes.has("pessoas.convidar") && (
                  <BotaoComRetorno
                    acao={acaoEnviarConvite.bind(null, pessoa.id)}
                    rotulo={pessoa.situacaoAcesso === "CONVIDADA" ? "Reenviar convite" : "Enviar convite"}
                  />
                )}
                {pessoa.situacaoAcesso === "BLOQUEADA" ? (
                  <BotaoComRetorno acao={acaoDesbloquear.bind(null, pessoa.id)} rotulo="Desbloquear" />
                ) : (
                  <BotaoComRetorno
                    acao={acaoBloquear.bind(null, pessoa.id)}
                    rotulo="Bloquear acesso"
                    confirmar="Bloquear esta pessoa? Todas as sessões dela serão encerradas na hora."
                    perigo
                  />
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-texto-secundario">
              Perfil: {pessoa.perfilAcesso?.nome ?? pessoa.perfilSolicitado?.nome ?? "—"}.{" "}
              {pessoa.id === autor.id ? "Você não altera o próprio acesso." : "Seu perfil não permite alterar o acesso desta pessoa."}
            </p>
          )}
        </Cartao>

        <Cartao titulo="Dados">
          <FormularioPessoa
            acao={acaoAtualizarPessoa.bind(null, pessoa.id)}
            valores={{
              nome: pessoa.nome,
              email: pessoa.email,
              cpf: pessoa.cpf,
              cargo: pessoa.cargo,
              classificacaoId: pessoa.classificacaoId,
              codigoReferencia: pessoa.codigoReferencia,
              codigoReferenciaAdicional: pessoa.codigoReferenciaAdicional,
              observacoes: pessoa.observacoes,
            }}
            classificacoes={classificacoes}
            novo={false}
            somenteLeitura={!podeGerenciar}
          />
        </Cartao>

        <Cartao titulo="Contatos">
          <h3 className="mb-2 text-sm font-semibold">E-mails adicionais</h3>
          <ul className="mb-3 space-y-1 text-sm">
            {pessoa.emails.map((e) => (
              <li key={e.id} className="flex items-center gap-3">
                <span>{e.email}</span>
                <span className="text-texto-secundario">{ROTULO_EMAIL[e.tipo]}</span>
                {podeGerenciar && <BotaoAcao acao={acaoRemoverEmail.bind(null, pessoa.id, e.id)} rotulo="remover" perigo />}
              </li>
            ))}
            {pessoa.emails.length === 0 && <li className="text-texto-secundario">Nenhum.</li>}
          </ul>
          {podeGerenciar && (
            <FormularioLinha acao={acaoAdicionarEmail.bind(null, pessoa.id)} rotuloBotao="Adicionar e-mail">
              <input name="email" type="email" required placeholder="email@empresa.com.br" aria-label="E-mail" className={campoLinha} />
              <SelecaoCampo
                rotulo="Tipo de e-mail"
                ocultarRotulo
                name="tipo"
                className="w-44"
                valorInicial="PROFISSIONAL"
                opcoes={TIPOS_EMAIL.map((t) => ({ valor: t, rotulo: ROTULO_EMAIL[t] }))}
              />
            </FormularioLinha>
          )}
          <h3 className="mb-2 mt-6 text-sm font-semibold">Telefones</h3>
          <ul className="mb-3 space-y-1 text-sm">
            {pessoa.telefones.map((t) => (
              <li key={t.id} className="flex items-center gap-3">
                <span>{t.numero}</span>
                <span className="text-texto-secundario">
                  {ROTULO_TELEFONE[t.tipo]}
                  {t.aceitaContato ? " · aceita contato" : ""}
                </span>
                {podeGerenciar && <BotaoAcao acao={acaoRemoverTelefone.bind(null, pessoa.id, t.id)} rotulo="remover" perigo />}
              </li>
            ))}
            {pessoa.telefones.length === 0 && <li className="text-texto-secundario">Nenhum.</li>}
          </ul>
          {podeGerenciar && (
            <FormularioLinha acao={acaoAdicionarTelefone.bind(null, pessoa.id)} rotuloBotao="Adicionar telefone">
              <input name="numero" required placeholder="(11) 99999-9999" aria-label="Telefone" className={campoLinha} />
              <SelecaoCampo
                rotulo="Tipo de telefone"
                ocultarRotulo
                name="tipo"
                className="w-44"
                valorInicial="CELULAR"
                opcoes={TIPOS_TELEFONE.map((t) => ({ valor: t, rotulo: ROTULO_TELEFONE[t] }))}
              />
              <label className="flex items-center gap-1 text-sm">
                <input type="checkbox" name="aceitaContato" className="accent-primaria" /> aceita contato
              </label>
            </FormularioLinha>
          )}
        </Cartao>

        <Cartao titulo="Empresas">
          <ul className="mb-4 divide-y divide-borda text-sm">
            {pessoa.vinculos.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link href={`/atendimento/organizacoes/${v.organizacao.id}`} className="font-semibold text-link hover:underline">
                    {v.organizacao.nomeFantasia}
                  </Link>
                  {v.gestor && <span className="ml-2 rounded-campo bg-selecao px-2 py-0.5 text-xs font-semibold">Gestor</span>}
                </span>
                {podeGerenciar && (
                  <span className="flex gap-3">
                    <BotaoAcao
                      acao={acaoAlternarGestor.bind(null, pessoa.id, v.organizacaoId, !v.gestor)}
                      rotulo={v.gestor ? "tirar gestor" : "tornar gestor"}
                    />
                    <BotaoAcao acao={acaoDesvincular.bind(null, pessoa.id, v.organizacaoId)} rotulo="desvincular" perigo />
                  </span>
                )}
              </li>
            ))}
            {pessoa.vinculos.length === 0 && <li className="py-2 text-texto-secundario">Nenhuma empresa vinculada.</li>}
          </ul>
          {podeGerenciar && (
            <>
              <form className="flex flex-wrap gap-2" role="search">
                <input name="org" defaultValue={buscaOrg} placeholder="Buscar empresa para vincular" aria-label="Buscar empresa" className={`${campoLinha} min-w-64 flex-1`} />
                <button type="submit" className="rounded-campo border border-borda-forte bg-superficie px-4 py-2 text-sm font-semibold hover:bg-selecao">
                  Buscar
                </button>
              </form>
              {buscaOrg && (
                <ul className="mt-3 space-y-2 text-sm">
                  {resultadosOrg.map((o) => (
                    <li key={o.id}>
                      <FormularioLinha acao={acaoVincular.bind(null, pessoa.id, o.id)} rotuloBotao="Vincular">
                        <span className="py-2">{o.nome}</span>
                        <label className="flex items-center gap-1 py-2">
                          <input type="checkbox" name="gestor" className="accent-primaria" /> gestor
                        </label>
                      </FormularioLinha>
                    </li>
                  ))}
                  {resultadosOrg.length === 0 && <li className="text-texto-secundario">Nenhuma empresa encontrada.</li>}
                </ul>
              )}
            </>
          )}
        </Cartao>

        {pessoa.tipo === "AGENTE" && (
          <Cartao titulo="Equipes">
            {podeGerenciar ? (
              <FormularioLinha acao={acaoDefinirEquipes.bind(null, pessoa.id)} rotuloBotao="Salvar equipes">
                <div className="flex w-full flex-wrap gap-4">
                  {equipes.map((e) => (
                    <label key={e.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="equipe" value={e.id} defaultChecked={minhasEquipes.has(e.id)} className="accent-primaria" />
                      {e.nome}
                    </label>
                  ))}
                </div>
              </FormularioLinha>
            ) : (
              <p className="text-sm">{pessoa.equipes.map((e) => e.equipe.nome).join(", ") || "Nenhuma equipe."}</p>
            )}
          </Cartao>
        )}
      </div>
      )}
    </>
  );
}
