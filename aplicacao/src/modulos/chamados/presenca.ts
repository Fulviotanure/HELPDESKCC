import "server-only";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { clientePodeVer } from "./cliente";
import { PRESENCA_VENDO_MS as VENDO_MS, REGEX_UUID } from "./regras";

/**
 * Quem está vendo o ticket agora (D-132). A tela do ticket (agente) e a do portal (cliente) avisam a cada 15 s enquanto
 * estão visíveis. Conta como "vendo" quem avisou nos últimos 45 s. Quem chega, ou volta depois de ficar mais que isso sem
 * ver, começa uma nova visualização, que vira o evento "visualizou o ticket" no histórico (só o agente vê). Os tempos
 * ficam em regras.ts (PRESENCA_AVISO_MS, PRESENCA_VENDO_MS), que as telas também usam.
 */

export interface PessoaVendo {
  id: string;
  nome: string;
  tipo: "AGENTE" | "CLIENTE";
}

/**
 * Marca a presença e, numa visualização nova, grava o evento. Quem insere a linha começa a ver; se a linha já existe, ela é
 * travada até o fim da transação antes de decidir. Assim duas abas da mesma pessoa avisando juntas geram um evento só.
 */
async function marcar(pessoaId: string, chamadoId: string, agora: Date): Promise<void> {
  const limite = new Date(agora.getTime() - VENDO_MS);
  await banco.$transaction(async (tx) => {
    const inserida = await tx.$queryRaw<unknown[]>`
      INSERT INTO presenca_chamado ("chamadoId", "pessoaId", "inicioEm", "vistoEm")
      VALUES (${chamadoId}::uuid, ${pessoaId}::uuid, ${agora}, ${agora})
      ON CONFLICT ("chamadoId", "pessoaId") DO NOTHING
      RETURNING 1`;
    let nova = inserida.length > 0;
    if (!nova) {
      const [atual] = await tx.$queryRaw<{ vistoEm: Date }[]>`
        SELECT "vistoEm" FROM presenca_chamado WHERE "chamadoId" = ${chamadoId}::uuid AND "pessoaId" = ${pessoaId}::uuid FOR UPDATE`;
      nova = !atual || atual.vistoEm < limite;
      await tx.presencaChamado.update({
        where: { chamadoId_pessoaId: { chamadoId, pessoaId } },
        data: nova ? { inicioEm: agora, vistoEm: agora } : { vistoEm: agora },
      });
    }
    if (nova) await tx.interacao.create({ data: { chamadoId, tipo: "EVENTO", autorId: pessoaId, evento: "CHAMADO_VISUALIZADO", criadoEm: agora } });
  });
}

/** Agente na tela do ticket: marca a presença e devolve quem está vendo agora (ele incluído), na ordem em que chegaram. */
export async function presencaDoAgente(autor: AutorDaAcao, chamadoId: string, agora = new Date()): Promise<PessoaVendo[]> {
  garantirPermissao(autor, "chamados.ver_todos");
  if (typeof chamadoId !== "string" || !REGEX_UUID.test(chamadoId)) throw new ErroValidacao("Ticket não encontrado.");
  const existe = await banco.chamado.findUnique({ where: { id: chamadoId }, select: { id: true } });
  if (!existe) throw new ErroValidacao("Ticket não encontrado.");
  await marcar(autor.id, chamadoId, agora);
  const vendo = await banco.presencaChamado.findMany({
    where: { chamadoId, vistoEm: { gte: new Date(agora.getTime() - VENDO_MS) }, pessoa: { excluidoEm: null } },
    orderBy: { inicioEm: "asc" },
    select: { pessoa: { select: { id: true, nome: true, tipo: true } } },
  });
  return vendo.map(({ pessoa: p }) => ({ id: p.id, nome: p.nome, tipo: p.tipo === "AGENTE" ? "AGENTE" : "CLIENTE" }));
}

/**
 * Cliente no portal: só marca a presença, se ele pode ver o ticket (mesma regra do portal, D-047). Não devolve quem mais está
 * vendo: o cliente não fica sabendo dos agentes.
 */
export async function presencaDoCliente(clienteId: string, chamadoId: string, agora = new Date()): Promise<void> {
  if (!(await clientePodeVer(clienteId, chamadoId))) return;
  await marcar(clienteId, chamadoId, agora);
}
