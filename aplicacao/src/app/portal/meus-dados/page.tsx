import type { Metadata } from "next";
import { Suspense } from "react";
import { MeusDados } from "@/componentes/MeusDados";
import { temSenha } from "@/modulos/acesso/meus-dados";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { exigirClienteNoPortal } from "./guarda";
import { acaoAlterarEmail, acaoAlterarNome, acaoAlterarSenha } from "./acoes";

export const metadata: Metadata = { title: "Meus dados" };

/** Meus dados do cliente (D-077): nome, e-mail de login e senha. Só cliente ativo; o agente usa a aba Perfil. */
async function Conteudo() {
  const cliente = await exigirClienteNoPortal(await exigirPortal());
  const comSenha = await temSenha(cliente.id);
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Meus dados</h1>
      <p className="mb-6 text-sm text-texto-secundario">Nome, e-mail de acesso e senha da sua conta na Central de Chamados.</p>
      <section className="max-w-xl rounded-cartao border border-borda bg-superficie p-5 shadow-cartao">
        <MeusDados
          nome={cliente.nome}
          email={cliente.email}
          temSenha={comSenha}
          acoes={{ nome: acaoAlterarNome, email: acaoAlterarEmail, senha: acaoAlterarSenha }}
        />
      </section>
    </>
  );
}

export default function PaginaMeusDados() {
  return (
    <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}
