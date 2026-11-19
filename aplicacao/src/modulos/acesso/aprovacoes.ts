import "server-only";
import { banco } from "@/lib/banco";
import { vincularAEmpresaDosAgentes } from "@/modulos/organizacoes/servico";
import { ErroValidacao } from "@/lib/erros";
import { ErroPermissao, motivoParaNaoAtribuirPerfil } from "@/modulos/permissoes/regras";
import type { PessoaLogada } from "./sessao";

/**
 * Fila de aprovações (D-027; especificação 4.0 e tela /atendimento/pessoas/aprovacoes; critérios 15 e 16).
 * Cada função confere a permissão de novo, mesmo que a página já tenha conferido (D-012).
 */

const UUID = /^[0-9a-f-]{36}$/i;

function idValido(id: string) {
  if (!UUID.test(id)) throw new ErroValidacao("Solicitação não encontrada.");
}

function exigir(autor: PessoaLogada, chave: string) {
  if (autor.situacaoAcesso !== "ATIVA" || autor.tipo !== "AGENTE" || !autor.permissoes.has(chave)) {
    throw new ErroPermissao();
  }
}

const camposFila = {
  id: true,
  nome: true,
  email: true,
  tipo: true,
  criadoEm: true,
  empresaInformada: true,
  cnpjInformado: true,
  perfilSolicitado: { select: { id: true, nome: true } },
  vinculos: { select: { organizacao: { select: { id: true, nomeFantasia: true } } } },
} as const;

export async function listarFila(autor: PessoaLogada) {
  const ativo = autor.situacaoAcesso === "ATIVA" && autor.tipo === "AGENTE";
  const podeAgente = ativo && autor.permissoes.has("pessoas.aprovar_agente");
  const podeCliente = ativo && autor.permissoes.has("pessoas.aprovar_cliente");
  if (!podeAgente && !podeCliente) throw new ErroPermissao();

  const [agentes, clientes, novosContatos] = await Promise.all([
    podeAgente
      ? banco.pessoa.findMany({
          where: { tipo: "AGENTE", situacaoAcesso: "AGUARDANDO_APROVACAO", excluidoEm: null },
          select: camposFila,
          orderBy: { criadoEm: "asc" },
        })
      : [],
    podeCliente
      ? banco.pessoa.findMany({
          where: { tipo: "CLIENTE", situacaoAcesso: "AGUARDANDO_APROVACAO", excluidoEm: null },
          select: camposFila,
          orderBy: { criadoEm: "asc" },
        })
      : [],
    // Entraram sozinhos com CNPJ já cadastrado e ainda não foram conferidos.
    podeCliente
      ? banco.pessoa.findMany({
          where: {
            tipo: "CLIENTE",
            situacaoAcesso: "ATIVA",
            cnpjInformado: { not: null },
            aprovadoEm: null,
            excluidoEm: null,
          },
          select: camposFila,
          orderBy: { criadoEm: "asc" },
        })
      : [],
  ]);

  // Para clientes aguardando: a empresa já foi cadastrada depois do primeiro acesso?
  const cnpjs = clientes.map((c) => c.cnpjInformado).filter((c): c is string => Boolean(c));
  const empresas = cnpjs.length
    ? await banco.organizacao.findMany({
        where: { tipo: "EMPRESA", cnpjCpf: { in: cnpjs }, excluidoEm: null },
        select: { id: true, nomeFantasia: true, cnpjCpf: true },
      })
    : [];
  const empresaPorCnpj = new Map(empresas.map((e) => [e.cnpjCpf, e]));

  return {
    agentes,
    clientes: clientes.map((c) => ({ ...c, empresaCadastrada: c.cnpjInformado ? (empresaPorCnpj.get(c.cnpjInformado) ?? null) : null })),
    novosContatos,
  };
}

async function permissoesDoPerfil(perfilId: string) {
  if (!UUID.test(perfilId)) throw new ErroValidacao("Perfil não encontrado.");
  const perfil = await banco.perfilAcesso.findUnique({ where: { id: perfilId }, include: { permissoes: true } });
  if (!perfil) throw new ErroValidacao("Perfil não encontrado.");
  return { ...perfil, conjunto: new Set(perfil.permissoes.map((p) => p.chave)) };
}

async function pessoaAguardando(pessoaId: string, tipo: "AGENTE" | "CLIENTE") {
  idValido(pessoaId);
  const pessoa = await banco.pessoa.findUnique({ where: { id: pessoaId } });
  if (!pessoa || pessoa.excluidoEm || pessoa.tipo !== tipo || pessoa.situacaoAcesso !== "AGUARDANDO_APROVACAO") {
    throw new ErroValidacao("Esta solicitação não está mais aguardando aprovação.");
  }
  return pessoa;
}

/** Aprova um agente com o perfil escolhido (o pedido por ele ou outro). Proteções 2, 3, 4 e 8. */
export async function aprovarAgente(autor: PessoaLogada, pessoaId: string, perfilId: string): Promise<void> {
  exigir(autor, "pessoas.aprovar_agente");
  const pessoa = await pessoaAguardando(pessoaId, "AGENTE");
  const perfil = await permissoesDoPerfil(perfilId);
  if (perfil.tipo !== "AGENTE") throw new ErroValidacao("Escolha um perfil de agente.");
  const motivo = motivoParaNaoAtribuirPerfil({
    autorId: autor.id,
    permissoesDoAutor: autor.permissoes,
    pessoaAlvoId: pessoa.id,
    perfil: { sistema: perfil.sistema, tipo: perfil.tipo, permissoes: perfil.conjunto },
  });
  if (motivo) throw new ErroPermissao(motivo);

  await banco.$transaction([
    banco.pessoa.update({
      where: { id: pessoa.id },
      data: { perfilAcessoId: perfil.id, situacaoAcesso: "ATIVA", aprovadoPorId: autor.id, aprovadoEm: new Date() },
    }),
    banco.historicoAcesso.create({
      data: {
        evento: "PESSOA_APROVADA",
        autorId: autor.id,
        pessoaAlvoId: pessoa.id,
        perfilAlvoId: perfil.id,
        antes: { situacaoAcesso: pessoa.situacaoAcesso, perfilSolicitadoId: pessoa.perfilSolicitadoId },
        depois: { situacaoAcesso: "ATIVA", perfil: perfil.nome },
      },
    }),
  ]);
  await vincularAEmpresaDosAgentes(banco, pessoa.id); // D-042
}

async function perfilClienteComum() {
  const perfil = await banco.perfilAcesso.findFirst({
    where: { tipo: "CLIENTE", escopoChamadosCliente: "PROPRIOS" },
    orderBy: [{ padrao: "desc" }, { criadoEm: "asc" }],
  });
  if (!perfil) throw new Error("Perfil de cliente comum não encontrado.");
  return perfil;
}

/**
 * Aprova um cliente que informou CNPJ novo. Se a empresa ainda não existe e o autor pode cadastrar organizações,
 * cria a empresa com o nome e o CNPJ informados. Entra sempre como cliente comum (critério 16).
 */
export async function aprovarCliente(autor: PessoaLogada, pessoaId: string): Promise<void> {
  exigir(autor, "pessoas.aprovar_cliente");
  const pessoa = await pessoaAguardando(pessoaId, "CLIENTE");
  if (!pessoa.cnpjInformado || !pessoa.empresaInformada) throw new ErroValidacao("Solicitação sem empresa informada.");

  let empresa = await banco.organizacao.findFirst({
    where: { tipo: "EMPRESA", cnpjCpf: pessoa.cnpjInformado, excluidoEm: null },
  });
  if (!empresa) {
    const excluida = await banco.organizacao.findFirst({ where: { cnpjCpf: pessoa.cnpjInformado, excluidoEm: { not: null } } });
    if (excluida) {
      throw new ErroValidacao(
        `A empresa com este CNPJ (${excluida.nomeFantasia}) foi excluída. Restaure o cadastro dela antes de aprovar ou recuse a solicitação.`,
      );
    }
  }
  const criarEmpresa = !empresa;
  if (criarEmpresa && !autor.permissoes.has("organizacoes.cadastrar")) {
    throw new ErroPermissao("A empresa ainda não está cadastrada e seu perfil não permite cadastrar organizações.");
  }
  const perfil = await perfilClienteComum();

  await banco.$transaction(async (tx) => {
    if (!empresa) {
      empresa = await tx.organizacao.create({
        data: {
          tipo: "EMPRESA",
          nomeFantasia: pessoa.empresaInformada!,
          razaoSocial: pessoa.empresaInformada!,
          cnpjCpf: pessoa.cnpjInformado!,
          situacao: "EM_IMPLANTACAO",
        },
      });
    }
    await tx.pessoa.update({
      where: { id: pessoa.id },
      data: {
        perfilAcessoId: perfil.id,
        situacaoAcesso: "ATIVA",
        aprovadoPorId: autor.id,
        aprovadoEm: new Date(),
        vinculos: { create: { organizacaoId: empresa.id, gestor: false } },
      },
    });
    await tx.historicoAcesso.create({
      data: {
        evento: "PESSOA_APROVADA",
        autorId: autor.id,
        pessoaAlvoId: pessoa.id,
        perfilAlvoId: perfil.id,
        antes: { situacaoAcesso: pessoa.situacaoAcesso },
        depois: { situacaoAcesso: "ATIVA", perfil: perfil.nome, organizacaoId: empresa.id, empresaCriada: criarEmpresa },
      },
    });
  });
}

/** Marca como conferido um cliente que entrou sozinho com CNPJ já cadastrado. */
export async function conferirContato(autor: PessoaLogada, pessoaId: string): Promise<void> {
  exigir(autor, "pessoas.aprovar_cliente");
  idValido(pessoaId);
  const pessoa = await banco.pessoa.findUnique({ where: { id: pessoaId } });
  if (
    !pessoa ||
    pessoa.excluidoEm ||
    pessoa.tipo !== "CLIENTE" ||
    pessoa.situacaoAcesso !== "ATIVA" ||
    !pessoa.cnpjInformado ||
    pessoa.aprovadoEm
  ) {
    throw new ErroValidacao("Este contato não está aguardando conferência.");
  }
  await banco.$transaction([
    banco.pessoa.update({ where: { id: pessoa.id }, data: { aprovadoPorId: autor.id, aprovadoEm: new Date() } }),
    banco.historicoAcesso.create({
      data: { evento: "PESSOA_APROVADA", autorId: autor.id, pessoaAlvoId: pessoa.id, depois: { conferido: true } },
    }),
  ]);
}

/** Recusa uma solicitação (ou um novo contato) com motivo. A pessoa passa a ver "acesso não aprovado". */
export async function recusar(autor: PessoaLogada, pessoaId: string, motivoBruto: string): Promise<void> {
  const motivo = motivoBruto.trim();
  if (motivo.length < 3 || motivo.length > 500) throw new ErroValidacao("Informe o motivo da recusa.");
  idValido(pessoaId);
  const pessoa = await banco.pessoa.findUnique({ where: { id: pessoaId } });
  if (!pessoa || pessoa.excluidoEm) throw new ErroValidacao("Pessoa não encontrada.");
  exigir(autor, pessoa.tipo === "AGENTE" ? "pessoas.aprovar_agente" : "pessoas.aprovar_cliente");
  if (pessoa.id === autor.id) throw new ErroPermissao("Ninguém recusa o próprio acesso.");

  const aguardando = pessoa.situacaoAcesso === "AGUARDANDO_APROVACAO";
  const novoContato = pessoa.tipo === "CLIENTE" && pessoa.situacaoAcesso === "ATIVA" && pessoa.cnpjInformado && !pessoa.aprovadoEm;
  if (!aguardando && !novoContato) throw new ErroValidacao("Esta solicitação não está mais na fila.");

  await banco.$transaction([
    banco.pessoa.update({
      where: { id: pessoa.id },
      data: { situacaoAcesso: "RECUSADA", motivoRecusa: motivo, aprovadoPorId: autor.id, aprovadoEm: new Date() },
    }),
    banco.historicoAcesso.create({
      data: {
        evento: "PESSOA_RECUSADA",
        autorId: autor.id,
        pessoaAlvoId: pessoa.id,
        antes: { situacaoAcesso: pessoa.situacaoAcesso },
        depois: { situacaoAcesso: "RECUSADA", motivo },
      },
    }),
  ]);
}
