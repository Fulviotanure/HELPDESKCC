import Image from "next/image";
import Link from "next/link";
import { acaoEscolherFila } from "@/app/atendimento/acoes";
import { BotaoSair } from "@/componentes/BotaoSair";
import { banco } from "@/lib/banco";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import { situacaoFila, TODAS_AS_FILAS } from "@/modulos/chamados/filas";
import { contarVisoes } from "@/modulos/chamados/visoes/consulta";
import type { ChavePermissao } from "@/modulos/permissoes/catalogo";
import { type EntradaNavegacao, type GrupoNavegacao, MenuNavegacao } from "./MenuNavegacao";

interface ItemMenu {
  rotulo: string;
  href: string;
  /** Aparece se a pessoa tiver alguma destas permissões; vazio = todos os agentes. */
  permissoes: ChavePermissao[];
}

interface SubgrupoMenu {
  titulo: string;
  chave: string;
  itens: ItemMenu[];
}

// Cadastros ficam dentro de Configurações; Agentes, Clientes, Equipes e Perfis no subgrupo Pessoas (D-044).
const CONFIGURACOES: (ItemMenu | SubgrupoMenu)[] = [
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
];

/**
 * Menu da área de atendimento (D-037): Dashboard, grupo Tickets com as visões ativas e grupo Configurações (com os
 * cadastros: empresas, subgrupo Pessoas, aprovações); embaixo, a pessoa e o seletor de fila (D-038). Só esconde o que a pessoa não pode usar: cada página
 * confere de novo.
 */
export async function MenuAtendimento() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || pessoa.tipo !== "AGENTE" || pessoa.situacaoAcesso !== "ATIVA") return null;
  const pode = (i: ItemMenu) => i.permissoes.length === 0 || i.permissoes.some((p) => pessoa.permissoes.has(p));
  const verTickets = pessoa.permissoes.has("chamados.ver_todos");

  const [visoes, fila, contagens] = await Promise.all([
    verTickets
      ? banco.visaoChamados.findMany({ where: { ativa: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true, nome: true } })
      : Promise.resolve([]),
    situacaoFila(pessoa),
    verTickets ? contarVisoes(pessoa) : Promise.resolve(new Map<string, number>()),
  ]);

  const grupos: GrupoNavegacao[] = [
    {
      itens: [
        { rotulo: "Dashboard", href: "/atendimento/dashboard" },
        // Visão de cliente (D-048): o agente usa o portal como solicitante, com a empresa dos agentes.
        ...(pessoa.permissoes.has("portal.usar_como_cliente") ? [{ rotulo: "Portal do cliente", href: "/portal" }] : []),
      ],
    },
    {
      titulo: "Tickets",
      chave: "tickets",
      abertoPorPadrao: true,
      itens: verTickets
        ? [
            ...visoes.map((v) => ({ rotulo: v.nome, href: `/atendimento/tickets?visao=${v.id}`, contador: contagens.get(v.id) })),
            ...(pessoa.permissoes.has("chamados.editar") ? [{ rotulo: "+ Novo ticket", href: "/atendimento/tickets/novo" }] : []),
          ]
        : [],
    },
    {
      titulo: "Configurações",
      chave: "configuracoes",
      // Subgrupo some quando a pessoa não pode usar nenhum item dele.
      itens: CONFIGURACOES.flatMap((e): EntradaNavegacao[] => {
        if (!("itens" in e)) return pode(e) ? [{ rotulo: e.rotulo, href: e.href }] : [];
        const itens = e.itens.filter(pode).map((i) => ({ rotulo: i.rotulo, href: i.href }));
        return itens.length ? [{ titulo: e.titulo, chave: e.chave, itens }] : [];
      }),
    },
  ];

  return (
    <>
      <MenuNavegacao grupos={grupos} />
      <div className="mt-6 border-t border-primaria-hover pt-4 text-sm">
        <p className="font-semibold">{pessoa.nome}</p>
        {fila.visiveis.length > 0 ? (
          <SeletorFila
            atual={fila.todas ? "Todas as filas" : (fila.atual?.nome ?? "")}
            opcoes={[
              ...(fila.podeVerTodas ? [{ valor: TODAS_AS_FILAS, rotulo: "Todas as filas", atual: fila.todas }] : []),
              ...fila.visiveis.map((f) => ({ valor: f.id, rotulo: f.nome, atual: !fila.todas && fila.atual?.id === f.id })),
            ]}
          />
        ) : (
          <p className="mb-2 text-xs opacity-80">{pessoa.perfilNome}</p>
        )}
        <BotaoSair className="text-sm font-semibold text-destaque hover:underline" />
      </div>
    </>
  );
}

/** Fila atual embaixo do nome; ao clicar abre as filas visíveis do perfil. Cada opção é um formulário (sem JS). */
function SeletorFila({ atual, opcoes }: { atual: string; opcoes: { valor: string; rotulo: string; atual: boolean }[] }) {
  return (
    <details className="group mb-3 mt-1">
      <summary
        className="flex cursor-pointer list-none items-center justify-between rounded-campo bg-primaria-hover/60 px-3 py-1.5 text-xs font-semibold hover:bg-primaria-hover"
        title="Trocar a fila acompanhada"
      >
        <span>
          <span className="sr-only">Fila atual: </span>
          {atual}
        </span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <ul className="mt-1 space-y-0.5 rounded-campo bg-primaria-hover/60 p-1" aria-label="Filas que você acompanha">
        {opcoes.map((o) => (
          <li key={o.valor}>
            <form action={acaoEscolherFila.bind(null, o.valor)}>
              <button
                type="submit"
                aria-current={o.atual ? "true" : undefined}
                className="w-full rounded-campo px-2 py-1 text-left text-xs hover:bg-primaria-hover aria-[current=true]:font-semibold aria-[current=true]:text-destaque"
              >
                {o.rotulo}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function LogoBarra() {
  return (
    <Link href="/atendimento/dashboard" className="mb-8 block px-3">
      <Image src="/marca/logo_horizontal_branco_verde.png" alt="Conciliador Contábil" width={1313} height={462} className="h-auto w-40" priority />
    </Link>
  );
}
