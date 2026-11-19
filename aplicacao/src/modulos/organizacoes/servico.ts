import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { SituacaoOrganizacao } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { escaparLike, ITENS_POR_PAGINA } from "@/lib/busca";
import { ErroValidacao } from "@/lib/erros";
import { type ErrosCampos, LeitorFormulario, normalizarDominio } from "@/lib/validacao";
import { documentoValido, normalizarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";

/**
 * Organizações (empresas e departamentos). Especificação 3.1 e 4.3; critérios 6, 10, 11 e 12.
 */

export const SITUACOES_ORGANIZACAO = ["ATIVO", "EM_IMPLANTACAO", "BLOQUEADO", "INATIVO"] as const;
export const ROTULO_SITUACAO_ORGANIZACAO: Record<SituacaoOrganizacao, string> = {
  ATIVO: "Ativo",
  EM_IMPLANTACAO: "Em implantação",
  BLOQUEADO: "Bloqueado",
  INATIVO: "Inativo",
};

function violouUnico(erro: unknown, campo?: string): boolean {
  if (!(erro instanceof Prisma.PrismaClientKnownRequestError) || erro.code !== "P2002") return false;
  if (!campo) return true;
  return JSON.stringify(erro.meta ?? {}).includes(campo);
}

// ─── Busca ──────────────────────────────────────────────────────────────────

export interface FiltrosOrganizacao {
  busca?: string;
  situacao?: string;
  classificacaoId?: string;
  pagina?: number;
}

/**
 * Ids das empresas que casam com o texto: nome fantasia ou razão social sem acento e sem maiúscula, CNPJ/CPF com ou
 * sem pontuação, ou domínio.
 */
export async function idsPorBusca(busca: string): Promise<string[]> {
  const termo = busca.trim().slice(0, 100);
  const padrao = `%${escaparLike(termo)}%`;
  const doc = normalizarDocumento(termo);
  const padraoDoc = /^[0-9A-Z]{3,14}$/.test(doc) && /\d/.test(doc) ? `%${doc}%` : null;
  const linhas = await banco.$queryRaw<{ id: string }[]>`
    SELECT o.id FROM organizacao o
    WHERE o.tipo = 'EMPRESA' AND o."excluidoEm" IS NULL AND (
      sem_acento(o."nomeFantasia") LIKE sem_acento(${padrao})
      OR sem_acento(coalesce(o."razaoSocial", '')) LIKE sem_acento(${padrao})
      OR (${padraoDoc}::text IS NOT NULL AND o."cnpjCpf" LIKE ${padraoDoc}::text)
      OR EXISTS (
        SELECT 1 FROM dominio_organizacao d WHERE d."organizacaoId" = o.id AND d.dominio LIKE lower(${padrao})
      )
    )`;
  return linhas.map((l) => l.id);
}

export async function listarOrganizacoes(autor: AutorDaAcao, filtros: FiltrosOrganizacao) {
  garantirPermissao(autor, "organizacoes.ver");
  const pagina = filtros.pagina ?? 1;
  const where: Prisma.OrganizacaoWhereInput = { tipo: "EMPRESA", excluidoEm: null };
  if (filtros.busca?.trim()) where.id = { in: await idsPorBusca(filtros.busca) };
  if (filtros.situacao && (SITUACOES_ORGANIZACAO as readonly string[]).includes(filtros.situacao)) {
    where.situacao = filtros.situacao as SituacaoOrganizacao;
  }
  if (filtros.classificacaoId && /^[0-9a-f-]{36}$/i.test(filtros.classificacaoId)) where.classificacaoId = filtros.classificacaoId;

  const [total, itens] = await Promise.all([
    banco.organizacao.count({ where }),
    banco.organizacao.findMany({
      where,
      orderBy: { nomeFantasia: "asc" },
      skip: (pagina - 1) * ITENS_POR_PAGINA,
      take: ITENS_POR_PAGINA,
      select: {
        id: true,
        nomeFantasia: true,
        razaoSocial: true,
        cnpjCpf: true,
        cidade: true,
        uf: true,
        situacao: true,
        classificacao: { select: { nome: true } },
      },
    }),
  ]);
  return { total, itens, pagina, paginas: Math.max(1, Math.ceil(total / ITENS_POR_PAGINA)) };
}

export async function obterOrganizacao(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "organizacoes.ver");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return banco.organizacao.findFirst({
    where: { id, tipo: "EMPRESA", excluidoEm: null },
    include: {
      classificacao: true,
      csResponsavel: { select: { id: true, nome: true } },
      dominios: { orderBy: { dominio: "asc" } },
      departamentos: { where: { excluidoEm: null }, orderBy: { nomeFantasia: "asc" } },
      vinculos: {
        where: { pessoa: { excluidoEm: null } },
        include: { pessoa: { select: { id: true, nome: true, email: true, situacaoAcesso: true } } },
        orderBy: { pessoa: { nome: "asc" } },
      },
    },
  });
}

// ─── Cadastro ───────────────────────────────────────────────────────────────

export type ResultadoSalvar = { id: string } | { erros: ErrosCampos };

/** Data AAAA-MM-DD (campo date do navegador); vazio → null. */
function lerData(l: LeitorFormulario, campo: string): Date | null {
  const v = l.texto(campo, 10);
  if (!v) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(d.getTime()) || !d.toISOString().startsWith(v)) {
    l.erros[campo] = "Data inválida.";
    return null;
  }
  return d;
}

function lerDadosEmpresa(dados: FormData) {
  const l = new LeitorFormulario(dados);
  const docBruto = l.texto("cnpjCpf", 20);
  const cnpjCpf = docBruto ? documentoValido(docBruto) : null;
  if (docBruto && !cnpjCpf) l.erros.cnpjCpf = "CNPJ/CPF inválido.";
  const docContabilBruto = l.texto("cnpjCpfEmpresaContabil", 20);
  const cnpjCpfEmpresaContabil = docContabilBruto ? documentoValido(docContabilBruto) : null;
  if (docContabilBruto && !cnpjCpfEmpresaContabil) l.erros.cnpjCpfEmpresaContabil = "CNPJ/CPF inválido.";

  const valores = {
    nomeFantasia: l.obrigatorio("nomeFantasia"),
    razaoSocial: l.obrigatorio("razaoSocial"),
    cnpjCpf,
    ramoAtividade: l.texto("ramoAtividade"),
    inscricaoEstadual: l.texto("inscricaoEstadual", 30),
    inscricaoMunicipal: l.texto("inscricaoMunicipal", 30),
    emailPrincipal: l.email("emailPrincipal"),
    telefonePrincipal: l.texto("telefonePrincipal", 30),
    telefoneSecundario: l.texto("telefoneSecundario", 30),
    cep: l.cep("cep"),
    logradouro: l.texto("logradouro"),
    numero: l.texto("numero", 20),
    complemento: l.texto("complemento", 100),
    bairro: l.texto("bairro", 100),
    cidade: l.texto("cidade", 100),
    uf: l.uf("uf"),
    situacao: l.opcao("situacao", SITUACOES_ORGANIZACAO, "ATIVO"),
    classificacaoId: l.id("classificacaoId"),
    observacoesInternas: l.texto("observacoesInternas", 5000),
    bancoDados: l.texto("bancoDados"),
    bancoDados2: l.texto("bancoDados2"),
    layoutSistemaContabil: l.texto("layoutSistemaContabil"),
    cnpjCpfEmpresaContabil,
    extratoAutomatico: l.simNao("extratoAutomatico"),
    pacoteConhecimento: l.texto("pacoteConhecimento"),
    csResponsavelId: l.id("csResponsavelId"),
    vendedorResponsavel: l.texto("vendedorResponsavel"),
    codigoReferencia: l.texto("codigoReferencia", 100),
    codigoReferenciaAdicional: l.texto("codigoReferenciaAdicional", 100),
    situacaoCadastral: l.texto("situacaoCadastral", 100),
    dataAbertura: lerData(l, "dataAbertura"),
    naturezaJuridica: l.texto("naturezaJuridica", 200),
    porte: l.texto("porte", 100),
    cnaePrincipal: l.texto("cnaePrincipal", 300),
  };
  return { valores, erros: l.erros };
}

export async function salvarOrganizacao(autor: AutorDaAcao, id: string | null, dados: FormData): Promise<ResultadoSalvar> {
  garantirPermissao(autor, "organizacoes.cadastrar");
  const { valores, erros } = lerDadosEmpresa(dados);

  if (valores.csResponsavelId) {
    const cs = await banco.pessoa.findFirst({ where: { id: valores.csResponsavelId, tipo: "AGENTE", excluidoEm: null } });
    if (!cs) erros.csResponsavelId = "Escolha um agente.";
  }
  if (valores.classificacaoId && !(await banco.classificacao.findUnique({ where: { id: valores.classificacaoId } }))) {
    erros.classificacaoId = "Classificação inválida.";
  }
  if (Object.keys(erros).length) return { erros };
  // A tela marca quando os dados vieram da consulta na Receita (D-042).
  const dadosSalvos = { ...valores, ...(dados.get("cnpjConsultado") === "1" ? { cnpjConsultadoEm: new Date() } : {}) };

  try {
    if (id) {
      const existente = await banco.organizacao.findFirst({ where: { id, tipo: "EMPRESA", excluidoEm: null } });
      if (!existente) throw new ErroValidacao("Organização não encontrada.");
      await banco.organizacao.update({ where: { id }, data: dadosSalvos });
      return { id };
    }
    const criada = await banco.organizacao.create({ data: { ...dadosSalvos, tipo: "EMPRESA" } });
    return { id: criada.id };
  } catch (erro) {
    if (violouUnico(erro, "cnpjCpf")) return { erros: { cnpjCpf: "Já existe uma organização com este CNPJ/CPF." } };
    throw erro;
  }
}

/** Exclusão lógica: some das listas, continua no histórico e nos vínculos. */
export async function excluirOrganizacao(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "organizacoes.excluir");
  if (await banco.organizacao.findFirst({ where: { id, empresaDosAgentes: true } })) {
    throw new ErroValidacao("A empresa dos agentes não pode ser excluída.");
  }
  const r = await banco.organizacao.updateMany({
    where: { id, tipo: "EMPRESA", excluidoEm: null, empresaDosAgentes: false },
    data: { excluidoEm: new Date() },
  });
  if (r.count !== 1) throw new ErroValidacao("Organização não encontrada.");
}

// ─── Domínios e departamentos ───────────────────────────────────────────────

export async function adicionarDominio(autor: AutorDaAcao, organizacaoId: string, texto: string): Promise<void> {
  garantirPermissao(autor, "organizacoes.cadastrar");
  const dominio = normalizarDominio(texto);
  if (!dominio) throw new ErroValidacao("Domínio inválido. Exemplo: empresa.com.br");
  const org = await banco.organizacao.findFirst({ where: { id: organizacaoId, tipo: "EMPRESA", excluidoEm: null } });
  if (!org) throw new ErroValidacao("Organização não encontrada.");
  try {
    await banco.dominioOrganizacao.create({ data: { dominio, organizacaoId } });
  } catch (erro) {
    if (violouUnico(erro)) throw new ErroValidacao("Este domínio já pertence a outra organização.");
    throw erro;
  }
}

export async function removerDominio(autor: AutorDaAcao, dominioId: string): Promise<void> {
  garantirPermissao(autor, "organizacoes.cadastrar");
  await banco.dominioOrganizacao.deleteMany({ where: { id: dominioId } });
}

export async function criarDepartamento(autor: AutorDaAcao, organizacaoId: string, nomeBruto: string): Promise<void> {
  garantirPermissao(autor, "departamentos.cadastrar");
  const nome = nomeBruto.trim();
  if (nome.length < 2 || nome.length > 200) throw new ErroValidacao("Informe o nome do departamento.");
  const org = await banco.organizacao.findFirst({ where: { id: organizacaoId, tipo: "EMPRESA", excluidoEm: null } });
  if (!org) throw new ErroValidacao("Organização não encontrada.");
  await banco.organizacao.create({ data: { tipo: "DEPARTAMENTO", organizacaoPaiId: organizacaoId, nomeFantasia: nome } });
}

export async function excluirDepartamento(autor: AutorDaAcao, departamentoId: string): Promise<void> {
  garantirPermissao(autor, "departamentos.excluir");
  const r = await banco.organizacao.updateMany({
    where: { id: departamentoId, tipo: "DEPARTAMENTO", excluidoEm: null },
    data: { excluidoEm: new Date() },
  });
  if (r.count !== 1) throw new ErroValidacao("Departamento não encontrado.");
}

/** Opções para os formulários. */
export async function opcoesOrganizacao() {
  const [classificacoes, agentes] = await Promise.all([
    banco.classificacao.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    banco.pessoa.findMany({
      where: { tipo: "AGENTE", excluidoEm: null, situacaoAcesso: "ATIVA" },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);
  return { classificacoes, agentes };
}

// ─── Empresa dos agentes (D-042) ────────────────────────────────────────────

type ClienteBanco = Pick<typeof banco, "organizacao" | "vinculoOrganizacao" | "pessoa">;

/** Vincula o agente à empresa dos agentes, se houver uma marcada. Usado ao cadastrar e ao aprovar agentes. */
export async function vincularAEmpresaDosAgentes(db: ClienteBanco, pessoaId: string): Promise<void> {
  const empresa = await db.organizacao.findFirst({ where: { empresaDosAgentes: true, excluidoEm: null }, select: { id: true } });
  if (!empresa) return;
  await db.vinculoOrganizacao.createMany({ data: [{ pessoaId, organizacaoId: empresa.id, gestor: false }], skipDuplicates: true });
}

/**
 * Marca a empresa a que todos os agentes pertencem (o próprio Conciliador) e vincula todos os agentes atuais.
 * Só quem tem conta.configurar (de fábrica, Administradores).
 */
export async function definirEmpresaDosAgentes(autor: AutorDaAcao, organizacaoId: string): Promise<number> {
  garantirPermissao(autor, "conta.configurar");
  if (!/^[0-9a-f-]{36}$/i.test(organizacaoId)) throw new ErroValidacao("Empresa não encontrada.");
  return banco.$transaction(async (tx) => {
    const empresa = await tx.organizacao.findFirst({ where: { id: organizacaoId, tipo: "EMPRESA", excluidoEm: null } });
    if (!empresa) throw new ErroValidacao("Empresa não encontrada.");
    await tx.organizacao.updateMany({ where: { empresaDosAgentes: true, id: { not: organizacaoId } }, data: { empresaDosAgentes: false } });
    await tx.organizacao.update({ where: { id: organizacaoId }, data: { empresaDosAgentes: true } });
    const agentes = await tx.pessoa.findMany({ where: { tipo: "AGENTE", excluidoEm: null }, select: { id: true } });
    const r = await tx.vinculoOrganizacao.createMany({
      data: agentes.map((a) => ({ pessoaId: a.id, organizacaoId, gestor: false })),
      skipDuplicates: true,
    });
    return r.count;
  });
}
