import { banco } from "@/lib/banco";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import { contarAgendamentos } from "@/modulos/chamados/agendamento-leitura";
import { contarVisaoDeFabrica } from "@/modulos/chamados/visoes/consulta";
import type { ChavePermissao } from "@/modulos/permissoes/catalogo";
import { DonoDoArmazenamento } from "./DonoDoArmazenamento";
import { LogoBarra } from "./LogoBarra";
import { type GrupoNavegacao, MenuNavegacao } from "./MenuNavegacao";
import { RodapeBarra } from "./RodapeBarra";

export { LogoBarra };

export interface ItemMenu {
  rotulo: string;
  href: string;
  /** Aparece se a pessoa tiver alguma destas permissões; vazio = todos os agentes. */
  permissoes: ChavePermissao[];
}

export interface SubgrupoMenu {
  titulo: string;
  chave: string;
  itens: ItemMenu[];
}

// Cadastros ficam dentro de Configurações; Agentes, Clientes, Equipes e Perfis no subgrupo Pessoas (D-044).
export const CONFIGURACOES: (ItemMenu | SubgrupoMenu)[] = [
  { rotulo: "Empresas", href: "/atendimento/organizacoes", permissoes: ["organizacoes.ver"] },
  {
    titulo: "Pessoas",
    chave: "configuracoes-pessoas",
    itens: [
      { rotulo: "Agentes", href: "/atendimento/pessoas?tipo=AGENTE", permissoes: ["pessoas.ver"] },
      { rotulo: "Clientes", href: "/atendimento/pessoas?tipo=CLIENTE", permissoes: ["pessoas.ver"] },
      { rotulo: "Equipes", href: "/atendimento/configuracoes/equipes", permissoes: ["equipes.gerenciar"] },
      { rotulo: "Perfis de acesso", href: "/atendimento/configuracoes/perfis", permissoes: ["perfis.gerenciar"] },
    ],
  },
  { rotulo: "Aprovações", href: "/atendimento/pessoas/aprovacoes", permissoes: ["pessoas.aprovar_cliente", "pessoas.aprovar_agente"] },
  { rotulo: "Regras de associação", href: "/atendimento/configuracoes/regras-associacao", permissoes: ["regras_associacao.gerenciar"] },
  { rotulo: "Classificações", href: "/atendimento/configuracoes/classificacoes", permissoes: ["catalogo.gerenciar"] },
  { rotulo: "Serviços", href: "/atendimento/configuracoes/servicos", permissoes: ["catalogo.gerenciar"] },
  { rotulo: "Campos adicionais", href: "/atendimento/configuracoes/campos", permissoes: ["catalogo.gerenciar"] },
  { rotulo: "Visões de tickets", href: "/atendimento/configuracoes/visoes", permissoes: ["visoes.gerenciar"] },
  // Esqueletos (D-064): só a opção e uma tela "em breve"; o que fazem será decidido e implementado depois.
  { rotulo: "Macros", href: "/atendimento/configuracoes/macros", permissoes: ["catalogo.gerenciar"] },
  { rotulo: "Gatilhos", href: "/atendimento/configuracoes/gatilhos", permissoes: ["catalogo.gerenciar"] },
  { rotulo: "Automações", href: "/atendimento/configuracoes/automacoes", permissoes: ["catalogo.gerenciar"] },
  // D-109: esqueleto até a API oficial do WhatsApp ser contratada e configurada.
  { rotulo: "WhatsApp", href: "/atendimento/configuracoes/whatsapp", permissoes: ["catalogo.gerenciar"] },
  { rotulo: "Avisos e links úteis", href: "/atendimento/configuracoes/avisos", permissoes: ["avisos.gerenciar"] },
];

/**
 * Menu da área de atendimento (D-037, D-068, D-069): só navegação — Início, Tickets, Agendamentos, Dashboard e
 * Configurações, que leva à tela com todas as opções (as opções ficam dentro dela, não aqui). As visões da lista de tickets e a
 * fila acompanhada ficam na própria lista; a pessoa e o perfil ficam no canto superior direito. Só esconde o que a pessoa
 * não pode usar: cada página confere de novo.
 */
export async function MenuAtendimento() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || pessoa.tipo !== "AGENTE" || pessoa.situacaoAcesso !== "ATIVA") return null;
  const pode = (i: ItemMenu) => i.permissoes.length === 0 || i.permissoes.some((p) => pessoa.permissoes.has(p));
  const verTickets = pessoa.permissoes.has("chamados.ver_todos");
  const temConfiguracao = CONFIGURACOES.flatMap((e) => ("itens" in e ? e.itens : [e])).some(pode);
  // Fila Agendamentos (D-070): a visão de fábrica, com quantos retornos marcados a pessoa tem.
  // Tickets (D-079): o total da visão Todos (todos os tickets da pessoa), o mesmo número da pílula Todos.
  const [visaoAgendamentos, quantosAgendamentos, todos] = verTickets
    ? await Promise.all([
        banco.visaoChamados.findFirst({ where: { chaveFabrica: "agendamentos", ativa: true }, select: { id: true } }),
        contarAgendamentos(pessoa.id),
        contarVisaoDeFabrica(pessoa, "todos"),
      ])
    : [null, 0, null];

  const grupos: GrupoNavegacao[] = [
    {
      titulo: "Atendimento",
      itens: [
        { rotulo: "Início", href: "/atendimento", icone: "inicio", exato: true },
        ...(verTickets ? [{ rotulo: "Tickets", href: "/atendimento/tickets", icone: "caixa" as const, contador: todos?.total }] : []),
        ...(visaoAgendamentos
          ? [{ rotulo: "Agendamentos", href: "/atendimento/agendamentos", icone: "agenda" as const, contador: quantosAgendamentos }]
          : []),
        { rotulo: "Dashboard", href: "/atendimento/dashboard", icone: "grafico" as const },
        // O portal do cliente saiu do menu (D-078): a visão de cliente (D-048) é escolhida em Cargo, no menu da pessoa.
      ],
    },
    {
      titulo: "Sistema",
      itens: temConfiguracao
        ? [
            {
              rotulo: "Configurações",
              href: "/atendimento/configuracoes",
              icone: "ajustes" as const,
              // Empresas e Pessoas moram na tela de Configurações, então o item continua ativo nelas.
              ativoEm: ["/atendimento/organizacoes", "/atendimento/pessoas"],
            },
          ]
        : [],
    },
  ];

  return (
    <>
      <DonoDoArmazenamento pessoaId={pessoa.id} />
      {/* Só a lista rola; o botão de recolher fica sempre à vista. -mx-3 leva a faixa verde do item ativo até a borda. */}
      <div className="barra-rolagem -mx-3 min-h-0 flex-1 overflow-y-auto px-3">
        <MenuNavegacao grupos={grupos} />
      </div>
      <RodapeBarra />
    </>
  );
}
