import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { LeitorFormulario } from "@/lib/validacao";
import { emailDeAgentePermitido } from "@/modulos/acesso/google";
import { pessoaDoPortal } from "@/modulos/chamados/cliente";
import { ErroPermissao } from "@/modulos/permissoes/regras";

/**
 * Cliente admin no portal (D-092): o gestor da empresa vê e corrige os dados de contato da própria empresa e cadastra ou
 * desvincula os funcionários dela. Tudo no servidor: a empresa vem do vínculo de gestor (nunca do que a tela manda), o
 * funcionário entra como Cliente comum (só os próprios chamados) e nada disso mexe em outra empresa. Quem escolheu ver o
 * portal como Cliente (D-087) perde estes poderes até voltar a Cliente admin.
 */

/** Empresa que o gestor administra: a pedida, se for dele; senão a primeira. Falha se ele não é gestor (ou está como Cliente). */
export async function empresaDoGestor(gestorId: string, organizacaoId?: string | null): Promise<string> {
  const quem = await pessoaDoPortal(gestorId);
  if (!quem || quem.tipo !== "CLIENTE" || quem.empresasGestor.length === 0) throw new ErroPermissao();
  if (organizacaoId) {
    if (!quem.empresasGestor.includes(organizacaoId)) throw new ErroPermissao();
    return organizacaoId;
  }
  return quem.empresasGestor[0];
}

const CAMPOS_EMPRESA = {
  id: true,
  nomeFantasia: true,
  razaoSocial: true,
  cnpjCpf: true,
  ramoAtividade: true,
  porte: true,
  situacaoCadastral: true,
  inscricaoEstadual: true,
  inscricaoMunicipal: true,
  emailPrincipal: true,
  telefonePrincipal: true,
  telefoneSecundario: true,
  cep: true,
  logradouro: true,
  numero: true,
  complemento: true,
  bairro: true,
  cidade: true,
  uf: true,
} satisfies Prisma.OrganizacaoSelect;

/** Dados da empresa do gestor. Só os campos desta lista saem daqui (nada interno: banco de dados, responsáveis, observações). */
export async function obterEmpresaDoGestor(gestorId: string) {
  const id = await empresaDoGestor(gestorId);
  return banco.organizacao.findFirstOrThrow({ where: { id, excluidoEm: null }, select: CAMPOS_EMPRESA });
}

export type CamposEditaveisDaEmpresa = "nomeFantasia" | "emailPrincipal" | "telefonePrincipal" | "telefoneSecundario" | "inscricaoEstadual" | "inscricaoMunicipal" | "cep" | "logradouro" | "numero" | "complemento" | "bairro" | "cidade" | "uf";

/** Razão social, CNPJ e dados da Receita ficam só para leitura: quem corrige é o atendimento. */
export async function atualizarEmpresaDoGestor(gestorId: string, dados: FormData): Promise<void> {
  const id = await empresaDoGestor(gestorId);
  const l = new LeitorFormulario(dados);
  const novos = {
    nomeFantasia: l.obrigatorio("nomeFantasia", 200),
    emailPrincipal: l.email("emailPrincipal"),
    telefonePrincipal: l.texto("telefonePrincipal", 30),
    telefoneSecundario: l.texto("telefoneSecundario", 30),
    inscricaoEstadual: l.texto("inscricaoEstadual", 30),
    inscricaoMunicipal: l.texto("inscricaoMunicipal", 30),
    cep: l.cep("cep"),
    logradouro: l.texto("logradouro", 200),
    numero: l.texto("numero", 20),
    complemento: l.texto("complemento", 100),
    bairro: l.texto("bairro", 100),
    cidade: l.texto("cidade", 100),
    uf: l.uf("uf"),
  } satisfies Record<CamposEditaveisDaEmpresa, string | null>;
  if (!l.valido) throw new ErroValidacao(Object.values(l.erros)[0]);

  await banco.$transaction(async (tx) => {
    const antes = await tx.organizacao.findFirstOrThrow({ where: { id, excluidoEm: null }, select: CAMPOS_EMPRESA });
    const mudou = (Object.keys(novos) as CamposEditaveisDaEmpresa[]).filter((c) => (antes[c] ?? null) !== novos[c]);
    if (mudou.length === 0) return;
    await tx.organizacao.update({ where: { id }, data: novos });
    await tx.historicoAcesso.create({
      data: {
        evento: "EMPRESA_ALTERADA_PELO_GESTOR",
        autorId: gestorId,
        antes: { organizacaoId: id, ...Object.fromEntries(mudou.map((c) => [c, antes[c] ?? null])) },
        depois: { organizacaoId: id, ...Object.fromEntries(mudou.map((c) => [c, novos[c]])) },
      },
    });
  });
}

export interface PessoaDaEmpresa {
  id: string;
  nome: string;
  email: string | null;
  cargo: string | null;
  gestor: boolean;
  situacaoAcesso: string;
}

/** Quem está vinculado à empresa do gestor (clientes e gestores; nunca agentes). */
export async function listarPessoasDaEmpresa(gestorId: string): Promise<PessoaDaEmpresa[]> {
  const id = await empresaDoGestor(gestorId);
  const vinculos = await banco.vinculoOrganizacao.findMany({
    where: { organizacaoId: id, pessoa: { tipo: "CLIENTE", excluidoEm: null } },
    select: { gestor: true, pessoa: { select: { id: true, nome: true, email: true, cargo: true, situacaoAcesso: true } } },
  });
  return vinculos
    .map((v) => ({ ...v.pessoa, gestor: v.gestor }))
    .sort((a, b) => Number(b.gestor) - Number(a.gestor) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * Cadastra um funcionário na empresa do gestor: Cliente comum, sem acesso até o primeiro login com o Google desse e-mail
 * (aí vira ativo, como no convite). E-mail já cadastrado em qualquer lugar não é reaproveitado: quem resolve é o
 * atendimento, para o gestor não puxar a pessoa de outra empresa.
 */
export async function cadastrarFuncionario(gestorId: string, dados: FormData): Promise<void> {
  const organizacaoId = await empresaDoGestor(gestorId);
  const l = new LeitorFormulario(dados);
  const nome = l.obrigatorio("nome", 200);
  const email = l.email("email", true);
  const cargo = l.texto("cargo", 100);
  if (!l.valido) throw new ErroValidacao(Object.values(l.erros)[0]);
  if (!email || emailDeAgentePermitido(email)) throw new ErroValidacao("Use o e-mail do funcionário na empresa dele, não um e-mail do Conciliador.");
  if (nome.length < 2) throw new ErroValidacao("Informe o nome do funcionário.");

  const perfil = await banco.perfilAcesso.findFirst({
    where: { tipo: "CLIENTE", escopoChamadosCliente: "PROPRIOS" },
    orderBy: [{ padrao: "desc" }, { criadoEm: "asc" }],
    select: { id: true, nome: true },
  });
  if (!perfil) throw new Error("Perfil de cliente comum não encontrado.");
  if (await banco.pessoa.findUnique({ where: { email }, select: { id: true } })) {
    throw new ErroValidacao("Este e-mail já está cadastrado. Peça ao atendimento para vincular a pessoa à sua empresa.");
  }

  await banco.$transaction(async (tx) => {
    const criada = await tx.pessoa.create({
      data: { nome, email, cargo, tipo: "CLIENTE", perfilAcessoId: perfil.id, situacaoAcesso: "SEM_ACESSO", vinculos: { create: { organizacaoId, gestor: false } } },
      select: { id: true },
    });
    await tx.historicoAcesso.create({
      data: { evento: "PESSOA_CADASTRADA_PELO_GESTOR", autorId: gestorId, pessoaAlvoId: criada.id, perfilAlvoId: perfil.id, depois: { organizacaoId, perfil: perfil.nome, email } },
    });
  });
}

/**
 * Tira o funcionário da empresa do gestor (só o vínculo; a pessoa e os chamados dela continuam). Não vale para o próprio
 * gestor nem para outro gestor: mexer em gestor é com o atendimento.
 */
export async function desvincularFuncionario(gestorId: string, pessoaId: string): Promise<void> {
  const organizacaoId = await empresaDoGestor(gestorId);
  if (pessoaId === gestorId) throw new ErroValidacao("Você não pode remover a si mesmo.");
  const vinculo = await banco.vinculoOrganizacao.findFirst({
    where: { organizacaoId, pessoaId, pessoa: { tipo: "CLIENTE", excluidoEm: null } },
    select: { gestor: true },
  });
  if (!vinculo) throw new ErroValidacao("Esta pessoa não é da sua empresa.");
  if (vinculo.gestor) throw new ErroValidacao("Para remover outro gestor, fale com o atendimento.");
  await banco.$transaction([
    banco.vinculoOrganizacao.delete({ where: { pessoaId_organizacaoId: { pessoaId, organizacaoId } } }),
    banco.historicoAcesso.create({ data: { evento: "PESSOA_DESVINCULADA_PELO_GESTOR", autorId: gestorId, pessoaAlvoId: pessoaId, antes: { organizacaoId, gestor: false } } }),
  ]);
}
