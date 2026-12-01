import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { SituacaoAcesso, TipoEmail, TipoPessoa, TipoTelefone } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { enviarEmail } from "@/lib/email";
import { escaparLike, ITENS_POR_PAGINA } from "@/lib/busca";
import { ErroValidacao } from "@/lib/erros";
import { type ErrosCampos, emailValido, LeitorFormulario } from "@/lib/validacao";
import { emailDeAgentePermitido, MENSAGEM_EMAIL_AGENTE } from "@/modulos/acesso/google";
import { vincularAEmpresaDosAgentes } from "@/modulos/organizacoes/servico";
import { cpfValido, normalizarDocumento } from "@/modulos/documentos/cnpj-cpf";
import type { ChavePermissao } from "@/modulos/permissoes/catalogo";
import {
  type AutorDaAcao,
  ErroPermissao,
  garantirPermissao,
  motivoParaNaoAtribuirPerfil,
  motivoParaNaoGerenciarPessoa,
} from "@/modulos/permissoes/regras";

/**
 * Pessoas (agentes e clientes). Especificação 3.2, 3.4 (proteções) e 4.3; critérios 4, 6, 7, 8, 9, 10 e 12.
 */

export const ROTULO_SITUACAO_ACESSO: Record<SituacaoAcesso, string> = {
  SEM_ACESSO: "Sem acesso",
  CONVIDADA: "Convidada",
  PRIMEIRO_ACESSO: "Primeiro acesso",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  ATIVA: "Ativa",
  BLOQUEADA: "Bloqueada",
  RECUSADA: "Recusada",
};
export const TIPOS_EMAIL = ["PESSOAL", "PROFISSIONAL", "CUSTOMER_SUCCESS"] as const;
export const TIPOS_TELEFONE = ["CELULAR", "COMERCIAL", "WHATSAPP", "OUTRO"] as const;

const UUID = /^[0-9a-f-]{36}$/i;

function chaveCadastro(tipo: TipoPessoa): ChavePermissao {
  return tipo === "AGENTE" ? "pessoas.cadastrar_agente" : "pessoas.cadastrar_cliente";
}

function violouUnico(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002";
}

// ─── Busca ──────────────────────────────────────────────────────────────────

export interface FiltrosPessoa {
  busca?: string;
  tipo?: string;
  situacao?: string;
  perfilId?: string;
  pagina?: number;
}

/** Nome sem acento, e-mail (de login ou adicional), CPF, ou nome/CNPJ/domínio de uma organização vinculada. */
async function idsPorBusca(busca: string): Promise<string[]> {
  const termo = busca.trim().slice(0, 100);
  const padrao = `%${escaparLike(termo)}%`;
  const doc = normalizarDocumento(termo);
  const padraoDoc = /^[0-9A-Z]{3,14}$/.test(doc) && /\d/.test(doc) ? `%${doc}%` : null;
  const linhas = await banco.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM pessoa p
    WHERE p."excluidoEm" IS NULL AND (
      sem_acento(p.nome) LIKE sem_acento(${padrao})
      OR p.email LIKE lower(${padrao})
      OR (${padraoDoc}::text IS NOT NULL AND p.cpf LIKE ${padraoDoc}::text)
      OR EXISTS (SELECT 1 FROM email_pessoa e WHERE e."pessoaId" = p.id AND e.email LIKE lower(${padrao}))
      OR EXISTS (
        SELECT 1 FROM vinculo_organizacao v JOIN organizacao o ON o.id = v."organizacaoId"
        WHERE v."pessoaId" = p.id AND o."excluidoEm" IS NULL AND (
          sem_acento(o."nomeFantasia") LIKE sem_acento(${padrao})
          OR sem_acento(coalesce(o."razaoSocial", '')) LIKE sem_acento(${padrao})
          OR (${padraoDoc}::text IS NOT NULL AND o."cnpjCpf" LIKE ${padraoDoc}::text)
          OR EXISTS (SELECT 1 FROM dominio_organizacao d WHERE d."organizacaoId" = o.id AND d.dominio LIKE lower(${padrao}))
        )
      )
    )`;
  return linhas.map((l) => l.id);
}

export async function listarPessoas(autor: AutorDaAcao, filtros: FiltrosPessoa) {
  garantirPermissao(autor, "pessoas.ver");
  const pagina = filtros.pagina ?? 1;
  const where: Prisma.PessoaWhereInput = { excluidoEm: null };
  if (filtros.busca?.trim()) where.id = { in: await idsPorBusca(filtros.busca) };
  if (filtros.tipo === "AGENTE" || filtros.tipo === "CLIENTE") where.tipo = filtros.tipo;
  if (filtros.situacao && filtros.situacao in ROTULO_SITUACAO_ACESSO) where.situacaoAcesso = filtros.situacao as SituacaoAcesso;
  if (filtros.perfilId && UUID.test(filtros.perfilId)) where.perfilAcessoId = filtros.perfilId;

  const [total, itens] = await Promise.all([
    banco.pessoa.count({ where }),
    banco.pessoa.findMany({
      where,
      orderBy: { nome: "asc" },
      skip: (pagina - 1) * ITENS_POR_PAGINA,
      take: ITENS_POR_PAGINA,
      select: {
        id: true,
        nome: true,
        email: true,
        tipo: true,
        situacaoAcesso: true,
        perfilAcesso: { select: { nome: true } },
        vinculos: { select: { organizacao: { select: { nomeFantasia: true } } }, take: 3 },
      },
    }),
  ]);
  return { total, itens, pagina, paginas: Math.max(1, Math.ceil(total / ITENS_POR_PAGINA)) };
}

export async function obterPessoa(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "pessoas.ver");
  if (!UUID.test(id)) return null;
  return banco.pessoa.findFirst({
    where: { id, excluidoEm: null },
    include: {
      perfilAcesso: { include: { permissoes: { select: { chave: true } } } },
      perfilSolicitado: { select: { nome: true } },
      classificacao: true,
      superior: { select: { id: true, nome: true } },
      vinculos: {
        where: { organizacao: { excluidoEm: null } },
        include: { organizacao: { select: { id: true, nomeFantasia: true, tipo: true, organizacaoPai: { select: { nomeFantasia: true } } } } },
      },
      emails: { orderBy: { email: "asc" } },
      telefones: true,
      equipes: { include: { equipe: { select: { id: true, nome: true } } } },
      contas: { select: { provedor: true } },
    },
  });
}

// ─── Regras de gerência ─────────────────────────────────────────────────────

async function carregarAlvo(id: string) {
  const pessoa = await banco.pessoa.findFirst({
    where: { id, excluidoEm: null },
    include: { perfilAcesso: { include: { permissoes: { select: { chave: true } } } } },
  });
  if (!pessoa) throw new ErroValidacao("Pessoa não encontrada.");
  return pessoa;
}

type Alvo = Awaited<ReturnType<typeof carregarAlvo>>;
type Transacao = Parameters<Parameters<typeof banco.$transaction>[0]>[0];

/** Quem está no primeiro acesso, aguardando ou recusado só passa pela fila de aprovações (D-027). */
const SITUACOES_DA_FILA: readonly SituacaoAcesso[] = ["PRIMEIRO_ACESSO", "AGUARDANDO_APROVACAO", "RECUSADA"];

/**
 * Permissão de cadastro do tipo da pessoa + autor com todas as permissões do perfil atual dela (D-033).
 * Pessoas da fila de aprovações não são gerenciadas aqui (só excluídas): senão trocar perfil + bloquear +
 * desbloquear ativaria alguém sem aprovação.
 */
function garantirGerencia(autor: AutorDaAcao, alvo: Alvo, opcoes: { permitirFila?: boolean } = {}) {
  if (!alvo.tipo) throw new ErroValidacao("Esta pessoa ainda não concluiu o primeiro acesso.");
  if (!opcoes.permitirFila && SITUACOES_DA_FILA.includes(alvo.situacaoAcesso)) {
    throw new ErroValidacao("Esta pessoa está na fila de aprovações: aprove ou recuse por lá.");
  }
  garantirPermissao(autor, chaveCadastro(alvo.tipo));
  const motivo = motivoParaNaoGerenciarPessoa({
    autorId: autor.id,
    permissoesDoAutor: autor.permissoes,
    pessoaAlvoId: alvo.id,
    permissoesDoPerfilAtual: alvo.perfilAcesso?.permissoes.map((p) => p.chave) ?? [],
  });
  if (motivo) throw new ErroPermissao(motivo);
}

/**
 * Executa a alteração numa transação. Se a pessoa é do perfil de sistema (Administradores), trava a contagem de
 * administradores ativos (proteção 5) para que duas alterações simultâneas não deixem o perfil sem ninguém.
 */
async function alterarProtegendoAdministradores(alvo: Alvo, operacoes: (tx: Transacao) => Promise<unknown>) {
  await banco.$transaction(async (tx) => {
    if (alvo.perfilAcesso?.sistema) {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('administradores_ativos'))::text`;
      const atual = await tx.pessoa.findUnique({ where: { id: alvo.id }, select: { situacaoAcesso: true, excluidoEm: true } });
      if (atual?.situacaoAcesso === "ATIVA" && !atual.excluidoEm) {
        const outros = await tx.pessoa.count({
          where: { id: { not: alvo.id }, perfilAcessoId: alvo.perfilAcessoId, situacaoAcesso: "ATIVA", excluidoEm: null },
        });
        if (outros === 0) throw new ErroValidacao("Administradores não pode ficar sem nenhuma pessoa ativa.");
      }
    }
    await operacoes(tx);
  });
}

// ─── Cadastro ───────────────────────────────────────────────────────────────

export type ResultadoSalvar = { id: string } | { erros: ErrosCampos };

function lerDadosPessoa(dados: FormData) {
  const l = new LeitorFormulario(dados);
  const cpfBruto = l.texto("cpf", 20);
  const cpf = cpfBruto ? normalizarDocumento(cpfBruto) : null;
  if (cpf && !cpfValido(cpf)) l.erros.cpf = "CPF inválido.";
  return {
    l,
    valores: {
      nome: l.obrigatorio("nome"),
      email: l.email("email"),
      cpf,
      cargo: l.texto("cargo", 100),
      classificacaoId: l.id("classificacaoId"),
      observacoes: l.texto("observacoes", 5000),
      codigoReferencia: l.texto("codigoReferencia", 100),
      codigoReferenciaAdicional: l.texto("codigoReferenciaAdicional", 100),
    },
  };
}

export async function criarPessoa(autor: AutorDaAcao, dados: FormData): Promise<ResultadoSalvar> {
  const { l, valores } = lerDadosPessoa(dados);
  const perfilAcessoId = l.id("perfilAcessoId");
  const organizacaoId = l.id("organizacaoId");
  const gestor = l.marcado("gestor");
  if (!perfilAcessoId) l.erros.perfilAcessoId = "Escolha o perfil de acesso.";

  const perfil = perfilAcessoId
    ? await banco.perfilAcesso.findUnique({ where: { id: perfilAcessoId }, include: { permissoes: true } })
    : null;
  if (perfilAcessoId && !perfil) l.erros.perfilAcessoId = "Perfil inválido.";
  if (!perfil || !l.valido) return { erros: l.erros };

  garantirPermissao(autor, chaveCadastro(perfil.tipo));
  const motivo = motivoParaNaoAtribuirPerfil({
    autorId: autor.id,
    permissoesDoAutor: autor.permissoes,
    pessoaAlvoId: "",
    perfil: { sistema: perfil.sistema, tipo: perfil.tipo, permissoes: new Set(perfil.permissoes.map((p) => p.chave)) },
  });
  if (motivo) return { erros: { perfilAcessoId: motivo } };
  if (perfil.tipo === "AGENTE" && valores.email && !emailDeAgentePermitido(valores.email)) {
    return { erros: { email: MENSAGEM_EMAIL_AGENTE } };
  }

  if (organizacaoId && !(await banco.organizacao.findFirst({ where: { id: organizacaoId, excluidoEm: null } }))) {
    return { erros: { organizacaoId: "Empresa inválida." } };
  }

  try {
    const pessoa = await banco.$transaction(async (tx) => {
      const criada = await tx.pessoa.create({
        data: {
          ...valores,
          tipo: perfil.tipo,
          perfilAcessoId: perfil.id,
          situacaoAcesso: "SEM_ACESSO",
          ...(organizacaoId ? { vinculos: { create: { organizacaoId, gestor } } } : {}),
        },
      });
      if (perfil.tipo === "AGENTE") await vincularAEmpresaDosAgentes(tx, criada.id); // D-042
      await tx.historicoAcesso.create({
        data: {
          evento: "PESSOA_PERFIL_ALTERADO",
          autorId: autor.id,
          pessoaAlvoId: criada.id,
          perfilAlvoId: perfil.id,
          depois: { origem: "cadastro", perfil: perfil.nome },
        },
      });
      return criada;
    });
    return { id: pessoa.id };
  } catch (erro) {
    if (violouUnico(erro)) return { erros: { email: "Já existe uma pessoa com este e-mail." } };
    throw erro;
  }
}

export async function atualizarPessoa(autor: AutorDaAcao, id: string, dados: FormData): Promise<ResultadoSalvar> {
  const alvo = await carregarAlvo(id);
  garantirGerencia(autor, alvo);
  const { l, valores } = lerDadosPessoa(dados);
  if (!l.valido) return { erros: l.erros };

  const emailMudou = (valores.email ?? null) !== (alvo.email ?? null);
  if (emailMudou && alvo.tipo === "AGENTE" && valores.email && !emailDeAgentePermitido(valores.email)) {
    return { erros: { email: MENSAGEM_EMAIL_AGENTE } };
  }
  // Trocar o e-mail de login tira todo o acesso (senha, Google, sessões, convites): a pessoa volta a SEM_ACESSO e
  // precisa de novo convite ou entrar pelo Google com o e-mail novo. Impede tomar a conta pelo "esqueci a senha".
  const perdeAcesso = emailMudou && (alvo.situacaoAcesso === "ATIVA" || alvo.situacaoAcesso === "CONVIDADA");
  try {
    await banco.$transaction(async (tx) => {
      await tx.pessoa.update({
        where: { id },
        data: {
          ...valores,
          ...(emailMudou ? { emailVerificado: false } : {}),
          ...(perdeAcesso ? { situacaoAcesso: "SEM_ACESSO" as const } : {}),
        },
      });
      if (emailMudou) {
        await tx.contaAcesso.deleteMany({ where: { pessoaId: id } });
        await tx.sessao.deleteMany({ where: { pessoaId: id } });
        await tx.convite.updateMany({ where: { pessoaId: id, usadoEm: null, invalidadoEm: null }, data: { invalidadoEm: new Date() } });
        await tx.historicoAcesso.create({
          data: {
            evento: "EMAIL_LOGIN_ALTERADO",
            autorId: autor.id,
            pessoaAlvoId: id,
            antes: { email: alvo.email, situacaoAcesso: alvo.situacaoAcesso },
            depois: { email: valores.email, situacaoAcesso: perdeAcesso ? "SEM_ACESSO" : alvo.situacaoAcesso },
          },
        });
      }
    });
  } catch (erro) {
    if (violouUnico(erro)) return { erros: { email: "Já existe uma pessoa com este e-mail." } };
    throw erro;
  }
  if (emailMudou && alvo.email && perdeAcesso) {
    void enviarEmail({
      para: alvo.email,
      assunto: "Seu e-mail de acesso foi alterado – Central de Chamados",
      texto:
        `Olá, ${alvo.nome}.\n\nA equipe do Conciliador Contábil trocou o e-mail de acesso da sua conta na Central de Chamados.\n` +
        "Se você não reconhece essa mudança, fale com a equipe.",
    }).catch((erro) => console.error("Falha ao avisar troca de e-mail", erro));
  }
  return { id };
}

// ─── Acesso: perfil, bloqueio, exclusão ─────────────────────────────────────

/** Troca o perfil (mesmo tipo). Proteções 3, 4 e 5; registra no histórico (critério 9). */
export async function alterarPerfilDaPessoa(autor: AutorDaAcao, id: string, perfilId: string): Promise<void> {
  const alvo = await carregarAlvo(id);
  garantirGerencia(autor, alvo);
  const perfil = UUID.test(perfilId)
    ? await banco.perfilAcesso.findUnique({ where: { id: perfilId }, include: { permissoes: true } })
    : null;
  if (!perfil) throw new ErroValidacao("Perfil inválido.");
  if (perfil.tipo !== alvo.tipo) throw new ErroValidacao("O perfil precisa ser do mesmo tipo da pessoa (agente ou cliente).");
  if (perfil.id === alvo.perfilAcessoId) return;
  const motivo = motivoParaNaoAtribuirPerfil({
    autorId: autor.id,
    permissoesDoAutor: autor.permissoes,
    pessoaAlvoId: alvo.id,
    perfil: { sistema: perfil.sistema, tipo: perfil.tipo, permissoes: new Set(perfil.permissoes.map((p) => p.chave)) },
  });
  if (motivo) throw new ErroPermissao(motivo);

  await alterarProtegendoAdministradores(alvo, async (tx) => {
    await tx.pessoa.update({ where: { id }, data: { perfilAcessoId: perfil.id } });
    await tx.historicoAcesso.create({
      data: {
        evento: "PESSOA_PERFIL_ALTERADO",
        autorId: autor.id,
        pessoaAlvoId: id,
        perfilAlvoId: perfil.id,
        antes: { perfil: alvo.perfilAcesso?.nome ?? null },
        depois: { perfil: perfil.nome },
      },
    });
  });
}

/** Bloqueia e encerra todas as sessões na hora (critério 4). */
export async function bloquearPessoa(autor: AutorDaAcao, id: string): Promise<void> {
  const alvo = await carregarAlvo(id);
  garantirGerencia(autor, alvo);
  if (alvo.situacaoAcesso === "BLOQUEADA") return;
  await alterarProtegendoAdministradores(alvo, async (tx) => {
    await tx.pessoa.update({ where: { id }, data: { situacaoAcesso: "BLOQUEADA" } });
    await tx.sessao.deleteMany({ where: { pessoaId: id } });
    await tx.convite.updateMany({ where: { pessoaId: id, usadoEm: null, invalidadoEm: null }, data: { invalidadoEm: new Date() } });
    await tx.historicoAcesso.create({
      data: { evento: "PESSOA_BLOQUEADA", autorId: autor.id, pessoaAlvoId: id, antes: { situacaoAcesso: alvo.situacaoAcesso } },
    });
  });
}

/**
 * Desbloqueia. Volta a ATIVA só quem já tem como entrar (senha ou Google); senão SEM_ACESSO (precisa de convite).
 * Só chega aqui quem foi bloqueado fora da fila de aprovações (garantirGerencia).
 */
export async function desbloquearPessoa(autor: AutorDaAcao, id: string): Promise<void> {
  const alvo = await carregarAlvo(id);
  garantirGerencia(autor, alvo);
  if (alvo.situacaoAcesso !== "BLOQUEADA") throw new ErroValidacao("Esta pessoa não está bloqueada.");
  const contas = await banco.contaAcesso.count({ where: { pessoaId: id } });
  const nova: SituacaoAcesso = contas > 0 && alvo.perfilAcessoId ? "ATIVA" : "SEM_ACESSO";
  await banco.$transaction([
    banco.pessoa.update({ where: { id }, data: { situacaoAcesso: nova } }),
    banco.historicoAcesso.create({
      data: { evento: "PESSOA_DESBLOQUEADA", autorId: autor.id, pessoaAlvoId: id, depois: { situacaoAcesso: nova } },
    }),
  ]);
}

/** Exclusão lógica: some das listas, perde o acesso, continua no histórico. */
export async function excluirPessoa(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "pessoas.excluir");
  const alvo = await carregarAlvo(id);
  garantirGerencia(autor, alvo, { permitirFila: true });
  await alterarProtegendoAdministradores(alvo, async (tx) => {
    await tx.pessoa.update({ where: { id }, data: { excluidoEm: new Date() } });
    await tx.sessao.deleteMany({ where: { pessoaId: id } });
    await tx.fotoPessoa.deleteMany({ where: { pessoaId: id } }); // dado pessoal que não precisa ficar (D-069)
    await tx.convite.updateMany({ where: { pessoaId: id, usadoEm: null, invalidadoEm: null }, data: { invalidadoEm: new Date() } });
    await tx.historicoAcesso.create({
      data: { evento: "PESSOA_BLOQUEADA", autorId: autor.id, pessoaAlvoId: id, depois: { excluida: true } },
    });
  });
}

// ─── Vínculos, contatos e equipes ───────────────────────────────────────────

/** Vincula (ou muda o gestor do vínculo). Mudança de gestor altera o que o cliente vê: fica no histórico. */
export async function vincularOrganizacao(autor: AutorDaAcao, pessoaId: string, organizacaoId: string, gestor: boolean) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  const org = UUID.test(organizacaoId)
    ? await banco.organizacao.findFirst({ where: { id: organizacaoId, excluidoEm: null } })
    : null;
  if (!org) throw new ErroValidacao("Empresa não encontrada.");
  const anterior = await banco.vinculoOrganizacao.findUnique({ where: { pessoaId_organizacaoId: { pessoaId, organizacaoId } } });
  await banco.$transaction(async (tx) => {
    await tx.vinculoOrganizacao.upsert({
      where: { pessoaId_organizacaoId: { pessoaId, organizacaoId } },
      create: { pessoaId, organizacaoId, gestor },
      update: { gestor },
    });
    if ((anterior?.gestor ?? false) !== gestor) {
      await tx.historicoAcesso.create({
        data: {
          evento: "GESTOR_ALTERADO",
          autorId: autor.id,
          pessoaAlvoId: pessoaId,
          antes: { organizacaoId, gestor: anterior?.gestor ?? null },
          depois: { organizacaoId, organizacao: org.nomeFantasia, gestor },
        },
      });
    }
  });
}

export async function desvincularOrganizacao(autor: AutorDaAcao, pessoaId: string, organizacaoId: string) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  const anterior = await banco.vinculoOrganizacao.findFirst({ where: { pessoaId, organizacaoId } });
  if (!anterior) return;
  await banco.$transaction(async (tx) => {
    await tx.vinculoOrganizacao.delete({ where: { id: anterior.id } });
    if (anterior.gestor) {
      await tx.historicoAcesso.create({
        data: {
          evento: "GESTOR_ALTERADO",
          autorId: autor.id,
          pessoaAlvoId: pessoaId,
          antes: { organizacaoId, gestor: true },
          depois: { organizacaoId, desvinculado: true },
        },
      });
    }
  });
}

export async function adicionarEmail(autor: AutorDaAcao, pessoaId: string, emailBruto: string, tipo: TipoEmail) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  const email = emailBruto.trim().toLowerCase();
  if (!emailValido(email)) throw new ErroValidacao("E-mail inválido.");
  if (!TIPOS_EMAIL.includes(tipo)) throw new ErroValidacao("Tipo inválido.");
  try {
    await banco.emailPessoa.create({ data: { pessoaId, email, tipo } });
  } catch (erro) {
    if (violouUnico(erro)) throw new ErroValidacao("Este e-mail já está na lista.");
    throw erro;
  }
}

export async function removerEmail(autor: AutorDaAcao, pessoaId: string, emailId: string) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  await banco.emailPessoa.deleteMany({ where: { id: emailId, pessoaId } });
}

export async function adicionarTelefone(
  autor: AutorDaAcao,
  pessoaId: string,
  dados: { numero: string; tipo: TipoTelefone; aceitaContato: boolean },
) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  const numero = dados.numero.trim();
  if (numero.replace(/\D/g, "").length < 8 || numero.length > 30) throw new ErroValidacao("Telefone inválido.");
  if (!TIPOS_TELEFONE.includes(dados.tipo)) throw new ErroValidacao("Tipo inválido.");
  await banco.telefonePessoa.create({ data: { pessoaId, numero, tipo: dados.tipo, aceitaContato: dados.aceitaContato } });
}

export async function removerTelefone(autor: AutorDaAcao, pessoaId: string, telefoneId: string) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  await banco.telefonePessoa.deleteMany({ where: { id: telefoneId, pessoaId } });
}

/** Define as equipes de um agente. */
export async function definirEquipes(autor: AutorDaAcao, pessoaId: string, equipeIds: string[]) {
  const alvo = await carregarAlvo(pessoaId);
  garantirGerencia(autor, alvo);
  if (alvo.tipo !== "AGENTE") throw new ErroValidacao("Só agentes participam de equipes.");
  const validas = await banco.equipe.findMany({ where: { id: { in: equipeIds.filter((e) => UUID.test(e)) } }, select: { id: true } });
  await banco.$transaction([
    banco.membroEquipe.deleteMany({ where: { pessoaId } }),
    banco.membroEquipe.createMany({ data: validas.map((e) => ({ pessoaId, equipeId: e.id })) }),
  ]);
}

// ─── Opções e sugestões ─────────────────────────────────────────────────────

/** Perfis que o autor pode atribuir (proteção 4), de um tipo ou de todos. */
export async function perfisAtribuiveis(autor: AutorDaAcao, tipo?: TipoPessoa) {
  const perfis = await banco.perfilAcesso.findMany({
    where: tipo ? { tipo } : {},
    include: { permissoes: { select: { chave: true } } },
    orderBy: [{ tipo: "asc" }, { nome: "asc" }],
  });
  return perfis
    .filter((p) => autor.permissoes.has(chaveCadastro(p.tipo)))
    .filter((p) => p.permissoes.every((x) => autor.permissoes.has(x.chave)))
    .map((p) => ({ id: p.id, nome: p.nome, tipo: p.tipo, padrao: p.padrao }));
}

/** Regra de associação pelo domínio do e-mail (especificação 4.3): o agente confirma. */
export async function sugerirPorEmail(autor: AutorDaAcao, email: string) {
  garantirPermissao(autor, "pessoas.ver");
  const dominio = email.trim().toLowerCase().split("@")[1];
  if (!dominio) return null;
  const regra = await banco.regraAssociacao.findUnique({
    where: { dominio },
    include: { organizacao: { select: { id: true, nomeFantasia: true, excluidoEm: true } } },
  });
  if (regra && !regra.organizacao.excluidoEm) {
    return {
      organizacaoId: regra.organizacaoId,
      organizacaoNome: regra.organizacao.nomeFantasia,
      perfilAcessoId: regra.perfilAcessoId,
      classificacaoId: regra.classificacaoId,
    };
  }
  // Sem regra: sugere a organização dona do domínio, se houver.
  const dono = await banco.dominioOrganizacao.findUnique({
    where: { dominio },
    include: { organizacao: { select: { id: true, nomeFantasia: true, excluidoEm: true } } },
  });
  if (!dono || dono.organizacao.excluidoEm) return null;
  return { organizacaoId: dono.organizacaoId, organizacaoNome: dono.organizacao.nomeFantasia, perfilAcessoId: null, classificacaoId: null };
}

/** Busca rápida de organizações (empresas e departamentos) para vincular. */
export async function buscarOrganizacoesParaVinculo(autor: AutorDaAcao, texto: string) {
  garantirPermissao(autor, "pessoas.ver");
  if (texto.trim().length < 2) return [];
  const padrao = `%${escaparLike(texto.trim().slice(0, 100))}%`;
  return banco.$queryRaw<{ id: string; nome: string; pai: string | null }[]>`
    SELECT o.id, o."nomeFantasia" AS nome, p."nomeFantasia" AS pai
    FROM organizacao o LEFT JOIN organizacao p ON p.id = o."organizacaoPaiId"
    WHERE o."excluidoEm" IS NULL AND (
      sem_acento(o."nomeFantasia") LIKE sem_acento(${padrao})
      OR sem_acento(coalesce(p."nomeFantasia", '')) LIKE sem_acento(${padrao})
      OR o."cnpjCpf" LIKE ${padrao}
    )
    ORDER BY coalesce(p."nomeFantasia", o."nomeFantasia"), o."nomeFantasia"
    LIMIT 20`;
}
