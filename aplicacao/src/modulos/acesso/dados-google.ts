import "server-only";
import { banco } from "@/lib/banco";
import { problemaDaFoto, tipoDaFoto } from "./foto-regras";
import { enderecoFotoGoogle, formatarNome } from "./meus-dados-regras";

/**
 * Nome e foto que vêm do Google (D-077). Separado de meus-dados.ts porque os ganchos do Better Auth chamam daqui e não podem
 * importar a configuração da autenticação (importação circular).
 */

/** Nome que o Google traz ao criar a pessoa: iniciais maiúsculas (D-077). Vazio fica vazio (o primeiro acesso pede). */
export function nomeVindoDoGoogle(nome: string | null | undefined): string {
  return formatarNome(nome ?? "");
}

/**
 * No login com o Google: nome vazio recebe o do Google; e o agente sem foto enviada recebe a foto do Google (copiada para o
 * banco, porque a página só mostra imagens do próprio sistema). Não sobrescreve foto enviada, nem volta depois que a pessoa
 * removeu a foto. Falha de rede ou imagem fora das regras: segue sem foto, sem atrapalhar o login.
 */
export async function aplicarDadosDoGoogle(
  pessoaId: string,
  declaracoes: { nome?: unknown; foto?: unknown },
  buscar: typeof fetch = fetch,
): Promise<void> {
  const pessoa = await banco.pessoa.findUnique({
    where: { id: pessoaId },
    select: { nome: true, tipo: true, fotoGoogleRecusada: true, foto: { select: { origem: true } } },
  });
  if (!pessoa) return;
  if (!pessoa.nome.trim() && typeof declaracoes.nome === "string" && formatarNome(declaracoes.nome)) {
    await banco.pessoa.update({ where: { id: pessoaId }, data: { nome: formatarNome(declaracoes.nome) } });
  }
  if (pessoa.tipo !== "AGENTE" || pessoa.fotoGoogleRecusada || pessoa.foto?.origem === "ENVIADA") return;
  const url = enderecoFotoGoogle(declaracoes.foto);
  if (!url) return;
  try {
    const resposta = await buscar(url, { redirect: "error", signal: AbortSignal.timeout(4000) });
    if (!resposta.ok) return;
    const tamanho = Number(resposta.headers.get("content-length") ?? 0);
    if (tamanho > 400_000) return;
    const bytes = new Uint8Array(await resposta.arrayBuffer());
    if (problemaDaFoto(bytes)) return;
    const dados = Buffer.from(bytes);
    const tipo = tipoDaFoto(bytes)!;
    // A condição na gravação repete a da leitura: se a pessoa enviou uma foto enquanto baixava, a dela fica.
    await banco.$transaction(async (tx) => {
      const atual = await tx.fotoPessoa.findUnique({ where: { pessoaId }, select: { origem: true } });
      if (atual?.origem === "ENVIADA") return;
      await tx.fotoPessoa.upsert({
        where: { pessoaId },
        create: { pessoaId, tipo, dados, origem: "GOOGLE" },
        update: { tipo, dados, origem: "GOOGLE", atualizadaEm: new Date() },
      });
    });
  } catch (erro) {
    console.error("Foto do Google não copiada", erro instanceof Error ? erro.message : erro);
  }
}
