import Link from "next/link";
import { SeletorFilaLista } from "@/app/atendimento/tickets/SeletorFilaLista";
import { BotaoSair } from "@/componentes/BotaoSair";
import { Icone } from "@/componentes/Icones";
import { enderecoDaFoto } from "@/modulos/acesso/foto";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import { situacaoFila, TODAS_AS_FILAS } from "@/modulos/chamados/filas";
import { AvatarPessoa } from "./AvatarPessoa";
import { MenuSuspensoPessoa } from "./MenuSuspensoPessoa";

/**
 * A pessoa no canto superior direito da faixa de abas (D-069, D-076): a foto (ou as iniciais) e o primeiro nome. Clicar abre
 * um menu com o que ficava no rodapé da barra lateral antes da D-069 — nome, perfil de acesso, cargo (fila atual) e Sair — mais o
 * link para a aba Perfil. A fila continua também no cabeçalho da lista de tickets; o servidor confere a escolha.
 */
export async function MenuPessoa() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || pessoa.tipo !== "AGENTE" || pessoa.situacaoAcesso !== "ATIVA") return null;
  const [foto, fila] = await Promise.all([enderecoDaFoto(pessoa.id), situacaoFila(pessoa)]);
  const primeiroNome = pessoa.nome.trim().split(/\s+/)[0];
  const opcoesFila = [
    ...(fila.podeVerTodas ? [{ valor: TODAS_AS_FILAS, rotulo: "Todas as filas" }] : []),
    ...fila.visiveis.map((f) => ({ valor: f.id, rotulo: f.nome })),
  ];
  const item = "flex min-h-10 w-full items-center gap-3 px-4 text-left text-texto hover:bg-hover-linha";

  return (
    <MenuSuspensoPessoa
      rotulo={`Menu da pessoa: ${pessoa.nome}`}
      gatilho={
        <>
          <AvatarPessoa nome={pessoa.nome} foto={foto} className="size-8 text-xs" />
          <span className="hidden max-w-32 truncate text-sm font-medium text-texto md:inline">{primeiroNome}</span>
        </>
      }
    >
      <div className="flex items-center gap-3 border-b border-borda px-4 py-3">
        <AvatarPessoa nome={pessoa.nome} foto={foto} className="size-10 shrink-0 text-sm" />
        <div className="min-w-0">
          <p className="truncate font-bold" title={pessoa.nome}>
            {pessoa.nome}
          </p>
          <p className="truncate text-[13px] text-texto-secundario">{pessoa.perfilNome ?? "Agente"}</p>
          {pessoa.email && (
            <p className="truncate text-[13px] text-texto-secundario" title={pessoa.email}>
              {pessoa.email}
            </p>
          )}
        </div>
      </div>

      {opcoesFila.length > 0 && (
        <div className="border-b border-borda px-4 py-3">
          <SeletorFilaLista
            id="fila-atual-menu"
            rotuloVisivel
            rotulo="Cargo"
            opcoes={opcoesFila}
            atual={fila.todas ? TODAS_AS_FILAS : (fila.atual?.id ?? "")}
            className="h-10 w-full rounded-campo border border-borda-forte bg-superficie px-3 text-texto disabled:opacity-60"
          />
        </div>
      )}

      <div className="border-b border-borda py-1">
        <Link href="/atendimento/perfil" className={item}>
          <Icone nome="pessoa" className="h-4 w-4 text-texto-secundario" />
          Meu perfil
        </Link>
      </div>

      <div className="py-1">
        <BotaoSair className={item}>
          <Icone nome="sair" className="h-4 w-4 text-texto-secundario" />
          Sair
        </BotaoSair>
      </div>
    </MenuSuspensoPessoa>
  );
}
