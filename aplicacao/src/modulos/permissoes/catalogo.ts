/**
 * Catálogo de permissões (D-026). Fonte única das chaves que um perfil pode receber.
 * Chave fora do catálogo é recusada ao salvar um perfil.
 * Especificação: documentacao/modulos/01_cadastros_e_acesso.md, seção 3.4.
 */

export const GRUPOS_PERMISSAO = [
  {
    grupo: "Conta",
    permissoes: [{ chave: "conta.configurar", descricao: "Configurar a conta" }],
  },
  {
    grupo: "Empresas",
    permissoes: [
      { chave: "organizacoes.ver", descricao: "Ver empresas" },
      { chave: "organizacoes.cadastrar", descricao: "Cadastrar e editar empresas" },
      { chave: "organizacoes.excluir", descricao: "Excluir empresas" },
    ],
  },
  {
    grupo: "Departamentos",
    permissoes: [
      { chave: "departamentos.ver", descricao: "Ver departamentos" },
      { chave: "departamentos.cadastrar", descricao: "Cadastrar e editar departamentos" },
      { chave: "departamentos.excluir", descricao: "Excluir departamentos" },
    ],
  },
  {
    grupo: "Pessoas",
    permissoes: [
      { chave: "pessoas.ver", descricao: "Ver pessoas" },
      { chave: "pessoas.cadastrar_cliente", descricao: "Cadastrar e editar clientes" },
      { chave: "pessoas.cadastrar_agente", descricao: "Cadastrar e editar agentes" },
      { chave: "pessoas.excluir", descricao: "Excluir pessoas" },
      { chave: "pessoas.convidar", descricao: "Enviar convite de acesso" },
      { chave: "pessoas.aprovar_cliente", descricao: "Aprovar clientes no primeiro acesso" },
      { chave: "pessoas.aprovar_agente", descricao: "Aprovar agentes no primeiro acesso" },
    ],
  },
  {
    grupo: "Acesso",
    permissoes: [
      { chave: "equipes.gerenciar", descricao: "Gerenciar equipes" },
      { chave: "perfis.gerenciar", descricao: "Gerenciar perfis de acesso" },
      { chave: "regras_associacao.gerenciar", descricao: "Gerenciar regras de associação" },
    ],
  },
  {
    grupo: "Configuração",
    permissoes: [
      {
        chave: "catalogo.gerenciar",
        descricao: "Gerenciar catálogo (serviços, status, urgências, SLA, campos, classificações)",
      },
      { chave: "visoes.gerenciar", descricao: "Configurar as visões da lista de tickets (filtros, colunas e ordem)" },
      { chave: "avisos.gerenciar", descricao: "Cadastrar avisos e links úteis da página inicial" },
    ],
  },
  {
    grupo: "Atendimento",
    permissoes: [
      { chave: "chamados.ver_todos", descricao: "Ver todos os chamados" },
      { chave: "chamados.editar", descricao: "Editar chamados" },
      { chave: "chamados.exportar", descricao: "Exportar chamados (CSV)" },
      { chave: "portal.usar_como_cliente", descricao: "Usar o portal do cliente como solicitante (conferência e testes)" },
      { chave: "comentarios.editar_de_outros", descricao: "Editar comentários de outros agentes" },
      { chave: "macros.gerenciar_compartilhadas", descricao: "Gerenciar macros compartilhadas" },
      { chave: "base_conhecimento.gerenciar", descricao: "Gerenciar base de conhecimento" },
      { chave: "gatilhos.gerenciar", descricao: "Gerenciar gatilhos" },
    ],
  },
  {
    grupo: "Gestão",
    permissoes: [
      { chave: "avaliacoes.ver", descricao: "Ver avaliações" },
      { chave: "relatorios.ver", descricao: "Ver relatórios" },
    ],
  },
] as const;

export type ChavePermissao = (typeof GRUPOS_PERMISSAO)[number]["permissoes"][number]["chave"];

export const TODAS_PERMISSOES: readonly ChavePermissao[] = GRUPOS_PERMISSAO.flatMap((g) =>
  g.permissoes.map((p) => p.chave),
);

const CONJUNTO_PERMISSOES = new Set<string>(TODAS_PERMISSOES);

export function ehChavePermissao(valor: string): valor is ChavePermissao {
  return CONJUNTO_PERMISSOES.has(valor);
}
