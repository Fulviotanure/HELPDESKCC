"use client";
import { useActionState } from "react";
import { BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

/**
 * Formulários de Meus dados (D-077), iguais no atendimento (aba Perfil) e no portal: nome, e-mail de login e senha. As regras
 * ficam no servidor (modulos/acesso/meus-dados.ts). Quem só entra com o Google vê o aviso no lugar de e-mail e senha.
 */
export function MeusDados({
  nome,
  email,
  temSenha,
  acoes,
}: {
  nome: string;
  email: string | null;
  temSenha: boolean;
  acoes: { nome: Acao; email: Acao; senha: Acao };
}) {
  return (
    <div className="grid gap-5">
      <FormNome nome={nome} acao={acoes.nome} />
      {temSenha ? (
        <>
          <FormEmail email={email} acao={acoes.email} />
          <FormSenha acao={acoes.senha} />
        </>
      ) : (
        <p className="text-sm text-texto-secundario">
          Você entra com o Google: o e-mail é o da sua conta Google ({email ?? "—"}) e não há senha neste sistema.
        </p>
      )}
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-semibold">{titulo}</legend>
      {children}
    </fieldset>
  );
}

function FormNome({ nome, acao }: { nome: string; acao: Acao }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar}>
      <Secao titulo="Nome">
        <MensagemEstado estado={estado} />
        <Campo rotulo="Nome completo" id="nome" defaultValue={estado.valores?.nome ?? nome} required maxLength={120} autoComplete="name" erro={estado.erros?.nome} />
        <BotaoPrimario type="submit" disabled={pendente} className="w-fit">
          {pendente ? "Salvando…" : "Salvar nome"}
        </BotaoPrimario>
      </Secao>
    </form>
  );
}

function FormEmail({ email, acao }: { email: string | null; acao: Acao }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar}>
      <Secao titulo="E-mail de login">
        <MensagemEstado estado={estado} />
        <p className="text-xs text-texto-secundario">Atual: {email ?? "—"}. Ao trocar, as outras sessões abertas são encerradas.</p>
        <Campo rotulo="Novo e-mail" id="email" type="email" defaultValue={estado.valores?.email ?? ""} required autoComplete="email" erro={estado.erros?.email} />
        <Campo rotulo="Senha atual" id="senhaAtual" type="password" required autoComplete="current-password" erro={estado.erros?.senhaAtual} />
        <BotaoPrimario type="submit" disabled={pendente} className="w-fit">
          {pendente ? "Salvando…" : "Trocar e-mail"}
        </BotaoPrimario>
      </Secao>
    </form>
  );
}

function FormSenha({ acao }: { acao: Acao }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    // key: depois de trocar, os campos de senha voltam vazios.
    <form action={enviar} key={estado.ok ?? "senha"}>
      <Secao titulo="Senha">
        <MensagemEstado estado={estado} />
        <Campo rotulo="Senha atual" id="senhaAtual-senha" name="senhaAtual" type="password" required autoComplete="current-password" erro={estado.erros?.senhaAtual} />
        <Campo rotulo="Nova senha (mínimo 10 caracteres)" id="novaSenha" type="password" required minLength={10} maxLength={128} autoComplete="new-password" erro={estado.erros?.novaSenha} />
        <Campo rotulo="Confirmar nova senha" id="confirmacao" type="password" required minLength={10} maxLength={128} autoComplete="new-password" erro={estado.erros?.confirmacao} />
        <BotaoPrimario type="submit" disabled={pendente} className="w-fit">
          {pendente ? "Salvando…" : "Trocar senha"}
        </BotaoPrimario>
      </Secao>
    </form>
  );
}
