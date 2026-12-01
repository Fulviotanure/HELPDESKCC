import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { AvatarPessoa } from "@/componentes/atendimento/AvatarPessoa";
import { BotaoSair } from "@/componentes/BotaoSair";
import { Icone } from "@/componentes/Icones";
import { banco } from "@/lib/banco";
import { formatarDataHora } from "@/lib/datas";
import { enderecoDaFoto } from "@/modulos/acesso/foto";
import { exigirArea } from "@/modulos/acesso/sessao";
import { acaoAtualizarFoto, acaoRemoverFoto } from "./acoes";
import { EscolherTema } from "./EscolherTema";
import { FormFoto } from "./FormFoto";

export const metadata: Metadata = { title: "Perfil" };

function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-5 shadow-cartao">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">{titulo}</h2>
      {children}
    </section>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-1.5">
      <dt className="text-texto-secundario">{rotulo}</dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}

/**
 * Perfil da pessoa (D-069): aba aberta pelo círculo do canto superior direito. Foto (trocar e remover), os dados do
 * cadastro (só leitura: nome, e-mail, perfil de acesso e equipes mudam com quem administra), a aparência (tema) e o Sair.
 */
async function Conteudo() {
  const pessoa = await exigirArea("atendimento");
  const [foto, cadastro] = await Promise.all([
    enderecoDaFoto(pessoa.id),
    banco.pessoa.findUnique({
      where: { id: pessoa.id },
      select: {
        cargo: true,
        criadoEm: true,
        telefones: { select: { numero: true, tipo: true } },
        equipes: { select: { equipe: { select: { nome: true } } } },
      },
    }),
  ]);
  const equipes = (cadastro?.equipes ?? []).map((e) => e.equipe.nome).sort();
  const podeVerCadastro = pessoa.permissoes.has("pessoas.ver");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <header className="flex flex-wrap items-center gap-4">
        <AvatarPessoa nome={pessoa.nome} foto={foto} className="size-20 text-2xl" />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight tracking-[-0.01em]">{pessoa.nome}</h1>
          <p className="text-texto-secundario">
            {pessoa.perfilNome ?? "Agente"}
            {pessoa.email ? ` · ${pessoa.email}` : ""}
          </p>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Cartao titulo="Foto do perfil">
          <FormFoto acaoEnviar={acaoAtualizarFoto} acaoRemover={acaoRemoverFoto} temFoto={Boolean(foto)} />
        </Cartao>

        <Cartao titulo="Aparência">
          <EscolherTema />
          <p className="mt-3 text-xs text-texto-secundario">A escolha vale neste navegador. O botão de lua e sol na faixa de abas troca na hora.</p>
        </Cartao>

        <Cartao titulo="Meus dados">
          <dl>
            <Linha rotulo="Nome">{pessoa.nome}</Linha>
            <Linha rotulo="E-mail">{pessoa.email ?? "—"}</Linha>
            {cadastro?.cargo && <Linha rotulo="Cargo">{cadastro.cargo}</Linha>}
            {cadastro?.telefones.length ? <Linha rotulo="Telefone">{cadastro.telefones.map((t) => t.numero).join(" · ")}</Linha> : null}
            {cadastro && <Linha rotulo="Cadastro">{formatarDataHora(cadastro.criadoEm)}</Linha>}
          </dl>
          <p className="mt-3 text-xs text-texto-secundario">
            Para mudar nome, e-mail, telefone ou cargo, peça a quem administra as pessoas
            {podeVerCadastro && (
              <>
                {" "}
                (você pode ver o cadastro em{" "}
                <Link href={`/atendimento/pessoas/${pessoa.id}`} className="font-semibold text-link hover:underline">
                  Pessoas
                </Link>
                )
              </>
            )}
            .
          </p>
        </Cartao>

        <Cartao titulo="Acesso">
          <dl>
            <Linha rotulo="Perfil de acesso">{pessoa.perfilNome ?? "—"}</Linha>
            <Linha rotulo="Equipes">{equipes.length ? equipes.join(", ") : "Nenhuma"}</Linha>
          </dl>
          <p className="mt-3 text-xs text-texto-secundario">O que você pode fazer no sistema vem do perfil de acesso.</p>
        </Cartao>
      </div>

      <Cartao titulo="Sessão">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-texto-secundario">Encerra o seu acesso neste navegador e apaga os rascunhos guardados nele.</p>
          <BotaoSair className="inline-flex min-h-10 items-center gap-2 rounded-campo border border-borda-forte bg-superficie px-4 font-semibold text-texto hover:bg-hover-linha">
            <Icone nome="sair" className="h-4 w-4" />
            Sair
          </BotaoSair>
        </div>
      </Cartao>
    </div>
  );
}

export default function PaginaPerfil() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
