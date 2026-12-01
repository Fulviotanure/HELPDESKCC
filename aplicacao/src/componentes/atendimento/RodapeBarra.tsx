"use client";
import { BotaoRecolher } from "./EstruturaAtendimento";

/**
 * Rodapé da barra lateral (D-069): só o botão de recolher o menu. A pessoa, o perfil e o Sair ficam no canto superior
 * direito da faixa de abas (MenuPessoa), que abre a aba Perfil.
 */
export function RodapeBarra() {
  return (
    <div className="mt-2 flex shrink-0 flex-col gap-1 border-t border-primaria-texto/15 pt-3">
      <BotaoRecolher />
    </div>
  );
}
