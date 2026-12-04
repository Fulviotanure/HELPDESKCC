import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CONFIGURACOES, type ItemMenu } from "@/componentes/atendimento/BarraLateral";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Configurações" };

interface Entrada {
  grupo: string;
  descricao: string;
  icone: NomeIcone;
  /** Esqueleto (D-064): a opção existe, mas ainda não faz nada. */
  emBreve?: boolean;
}

/** Ordem e texto dos cartões. A permissão vem do menu (CONFIGURACOES): só aparece o que a pessoa pode usar. */
const CATALOGO: Record<string, Entrada> = {
  Macros: { grupo: "Atendimento", descricao: "Respostas prontas para a caixa de resposta do ticket.", icone: "mensagem", emBreve: true },
  Gatilhos: { grupo: "Atendimento", descricao: "Regras que agem na hora em que algo acontece no ticket.", icone: "raio", emBreve: true },
  Automações: { grupo: "Atendimento", descricao: "Rotinas que rodam por tempo, como lembrar um retorno agendado.", icone: "automacao", emBreve: true },
  "Visões de tickets": { grupo: "Atendimento", descricao: "Filtros, colunas e ordem das listas da aba Tickets.", icone: "caixa" },
  Serviços: { grupo: "Atendimento", descricao: "Catálogo de serviços e a orientação mostrada ao cliente.", icone: "ajustes" },
  "Campos adicionais": { grupo: "Atendimento", descricao: "Campos extras que cada serviço pede no ticket.", icone: "ajustes" },
  Classificações: { grupo: "Atendimento", descricao: "Classificações das empresas.", icone: "ajustes" },
  Empresas: { grupo: "Cadastros e acesso", descricao: "Clientes, domínios e o banco de dados de cada empresa.", icone: "empresa" },
  Agentes: { grupo: "Cadastros e acesso", descricao: "Quem atende: convites, bloqueios e dados.", icone: "pessoa" },
  Clientes: { grupo: "Cadastros e acesso", descricao: "Pessoas das empresas clientes e o acesso ao portal.", icone: "pessoa" },
  Equipes: { grupo: "Cadastros e acesso", descricao: "Filas de atendimento e quem faz parte de cada uma.", icone: "equipe" },
  "Perfis de acesso": { grupo: "Cadastros e acesso", descricao: "Matriz de permissões de cada perfil.", icone: "escudo" },
  Aprovações: { grupo: "Cadastros e acesso", descricao: "Acessos novos aguardando liberação.", icone: "aprovar" },
  "Regras de associação": { grupo: "Cadastros e acesso", descricao: "Como pessoas novas são ligadas às empresas.", icone: "link" },
  WhatsApp: { grupo: "Comunicação", descricao: "API oficial do WhatsApp para responder e receber respostas no ticket.", icone: "mensagem", emBreve: true },
  "Avisos e links úteis": { grupo: "Comunicação", descricao: "Recados com validade e atalhos da página inicial.", icone: "megafone" },
};
const GRUPOS = ["Atendimento", "Cadastros e acesso", "Comunicação"];

/**
 * Tela de Configurações (D-064): todas as opções num lugar só, agrupadas. Cada cartão abre a tela da opção; Macros,
 * Gatilhos e Automações ainda são esqueletos. O menu da pessoa decide o que aparece (a página de cada opção confere
 * a permissão de novo).
 */
async function Conteudo() {
  const pessoa = await exigirArea("atendimento");
  const pode = (i: ItemMenu) => i.permissoes.length === 0 || i.permissoes.some((p) => pessoa.permissoes.has(p));
  const itens = CONFIGURACOES.flatMap((e) => ("itens" in e ? e.itens : [e])).filter(pode);

  return (
    <>
      <Cabecalho titulo="Configurações" />
      {itens.length === 0 && <p className="text-sm text-texto-secundario">Você não tem permissão para nenhuma configuração.</p>}
      {GRUPOS.map((grupo) => {
        const cartoes = Object.entries(CATALOGO)
          .filter(([, e]) => e.grupo === grupo)
          .flatMap(([rotulo, e]) => {
            const item = itens.find((i) => i.rotulo === rotulo);
            return item ? [{ rotulo, href: item.href, ...e }] : [];
          });
        if (!cartoes.length) return null;
        return (
          <section key={grupo} className="mb-8" aria-labelledby={`grupo-${grupo}`}>
            <h2 id={`grupo-${grupo}`} className="mb-3 text-xs font-bold uppercase tracking-wider text-texto-secundario">
              {grupo}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {cartoes.map((c) => (
                <li key={c.rotulo}>
                  <Link
                    href={c.href}
                    className="flex h-full items-start gap-3 rounded-cartao border border-borda bg-superficie p-4 shadow-sm hover:border-primaria hover:bg-hover-linha"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-selecao text-link">
                      <Icone nome={c.icone} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {c.rotulo}
                        {c.emBreve && <span className="rounded-full bg-st-novo-bg px-2 py-0.5 text-xs font-semibold text-st-novo-fg">Em breve</span>}
                      </span>
                      <span className="block text-sm text-texto-secundario">{c.descricao}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

export default function PaginaConfiguracoes() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
