// npm run banco:semente — dados FICTÍCIOS para desenvolvimento (especificação, seção 6). Nunca roda em produção.
// Senha dos usuários fictícios: SENHA_DEMONSTRACAO no .env (10 a 128 caracteres).
import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";

interface EmpresaFicticia {
  nomeFantasia: string;
  razaoSocial: string;
  base: string;
  dominio: string;
  cidade: string;
  uf: string;
  departamentos?: string[];
}

const EMPRESAS: EmpresaFicticia[] = [
  { nomeFantasia: "Conciliação Alfa", razaoSocial: "Alfa Conciliação Contábil Ltda", base: "100000010001", dominio: "alfa.exemplo", cidade: "São Paulo", uf: "SP", departamentos: ["Fiscal", "Departamento Pessoal"] },
  { nomeFantasia: "Beta Contadores", razaoSocial: "Beta Serviços Contábeis S.A.", base: "200000020001", dominio: "beta.exemplo", cidade: "Curitiba", uf: "PR" },
  { nomeFantasia: "Gama Assessoria", razaoSocial: "Gama Assessoria Empresarial Ltda", base: "300000030001", dominio: "gama.exemplo", cidade: "Belo Horizonte", uf: "MG" },
  { nomeFantasia: "Delta Escritório", razaoSocial: "Delta Escritório de Contabilidade ME", base: "400000040001", dominio: "delta.exemplo", cidade: "Recife", uf: "PE" },
];

const AGENTES = [
  { nome: "Ana Administradora", email: "admin@conciliadorcontabil.exemplo", perfil: "Administradores", equipe: "Administradores" },
  { nome: "Bruno Supervisor", email: "supervisor@conciliadorcontabil.exemplo", perfil: "Supervisor", equipe: "Supervisão" },
  { nome: "Carla Nível Dois", email: "n2@conciliadorcontabil.exemplo", perfil: "Suporte – N2", equipe: "Suporte – N2" },
  { nome: "Diego Sucesso", email: "cs@conciliadorcontabil.exemplo", perfil: "CS", equipe: "CS" },
  { nome: "Elisa Financeiro", email: "financeiro@conciliadorcontabil.exemplo", perfil: "Financeiro-ADM", equipe: "Adm/Financeiro" },
  { nome: "Fábio Nível Um", email: "n1@conciliadorcontabil.exemplo", perfil: "Suporte – N1", equipe: "Suporte – N1" },
];

// empresas: índice em EMPRESAS; gestor por vínculo.
const CLIENTES = [
  { nome: "Gabriela Gestora", email: "gestora@alfa.exemplo", gestor: true, empresas: [0] },
  { nome: "Henrique Comum", email: "henrique@alfa.exemplo", gestor: false, empresas: [0] },
  { nome: "Isabela Gestora", email: "isabela@beta.exemplo", gestor: true, empresas: [1] },
  { nome: "João Comum", email: "joao@beta.exemplo", gestor: false, empresas: [1] },
  { nome: "Karina Duas Empresas", email: "karina@gama.exemplo", gestor: false, empresas: [2, 3] },
  { nome: "Lucas Gestor", email: "lucas@gama.exemplo", gestor: true, empresas: [2] },
  { nome: "Marina Comum", email: "marina@delta.exemplo", gestor: false, empresas: [3] },
  { nome: "Nuno Gestor", email: "nuno@delta.exemplo", gestor: true, empresas: [3] },
];

async function principal() {
  if (process.env.NODE_ENV === "production") throw new Error("A semente não roda em produção.");
  const senha = process.env.SENHA_DEMONSTRACAO;
  if (!senha || senha.length < 10 || senha.length > 128) {
    throw new Error("Defina SENHA_DEMONSTRACAO no .env (10 a 128 caracteres).");
  }

  await inicializarFabrica(banco, process.env.ADMINISTRADOR_INICIAL_EMAIL);
  const hash = await hashPassword(senha);
  const perfis = new Map((await banco.perfilAcesso.findMany()).map((p) => [p.nome, p]));
  const equipes = new Map((await banco.equipe.findMany()).map((e) => [e.nome, e]));
  const prime = await banco.classificacao.findUnique({ where: { nome: "PRIME" } });

  const empresaIds: string[] = [];
  for (const e of EMPRESAS) {
    const cnpjCpf = completarCnpj(e.base);
    const empresa =
      (await banco.organizacao.findUnique({ where: { cnpjCpf } })) ??
      (await banco.organizacao.create({
        data: {
          tipo: "EMPRESA",
          nomeFantasia: e.nomeFantasia,
          razaoSocial: e.razaoSocial,
          cnpjCpf,
          cidade: e.cidade,
          uf: e.uf,
          classificacaoId: e === EMPRESAS[0] ? prime?.id : undefined,
          dominios: { create: { dominio: e.dominio } },
          departamentos: {
            create: (e.departamentos ?? []).map((nome) => ({ tipo: "DEPARTAMENTO" as const, nomeFantasia: nome })),
          },
        },
      }));
    empresaIds.push(empresa.id);
  }

  async function criarPessoa(dados: { nome: string; email: string; tipo: "AGENTE" | "CLIENTE"; perfil: string }) {
    const existente = await banco.pessoa.findUnique({ where: { email: dados.email } });
    if (existente) return null;
    const pessoa = await banco.pessoa.create({
      data: {
        nome: dados.nome,
        email: dados.email,
        emailVerificado: true,
        tipo: dados.tipo,
        perfilAcessoId: perfis.get(dados.perfil)!.id,
        situacaoAcesso: "ATIVA",
      },
    });
    await banco.contaAcesso.create({
      data: { pessoaId: pessoa.id, provedor: "credential", idContaProvedor: pessoa.id, senha: hash },
    });
    return pessoa;
  }

  for (const a of AGENTES) {
    const pessoa = await criarPessoa({ ...a, tipo: "AGENTE" });
    if (pessoa) await banco.membroEquipe.create({ data: { pessoaId: pessoa.id, equipeId: equipes.get(a.equipe)!.id } });
  }

  for (const c of CLIENTES) {
    const perfil = c.gestor ? "Clientes Gestores" : "Clientes";
    const pessoa = await criarPessoa({ ...c, tipo: "CLIENTE", perfil });
    if (!pessoa) continue;
    await banco.vinculoOrganizacao.createMany({
      data: c.empresas.map((i) => ({ pessoaId: pessoa.id, organizacaoId: empresaIds[i], gestor: c.gestor })),
    });
  }

  const servicosCriados = await semearCatalogo(equipes);
  const chamadosCriados = await semearChamados(equipes);

  console.log(
    `Semente aplicada: ${EMPRESAS.length} empresas, ${AGENTES.length} agentes, ${CLIENTES.length} clientes` +
      (servicosCriados ? `, ${servicosCriados} serviços no catálogo` : "") +
      (chamadosCriados ? `, ${chamadosCriados} chamados fictícios.` : "."),
  );
}

// ─── Chamados fictícios (passo 2 da Etapa 2), gerados pelas próprias regras do servidor ───

const ASSUNTOS = [
  "Saldo do extrato não confere com o sistema",
  "Arquivo OFX não é lido na importação",
  "Dúvida sobre regra de rateio entre filiais",
  "Plano de contas importado com códigos trocados",
  "Treinamento para novo colaborador do escritório",
  "Lançamentos duplicados após conciliação automática",
  "Dúvida sobre retenção de ISS na nota de serviço",
  "Extrato do mês anterior aparece em branco",
  "Erro ao vincular conta bancária à empresa",
  "Mapeamento de contas para o layout do sistema contábil",
];

async function autorDemo(email: string) {
  const p = await banco.pessoa.findUniqueOrThrow({
    where: { email },
    include: { perfilAcesso: { include: { permissoes: true } } },
  });
  return { id: p.id, situacaoAcesso: p.situacaoAcesso, tipo: p.tipo, permissoes: new Set(p.perfilAcesso?.permissoes.map((x) => x.chave) ?? []) };
}

/**
 * Cerca de 40 chamados em todos os status, para cada visão de fábrica mostrar algo. Só se não houver chamados.
 * FECHADO não tem caminho pelo agente (vem da aprovação do cliente ou da pesquisa): a semente simula direto.
 */
async function semearChamados(equipes: Map<string, { id: string }>): Promise<number> {
  if ((await banco.chamado.count()) > 0) return 0;
  const s = await import("@/modulos/chamados/servico");
  const n1 = await autorDemo("n1@conciliadorcontabil.exemplo");
  const n2 = await autorDemo("n2@conciliadorcontabil.exemplo");
  const cs = await autorDemo("cs@conciliadorcontabil.exemplo");
  const fin = await autorDemo("financeiro@conciliadorcontabil.exemplo");
  const clientes = await banco.pessoa.findMany({ where: { email: { in: CLIENTES.map((c) => c.email) } }, orderBy: { email: "asc" } });
  const folhas = await banco.servico.findMany({ where: { paiId: { not: null }, ativo: true }, include: { pai: true }, orderBy: { nome: "asc" } });
  const campoBanco = await banco.campoAdicional.findUnique({ where: { nome: "Banco" } });
  const urgencias = ["NORMAL", "NORMAL", "URGENTE", "NORMAL", "NORMAL"] as const;
  const fila = (nome: string) => equipes.get(nome)!.id;

  let total = 0;
  for (let i = 0; i < 40; i++) {
    const solicitante = clientes[i % clientes.length];
    const servico = folhas[i % folhas.length];
    const r = await s.abrirChamado(n1, {
      solicitanteId: solicitante.id,
      organizacaoId: (await banco.vinculoOrganizacao.findFirstOrThrow({ where: { pessoaId: solicitante.id } })).organizacaoId,
      servicoId: servico.id,
      urgencia: urgencias[i % urgencias.length],
      assunto: ASSUNTOS[i % ASSUNTOS.length],
      descricao: `Chamado fictício de demonstração nº ${i + 1}.\nDescrição do problema relatado pelo cliente.`,
      origem: i % 3 === 0 ? "EMAIL" : i % 3 === 1 ? "TELEFONE" : "WHATSAPP",
      tags: i % 4 === 0 ? ["demonstracao"] : [],
      campos: servico.pai?.nome === "Conciliação bancária" && campoBanco ? { [campoBanco.id]: "Banco Alfa" } : {},
    });
    if (!("id" in r)) throw new Error(`Semente de chamados: ${JSON.stringify(r.erros)}`);
    const id = r.id;
    total++;

    if (i < 8) continue; // Novos do N1
    if (i < 14) {
      await s.assumir(n1, id);
      await s.responder(n1, id, "Olá! Já estou verificando.");
      continue;
    }
    if (i < 18) {
      await s.encaminhar(n1, id, { equipeId: fila("Suporte – N2") }); // Novos do N2
      continue;
    }
    if (i < 22) {
      await s.responder(n1, id, "Vou encaminhar para o time especializado.");
      await s.encaminhar(n1, id, { equipeId: fila("Suporte – N2"), responsavelId: n2.id }); // aguardando a Carla
      continue;
    }
    if (i < 26) {
      await s.encaminhar(n1, id, { equipeId: fila("Suporte – N2"), responsavelId: n2.id });
      await s.responder(n2, id, "Pode nos enviar o extrato do período?", "AGUARDAR_CLIENTE");
      continue;
    }
    if (i < 29) {
      await s.assumir(n1, id);
      await s.responder(n1, id, "Precisamos de mais detalhes.", "AGUARDAR_CLIENTE");
      await s.registrarMensagemDoCliente(solicitante.id, id, "Segue o detalhe pedido."); // cliente respondeu
      continue;
    }
    if (i < 37) {
      const resp = i % 2 ? n2 : n1;
      if (resp === n2) await s.encaminhar(n1, id, { equipeId: fila("Suporte – N2"), responsavelId: n2.id });
      else await s.assumir(n1, id);
      await s.registrarNotaInterna(resp, id, "Nota interna: conferido com o financeiro do cliente.");
      await s.responder(resp, id, "Ajuste feito. Pode conferir?", "RESOLVER");
      if (i >= 33) {
        // Simula a aprovação do cliente / pesquisa (Etapas 3 e 5).
        await banco.$transaction([
          banco.interacao.create({ data: { chamadoId: id, tipo: "EVENTO", autorId: solicitante.id, evento: "STATUS_ALTERADO", antes: { status: "RESOLVIDO" }, depois: { status: "FECHADO" } } }),
          banco.chamado.update({ where: { id }, data: { status: "FECHADO", fechadoEm: new Date(), versao: { increment: 1 } } }),
        ]);
      }
      continue;
    }
    if (i === 37) {
      await s.alterarStatus(n1, id, "CANCELADO", { motivo: "Aberto em duplicidade pelo cliente." });
      continue;
    }
    // CS e Financeiro
    const [equipe, autor] = i === 38 ? ["CS", cs] : ["Adm/Financeiro", fin];
    await s.encaminhar(n1, id, { equipeId: fila(equipe), responsavelId: autor.id });
  }
  return total;
}

// Catálogo de exemplo (documentação central, seção 5.3) e campos adicionais. Só se o catálogo estiver vazio.
const CATALOGO: { nome: string; equipe: string; filhos: { nome: string; orientacao?: string }[] }[] = [
  {
    nome: "Conciliação bancária",
    equipe: "Suporte – N2",
    filhos: [
      { nome: "Divergência de saldo", orientacao: "Informe o banco, a conta e a data em que o saldo diverge." },
      { nome: "Falha de leitura OFX/extrato", orientacao: "Anexe o arquivo .OFX original, sem edição." },
    ],
  },
  {
    nome: "Mapeamento contábil",
    equipe: "Suporte – N2",
    filhos: [{ nome: "Plano de contas" }, { nome: "Regras de rateio" }],
  },
  {
    nome: "Operacional",
    equipe: "Suporte – N1",
    filhos: [{ nome: "Treinamento" }, { nome: "Dúvidas de regra fiscal" }],
  },
];

async function semearCatalogo(equipes: Map<string, { id: string }>): Promise<number> {
  if ((await banco.servico.count()) > 0) return 0;
  let criados = 0;
  for (const [i, raiz] of CATALOGO.entries()) {
    const pai = await banco.servico.create({
      data: { nome: raiz.nome, equipeId: equipes.get(raiz.equipe)?.id, ordem: i + 1 },
    });
    criados++;
    for (const [j, filho] of raiz.filhos.entries()) {
      await banco.servico.create({
        data: { nome: filho.nome, orientacao: filho.orientacao, paiId: pai.id, equipeId: pai.equipeId, ordem: j + 1 },
      });
      criados++;
    }
  }
  const conciliacao = await banco.servico.findFirstOrThrow({ where: { nome: "Conciliação bancária", paiId: null } });
  const campos = [
    { nome: "Banco", tipo: "LISTA" as const, opcoes: ["Banco Alfa", "Banco Beta", "Banco Gama", "Outro"], visivelCliente: true, obrigatorio: true },
    { nome: "Data do extrato", tipo: "DATA" as const, opcoes: [], visivelCliente: true, obrigatorio: false },
    { nome: "Banco de dados (DB)", tipo: "TEXTO" as const, opcoes: [], visivelCliente: false, obrigatorio: false },
  ];
  for (const [ordem, c] of campos.entries()) {
    await banco.campoAdicional.create({
      data: {
        nome: c.nome,
        tipo: c.tipo,
        opcoes: c.opcoes,
        visivelCliente: c.visivelCliente,
        servicos: { create: { servicoId: conciliacao.id, obrigatorio: c.obrigatorio, ordem } },
      },
    });
  }
  return criados;
}

principal()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
