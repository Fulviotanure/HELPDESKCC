/**
 * Regras puras de permissão e das proteções de perfil (D-026). Sem acesso a banco: quem chama carrega os dados.
 * Especificação: documentacao/modulos/01_cadastros_e_acesso.md, seção 3.4 (proteções 1 a 8).
 */
import { type ChavePermissao, ehChavePermissao } from "./catalogo";

export type TipoPerfil = "AGENTE" | "CLIENTE";

export class ErroPermissao extends Error {
  constructor(mensagem = "Você não tem permissão para esta ação.") {
    super(mensagem);
    this.name = "ErroPermissao";
  }
}

export function temPermissao(permissoes: ReadonlySet<string>, chave: ChavePermissao): boolean {
  return permissoes.has(chave);
}

export interface AutorDaAcao {
  id: string;
  situacaoAcesso: string;
  tipo: string | null;
  permissoes: ReadonlySet<string>;
}

/** Usada no início de toda função de serviço: agente ativo com a permissão, senão ErroPermissao. */
export function garantirPermissao(autor: AutorDaAcao, chave: ChavePermissao): void {
  if (autor.situacaoAcesso !== "ATIVA" || autor.tipo !== "AGENTE" || !autor.permissoes.has(chave)) {
    throw new ErroPermissao();
  }
}

/** Permissões pedidas que o autor não possui (proteções 2, 4 e 8). Vazio = pode conceder. */
export function permissoesQueNaoPodeConceder(
  permissoesDoAutor: ReadonlySet<string>,
  permissoesPedidas: Iterable<string>,
): string[] {
  return [...new Set(permissoesPedidas)].filter((chave) => !permissoesDoAutor.has(chave));
}

/** Valida o conjunto de chaves de um perfil (catálogo e proteção 7). Lança ErroPermissao. */
export function validarChavesDoPerfil(tipo: TipoPerfil, chaves: Iterable<string>): ChavePermissao[] {
  const unicas = [...new Set(chaves)];
  const desconhecidas = unicas.filter((c) => !ehChavePermissao(c));
  if (desconhecidas.length > 0) {
    throw new ErroPermissao(`Permissão desconhecida: ${desconhecidas.join(", ")}.`);
  }
  // Todo o catálogo é de agente; perfil de cliente se define só pelo escopo de chamados.
  if (tipo === "CLIENTE" && unicas.length > 0) {
    throw new ErroPermissao("Perfil de cliente não recebe permissões de agente.");
  }
  return unicas as ChavePermissao[];
}

/**
 * Pode o autor gerenciar (editar, trocar perfil, bloquear, excluir) esta pessoa? Só se ele tiver todas as permissões
 * do perfil atual dela — impede, por exemplo, um N2 de rebaixar ou bloquear um administrador. Ninguém se gerencia.
 */
export function motivoParaNaoGerenciarPessoa(params: {
  autorId: string;
  permissoesDoAutor: ReadonlySet<string>;
  pessoaAlvoId: string;
  permissoesDoPerfilAtual: Iterable<string>;
}): string | null {
  if (params.autorId === params.pessoaAlvoId) return "Ninguém altera o próprio acesso.";
  if (permissoesQueNaoPodeConceder(params.permissoesDoAutor, params.permissoesDoPerfilAtual).length > 0) {
    return "Esta pessoa tem permissões que você não possui.";
  }
  return null;
}

export interface PerfilParaAtribuir {
  sistema: boolean;
  tipo: TipoPerfil;
  permissoes: ReadonlySet<string>;
}

/**
 * Pode o autor atribuir este perfil a esta pessoa? (proteções 3, 4 e 8)
 * Devolve o motivo da recusa ou null se pode.
 */
export function motivoParaNaoAtribuirPerfil(params: {
  autorId: string;
  permissoesDoAutor: ReadonlySet<string>;
  pessoaAlvoId: string;
  perfil: PerfilParaAtribuir;
}): string | null {
  const { autorId, permissoesDoAutor, pessoaAlvoId, perfil } = params;
  if (autorId === pessoaAlvoId) return "Ninguém altera o próprio perfil.";
  const faltando = permissoesQueNaoPodeConceder(permissoesDoAutor, perfil.permissoes);
  if (faltando.length > 0) return "Você não pode atribuir um perfil com permissões que não possui.";
  return null;
}
