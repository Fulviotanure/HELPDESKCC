import "server-only";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { ErroPermissao } from "@/modulos/permissoes/regras";

/**
 * Filas (D-038, D-079): fila = equipe. A pessoa vê as filas das equipes de que é membro (o "cargo": N1, N2, CS...); o perfil
 * de sistema (Administradores) vê todas. A pessoa escolhe a fila atual no menu. A fila só muda o que aparece em "Novos";
 * não restringe o acesso a um ticket (qualquer agente abre qualquer ticket pelo número).
 */

export interface PessoaComPerfil {
  id: string;
  tipo: string | null;
  situacaoAcesso: string;
  perfilAcessoId: string | null;
  perfilSistema: boolean;
}

export interface Fila {
  id: string;
  nome: string;
}

export interface SituacaoFila {
  visiveis: Fila[];
  /** O perfil acompanha todas as filas ativas: pode escolher "Todas as filas". */
  podeVerTodas: boolean;
  /** Fila atual; null = "Todas as filas" (quando podeVerTodas) ou nenhuma fila visível. */
  atual: Fila | null;
  todas: boolean;
}

function agenteAtivo(p: PessoaComPerfil): boolean {
  return p.tipo === "AGENTE" && p.situacaoAcesso === "ATIVA" && Boolean(p.perfilAcessoId);
}

export async function filasVisiveis(pessoa: PessoaComPerfil): Promise<{ visiveis: Fila[]; podeVerTodas: boolean }> {
  if (!agenteAtivo(pessoa)) return { visiveis: [], podeVerTodas: false };
  const ativas = await banco.equipe.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } });
  if (pessoa.perfilSistema) return { visiveis: ativas, podeVerTodas: true };
  const minhas = new Set(
    (await banco.membroEquipe.findMany({ where: { pessoaId: pessoa.id }, select: { equipeId: true } })).map((m) => m.equipeId),
  );
  const visiveis = ativas.filter((e) => minhas.has(e.id));
  return { visiveis, podeVerTodas: ativas.length > 0 && visiveis.length === ativas.length };
}

/**
 * Fila atual da pessoa. Escolha salva que deixou de ser visível volta ao padrão: a primeira fila visível de que a
 * pessoa é membro; senão, a primeira visível.
 */
export async function situacaoFila(pessoa: PessoaComPerfil): Promise<SituacaoFila> {
  const { visiveis, podeVerTodas } = await filasVisiveis(pessoa);
  if (!visiveis.length) return { visiveis, podeVerTodas, atual: null, todas: false };
  const salva = await banco.pessoa.findUnique({ where: { id: pessoa.id }, select: { filaAtualId: true, filaAtualTodas: true } });
  if (salva?.filaAtualTodas && podeVerTodas) return { visiveis, podeVerTodas, atual: null, todas: true };
  const escolhida = visiveis.find((f) => f.id === salva?.filaAtualId);
  if (escolhida) return { visiveis, podeVerTodas, atual: escolhida, todas: false };
  const membro = new Set(
    (await banco.membroEquipe.findMany({ where: { pessoaId: pessoa.id }, select: { equipeId: true } })).map((m) => m.equipeId),
  );
  return { visiveis, podeVerTodas, atual: visiveis.find((f) => membro.has(f.id)) ?? visiveis[0], todas: false };
}

export const TODAS_AS_FILAS = "todas";

/** Troca a fila atual. Só entre as visíveis (equipes da pessoa, D-079); "todas" só para quem acompanha todas (critério 9a). */
export async function escolherFila(pessoa: PessoaComPerfil, valor: string): Promise<void> {
  if (!agenteAtivo(pessoa)) throw new ErroPermissao();
  const { visiveis, podeVerTodas } = await filasVisiveis(pessoa);
  if (valor === TODAS_AS_FILAS) {
    if (!podeVerTodas) throw new ErroPermissao("Você não acompanha todas as filas.");
    await banco.pessoa.update({ where: { id: pessoa.id }, data: { filaAtualTodas: true } });
    return;
  }
  if (!visiveis.some((f) => f.id === valor)) throw new ErroValidacao("Você não é membro desta fila (equipe).");
  await banco.pessoa.update({ where: { id: pessoa.id }, data: { filaAtualId: valor, filaAtualTodas: false } });
}
