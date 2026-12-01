import Link from "next/link";
import { enderecoDaFoto } from "@/modulos/acesso/foto";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import { AvatarPessoa } from "./AvatarPessoa";

/**
 * A pessoa no canto superior direito da faixa de abas (D-069): a foto (ou as iniciais) e o primeiro nome; clicar abre a
 * aba Perfil, onde ficam a foto, os dados, a aparência e o Sair. É o único lugar do menu que fala da pessoa.
 */
export async function MenuPessoa() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || pessoa.tipo !== "AGENTE" || pessoa.situacaoAcesso !== "ATIVA") return null;
  const foto = await enderecoDaFoto(pessoa.id);
  const primeiroNome = pessoa.nome.trim().split(/\s+/)[0];
  return (
    <Link
      href="/atendimento/perfil"
      title={`Meu perfil: ${pessoa.nome}`}
      aria-label={`Meu perfil: ${pessoa.nome}`}
      className="ml-1 flex h-10 items-center gap-2 rounded-full pl-1 pr-3 hover:bg-hover-linha"
    >
      <AvatarPessoa nome={pessoa.nome} foto={foto} className="size-8 text-xs" />
      <span className="hidden max-w-32 truncate text-sm font-medium text-texto md:inline">{primeiroNome}</span>
    </Link>
  );
}
