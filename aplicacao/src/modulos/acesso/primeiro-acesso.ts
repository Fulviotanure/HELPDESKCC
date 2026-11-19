import "server-only";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { cnpjValido, normalizarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { classificarContaGoogle, lerDeclaracoesIdToken } from "./google";

/**
 * Primeiro acesso de quem entrou pelo Google (D-027; especificação 4.0; critérios 13, 15 e 16).
 */

/** Agente ou cliente, pelo id_token do Google guardado em conta_acesso. */
export async function classificarPrimeiroAcesso(pessoaId: string): Promise<"AGENTE" | "CLIENTE"> {
  const conta = await banco.contaAcesso.findFirst({
    where: { pessoaId, provedor: "google" },
    orderBy: { atualizadoEm: "desc" },
    select: { tokenIdentidade: true },
  });
  return classificarContaGoogle(lerDeclaracoesIdToken(conta?.tokenIdentidade));
}

async function pessoaEmPrimeiroAcesso(pessoaId: string) {
  const pessoa = await banco.pessoa.findUnique({ where: { id: pessoaId } });
  if (!pessoa || pessoa.excluidoEm || pessoa.situacaoAcesso !== "PRIMEIRO_ACESSO") {
    throw new ErroValidacao("Este primeiro acesso já foi concluído.");
  }
  return pessoa;
}

/** Cargos que o agente pode pedir: perfis de agente, exceto os de sistema (Administradores). */
export async function cargosDisponiveis() {
  return banco.perfilAcesso.findMany({
    where: { tipo: "AGENTE", sistema: false },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, descricao: true },
  });
}

export async function concluirPrimeiroAcessoAgente(pessoaId: string, perfilSolicitadoId: string): Promise<void> {
  const pessoa = await pessoaEmPrimeiroAcesso(pessoaId);
  if ((await classificarPrimeiroAcesso(pessoaId)) !== "AGENTE") {
    throw new ErroValidacao("Só contas Google do Conciliador Contábil escolhem cargo.");
  }
  const perfil = await banco.perfilAcesso.findUnique({ where: { id: perfilSolicitadoId } });
  if (!perfil || perfil.tipo !== "AGENTE" || perfil.sistema) throw new ErroValidacao("Escolha um cargo da lista.");

  await banco.$transaction([
    banco.pessoa.update({
      where: { id: pessoa.id },
      data: { tipo: "AGENTE", perfilSolicitadoId: perfil.id, situacaoAcesso: "AGUARDANDO_APROVACAO" },
    }),
    banco.historicoAcesso.create({
      data: {
        evento: "PRIMEIRO_ACESSO_CONCLUIDO",
        autorId: pessoa.id,
        pessoaAlvoId: pessoa.id,
        depois: { tipo: "AGENTE", perfilSolicitado: perfil.nome, situacaoAcesso: "AGUARDANDO_APROVACAO" },
      },
    }),
  ]);
}

export type ResultadoPrimeiroAcessoCliente = "VINCULADO" | "AGUARDANDO";

export async function concluirPrimeiroAcessoCliente(
  pessoaId: string,
  dados: { empresa: string; cnpj: string },
): Promise<ResultadoPrimeiroAcessoCliente> {
  const pessoa = await pessoaEmPrimeiroAcesso(pessoaId);
  if ((await classificarPrimeiroAcesso(pessoaId)) !== "CLIENTE") {
    throw new ErroValidacao("Contas do Conciliador Contábil entram como agente.");
  }
  const empresaInformada = dados.empresa.trim();
  if (empresaInformada.length < 2 || empresaInformada.length > 200) throw new ErroValidacao("Informe o nome da empresa.");
  const cnpj = normalizarDocumento(dados.cnpj);
  if (cnpj.length !== 14 || !cnpjValido(cnpj)) throw new ErroValidacao("CNPJ inválido. Confira os números.");

  const empresa = await banco.organizacao.findFirst({
    where: { tipo: "EMPRESA", cnpjCpf: cnpj, excluidoEm: null },
    select: { id: true, nomeFantasia: true, empresaDosAgentes: true },
  });
  // A empresa dos agentes (o próprio Conciliador) não recebe clientes pelo primeiro acesso (auditoria da Etapa 2, M4).
  if (empresa?.empresaDosAgentes) {
    throw new ErroValidacao("Este CNPJ é do próprio Conciliador Contábil. Se você é da equipe, entre com o e-mail @conciliadorcontabil.com.br.");
  }

  if (!empresa) {
    // CNPJ novo: aguarda um agente cadastrar a empresa.
    await banco.$transaction([
      banco.pessoa.update({
        where: { id: pessoa.id },
        data: { tipo: "CLIENTE", situacaoAcesso: "AGUARDANDO_APROVACAO", empresaInformada, cnpjInformado: cnpj },
      }),
      banco.historicoAcesso.create({
        data: {
          evento: "PRIMEIRO_ACESSO_CONCLUIDO",
          autorId: pessoa.id,
          pessoaAlvoId: pessoa.id,
          depois: { tipo: "CLIENTE", empresaInformada, cnpjInformado: cnpj, situacaoAcesso: "AGUARDANDO_APROVACAO" },
        },
      }),
    ]);
    return "AGUARDANDO";
  }

  // CNPJ existente: cliente comum (nunca gestor), ativo; aparece na fila para conferência.
  const perfilCliente = await banco.perfilAcesso.findFirst({
    where: { tipo: "CLIENTE", escopoChamadosCliente: "PROPRIOS" },
    orderBy: [{ padrao: "desc" }, { criadoEm: "asc" }],
  });
  if (!perfilCliente) throw new Error("Perfil de cliente comum não encontrado (rode npm run banco:inicializar).");

  await banco.$transaction([
    banco.pessoa.update({
      where: { id: pessoa.id },
      data: {
        tipo: "CLIENTE",
        perfilAcessoId: perfilCliente.id,
        situacaoAcesso: "ATIVA",
        empresaInformada,
        cnpjInformado: cnpj,
        vinculos: { create: { organizacaoId: empresa.id, gestor: false } },
      },
    }),
    banco.historicoAcesso.create({
      data: {
        evento: "PRIMEIRO_ACESSO_CONCLUIDO",
        autorId: pessoa.id,
        pessoaAlvoId: pessoa.id,
        perfilAlvoId: perfilCliente.id,
        depois: { tipo: "CLIENTE", organizacao: empresa.nomeFantasia, perfil: perfilCliente.nome, situacaoAcesso: "ATIVA" },
      },
    }),
  ]);
  return "VINCULADO";
}
