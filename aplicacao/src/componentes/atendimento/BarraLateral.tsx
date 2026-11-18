import Image from "next/image";
import Link from "next/link";
import { BotaoSair } from "@/componentes/BotaoSair";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import type { ChavePermissao } from "@/modulos/permissoes/catalogo";

interface ItemMenu {
  rotulo: string;
  href: string;
  /** Aparece se a pessoa tiver alguma destas permissões; vazio = todos os agentes. */
  permissoes: ChavePermissao[];
}

const MENU: { grupo?: string; itens: ItemMenu[] }[] = [
  {
    itens: [
      { rotulo: "Início", href: "/atendimento", permissoes: [] },
      { rotulo: "Organizações", href: "/atendimento/organizacoes", permissoes: ["organizacoes.ver"] },
      { rotulo: "Pessoas", href: "/atendimento/pessoas", permissoes: ["pessoas.ver"] },
      {
        rotulo: "Aprovações",
        href: "/atendimento/pessoas/aprovacoes",
        permissoes: ["pessoas.aprovar_cliente", "pessoas.aprovar_agente"],
      },
    ],
  },
  {
    grupo: "Configurações",
    itens: [
      { rotulo: "Equipes", href: "/atendimento/configuracoes/equipes", permissoes: ["equipes.gerenciar"] },
      { rotulo: "Perfis de acesso", href: "/atendimento/configuracoes/perfis", permissoes: ["perfis.gerenciar"] },
      {
        rotulo: "Regras de associação",
        href: "/atendimento/configuracoes/regras-associacao",
        permissoes: ["regras_associacao.gerenciar"],
      },
      { rotulo: "Classificações", href: "/atendimento/configuracoes/classificacoes", permissoes: ["catalogo.gerenciar"] },
    ],
  },
];

/** Menu da área de atendimento. Só esconde o que a pessoa não pode usar: cada página confere de novo. */
export async function MenuAtendimento() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || pessoa.tipo !== "AGENTE" || pessoa.situacaoAcesso !== "ATIVA") return null;
  const visivel = (i: ItemMenu) => i.permissoes.length === 0 || i.permissoes.some((p) => pessoa.permissoes.has(p));

  return (
    <>
      <nav className="flex-1 space-y-6" aria-label="Menu principal">
        {MENU.map((g, i) => {
          const itens = g.itens.filter(visivel);
          if (!itens.length) return null;
          return (
            <div key={i}>
              {g.grupo && <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide opacity-70">{g.grupo}</p>}
              <ul className="space-y-1">
                {itens.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="block rounded-campo px-3 py-2 text-sm font-medium hover:bg-primaria-hover">
                      {item.rotulo}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="mt-6 border-t border-primaria-hover pt-4 text-sm">
        <p className="font-semibold">{pessoa.nome}</p>
        <p className="mb-2 text-xs opacity-80">{pessoa.perfilNome}</p>
        <BotaoSair className="text-sm font-semibold text-destaque hover:underline" />
      </div>
    </>
  );
}

export function LogoBarra() {
  return (
    <Link href="/atendimento" className="mb-8 block px-3">
      <Image src="/marca/logo_horizontal_branco_verde.png" alt="Conciliador Contábil" width={1313} height={462} className="h-auto w-40" priority />
    </Link>
  );
}
