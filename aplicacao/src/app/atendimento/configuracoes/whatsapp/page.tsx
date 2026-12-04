import type { Metadata } from "next";
import { Suspense } from "react";
import { EmBreve } from "@/componentes/atendimento/EmBreve";
import { exigirPermissao } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "WhatsApp" };

/** Esqueleto (D-109): a integração com a API oficial do WhatsApp entra numa fase própria (planos em 02_estado_atual.md). */
async function Conteudo() {
  await exigirPermissao("catalogo.gerenciar");
  return (
    <EmBreve titulo="WhatsApp">
      <p>
        Ligação com a API oficial do WhatsApp (Meta): responder ao cliente pelo WhatsApp de dentro do ticket e receber as respostas
        dele na conversa, como já acontece com o e-mail. Depende da conta comercial, do número e das credenciais da empresa.
      </p>
    </EmBreve>
  );
}

export default function PaginaWhatsApp() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
