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

  console.log(
    `Semente aplicada: ${EMPRESAS.length} empresas, ${AGENTES.length} agentes, ${CLIENTES.length} clientes` +
      (servicosCriados ? `, ${servicosCriados} serviços no catálogo.` : "."),
  );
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
