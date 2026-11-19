/**
 * Configuração de fábrica: perfis, equipes e classificações iniciais (especificação, seções 3.1, 3.3 e 3.4).
 * Usada pela inicialização (também em produção) e pela semente. Só cria o que não existe.
 */
import { type ChavePermissao, TODAS_PERMISSOES } from "./catalogo";

export const PERFIL_ADMINISTRADORES = "Administradores";
export const PERFIL_CLIENTES = "Clientes";
export const PERFIL_CLIENTES_GESTORES = "Clientes Gestores";

const N1: ChavePermissao[] = [
  "organizacoes.ver",
  "departamentos.ver",
  "departamentos.cadastrar",
  "pessoas.ver",
  "pessoas.cadastrar_cliente",
  "pessoas.convidar",
  "chamados.ver_todos",
  "chamados.editar",
];

const N2: ChavePermissao[] = [
  "organizacoes.ver",
  "organizacoes.cadastrar",
  "organizacoes.excluir",
  "departamentos.ver",
  "departamentos.cadastrar",
  "departamentos.excluir",
  "pessoas.ver",
  "pessoas.cadastrar_cliente",
  "pessoas.cadastrar_agente",
  "pessoas.excluir",
  "pessoas.convidar",
  "pessoas.aprovar_cliente",
  "regras_associacao.gerenciar",
  "macros.gerenciar_compartilhadas",
  "base_conhecimento.gerenciar",
  "gatilhos.gerenciar",
  "chamados.ver_todos",
  "chamados.editar",
];

const SUPERVISOR: ChavePermissao[] = [
  ...N2,
  "comentarios.editar_de_outros",
  "avaliacoes.ver",
  "relatorios.ver",
  "chamados.exportar",
];

export interface PerfilDeFabrica {
  nome: string;
  tipo: "AGENTE" | "CLIENTE";
  descricao: string;
  sistema: boolean;
  padrao: boolean;
  escopoChamadosCliente: "PROPRIOS" | "ORGANIZACAO" | null;
  permissoes: readonly ChavePermissao[];
  /** Filas (equipes) visíveis de fábrica (D-038): nomes de equipe ou "todas". Administradores veem todas sempre. */
  filas?: readonly string[] | "todas";
}

export const PERFIS_DE_FABRICA: readonly PerfilDeFabrica[] = [
  {
    nome: PERFIL_ADMINISTRADORES,
    tipo: "AGENTE",
    descricao: "Acesso total. Perfil de sistema: não pode ser editado nem excluído.",
    sistema: true,
    padrao: false,
    escopoChamadosCliente: null,
    permissoes: TODAS_PERMISSOES,
  },
  {
    nome: "Supervisor",
    tipo: "AGENTE",
    descricao: "Suporte N2 com gestão de avaliações e relatórios.",
    sistema: false,
    padrao: false,
    escopoChamadosCliente: null,
    permissoes: SUPERVISOR,
    filas: "todas",
  },
  {
    nome: "Suporte – N2",
    tipo: "AGENTE",
    descricao: "Cadastros completos e aprovação de clientes.",
    sistema: false,
    padrao: false,
    escopoChamadosCliente: null,
    permissoes: N2,
    filas: "todas",
  },
  {
    nome: "CS",
    tipo: "AGENTE",
    descricao: "Customer Success.",
    sistema: false,
    padrao: false,
    escopoChamadosCliente: null,
    permissoes: N2,
    filas: ["CS"],
  },
  {
    nome: "Financeiro-ADM",
    tipo: "AGENTE",
    descricao: "Administrativo e financeiro.",
    sistema: false,
    padrao: false,
    escopoChamadosCliente: null,
    permissoes: N2,
    filas: ["Adm/Financeiro"],
  },
  {
    nome: "Suporte – N1",
    tipo: "AGENTE",
    descricao: "Primeiro nível. Cadastra só clientes e não exclui nada.",
    sistema: false,
    padrao: true,
    escopoChamadosCliente: null,
    permissoes: N1,
    filas: ["Suporte – N1"],
  },
  {
    nome: PERFIL_CLIENTES,
    tipo: "CLIENTE",
    descricao: "Cliente comum: vê só os próprios chamados.",
    sistema: false,
    padrao: true,
    escopoChamadosCliente: "PROPRIOS",
    permissoes: [],
  },
  {
    nome: PERFIL_CLIENTES_GESTORES,
    tipo: "CLIENTE",
    descricao: "Vê os chamados das organizações em que é gestor.",
    sistema: false,
    padrao: false,
    escopoChamadosCliente: "ORGANIZACAO",
    permissoes: [],
  },
];

/** Fila de entrada: todo chamado novo cai aqui (documentação central 3.3; D-038). */
export const FILA_DE_ENTRADA = "Suporte – N1";

export const EQUIPES_DE_FABRICA = [
  "Suporte – N1",
  "Suporte – N2",
  "CS",
  "Adm/Financeiro",
  "Treinadores",
  "Supervisão",
  "Gerência",
  "Administradores",
] as const;

export const CLASSIFICACOES_DE_FABRICA = [
  "ATENÇÃO",
  "CONSOLIDADO",
  "INSATISFEITO",
  "MATERNIDADE",
  "PRIME",
  "TESTANDO",
] as const;
