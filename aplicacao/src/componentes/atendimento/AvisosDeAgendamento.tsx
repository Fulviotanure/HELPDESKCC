import { banco } from "@/lib/banco";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import { avisosDeAgendamento } from "@/modulos/chamados/agendamento-leitura";
import { SinoAgendamentos } from "./SinoAgendamentos";

/** Sino do canto superior direito (D-070): só para agente ativo que vê tickets; os avisos são os dele. */
export async function AvisosDeAgendamento() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || pessoa.tipo !== "AGENTE" || pessoa.situacaoAcesso !== "ATIVA" || !pessoa.permissoes.has("chamados.ver_todos")) return null;
  const [itens, fila] = await Promise.all([
    avisosDeAgendamento(pessoa.id),
    banco.visaoChamados.findFirst({ where: { chaveFabrica: "agendamentos", ativa: true }, select: { id: true } }),
  ]);
  return <SinoAgendamentos inicial={itens} hrefFila={fila ? `/atendimento/tickets?visao=${fila.id}` : null} />;
}
