import type { OpcaoFlutuante } from "@/componentes/SelecaoFlutuante";

const SEPARADOR = " › ";

/**
 * Serviços escolhíveis em árvore para a seleção flutuante (D-127): cada nível do caminho ("Grupo › Serviço") vira um ramo
 * recolhível, e o serviço fica dentro dele. Fechado, o campo mostra o caminho inteiro. Usar com `recolher`.
 */
export function opcoesDeServico(servicos: readonly { id: string; caminho: string }[]): OpcaoFlutuante[] {
  const saida: OpcaoFlutuante[] = [];
  const ramos = new Set<string>();
  for (const s of servicos) {
    const partes = s.caminho.split(SEPARADOR);
    let pai: string | undefined;
    for (let k = 0; k < partes.length - 1; k++) {
      const valor = `ramo:${partes.slice(0, k + 1).join(SEPARADOR)}`;
      if (!ramos.has(valor)) {
        ramos.add(valor);
        saida.push({ valor, rotulo: partes[k], ramo: true, pai, nivel: k });
      }
      pai = valor;
    }
    saida.push({ valor: s.id, rotulo: partes[partes.length - 1], pai, nivel: partes.length - 1, rotuloEscolhido: s.caminho });
  }
  return saida;
}
