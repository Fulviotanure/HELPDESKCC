import { describe, expect, it } from "vitest";
import type { SituacaoAcesso } from "@/generated/prisma/enums";
import { areaDaPessoa, decidirCriacaoSessao, redirecionamentoPara, type EstadoPessoa } from "./entrada";
import { classificarContaGoogle, lerDeclaracoesIdToken } from "./google";

const pessoa = (situacaoAcesso: SituacaoAcesso, tipo: "AGENTE" | "CLIENTE" | null = "AGENTE", excluida = false): EstadoPessoa => ({
  situacaoAcesso,
  tipo,
  excluida,
});

function idToken(carga: Record<string, unknown>): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "RS256" })}.${b64(carga)}.assinatura`;
}

describe("classificação do Google (critério 13)", () => {
  const agente = { email: "ana@conciliadorcontabil.com.br", email_verified: true, hd: "conciliadorcontabil.com.br" };

  it("e-mail do domínio verificado + hd do Workspace → agente", () => {
    expect(classificarContaGoogle(lerDeclaracoesIdToken(idToken(agente)))).toBe("AGENTE");
  });

  it("sem hd (conta Google pessoal com o mesmo endereço) → cliente", () => {
    expect(classificarContaGoogle(lerDeclaracoesIdToken(idToken({ ...agente, hd: undefined })))).toBe("CLIENTE");
  });

  it("e-mail não verificado → cliente", () => {
    expect(classificarContaGoogle(lerDeclaracoesIdToken(idToken({ ...agente, email_verified: false })))).toBe("CLIENTE");
  });

  it("hd certo com e-mail de outro domínio, ou domínio parecido → cliente", () => {
    expect(classificarContaGoogle(lerDeclaracoesIdToken(idToken({ ...agente, email: "ana@outra.com.br" })))).toBe("CLIENTE");
    expect(
      classificarContaGoogle(
        lerDeclaracoesIdToken(idToken({ ...agente, email: "ana@x.conciliadorcontabil.com.br", hd: "x.conciliadorcontabil.com.br" })),
      ),
    ).toBe("CLIENTE");
    expect(classificarContaGoogle(lerDeclaracoesIdToken(idToken({ ...agente, hd: "conciliadorcontabil.com" })))).toBe("CLIENTE");
  });

  it("token ausente ou malformado → cliente", () => {
    expect(classificarContaGoogle(lerDeclaracoesIdToken(null))).toBe("CLIENTE");
    expect(classificarContaGoogle(lerDeclaracoesIdToken("nao.e.jwt"))).toBe("CLIENTE");
    expect(classificarContaGoogle(lerDeclaracoesIdToken("abc"))).toBe("CLIENTE");
  });

  it("maiúsculas no e-mail e no hd não mudam o resultado", () => {
    const token = idToken({ ...agente, email: "Ana@ConciliadorContabil.com.br", hd: "ConciliadorContabil.com.br" });
    expect(classificarContaGoogle(lerDeclaracoesIdToken(token))).toBe("AGENTE");
  });
});

describe("criação de sessão", () => {
  it("bloqueada ou excluída nunca entra (critério 4)", () => {
    expect(decidirCriacaoSessao(pessoa("BLOQUEADA"), "senha").permitir).toBe(false);
    expect(decidirCriacaoSessao(pessoa("BLOQUEADA"), "google").permitir).toBe(false);
    expect(decidirCriacaoSessao(pessoa("ATIVA", "AGENTE", true), "google").permitir).toBe(false);
  });

  it("cadastrada sem acesso ou convidada entra só pelo Google e vira ativa (critério 17)", () => {
    expect(decidirCriacaoSessao(pessoa("SEM_ACESSO"), "google")).toEqual({ permitir: true, ativarPeloGoogle: true });
    expect(decidirCriacaoSessao(pessoa("CONVIDADA"), "google")).toEqual({ permitir: true, ativarPeloGoogle: true });
    expect(decidirCriacaoSessao(pessoa("SEM_ACESSO"), "senha").permitir).toBe(false);
    expect(decidirCriacaoSessao(pessoa("CONVIDADA"), "outra").permitir).toBe(false);
  });

  it("ativa, primeiro acesso, aguardando e recusada entram sem mudar a situação", () => {
    for (const s of ["ATIVA", "PRIMEIRO_ACESSO", "AGUARDANDO_APROVACAO", "RECUSADA"] as const) {
      expect(decidirCriacaoSessao(pessoa(s, null), "google")).toEqual({ permitir: true, ativarPeloGoogle: false });
    }
  });
});

describe("áreas (critérios 5 e 14)", () => {
  it("agente ativo vai para atendimento, cliente para portal", () => {
    expect(areaDaPessoa(pessoa("ATIVA", "AGENTE"))).toBe("atendimento");
    expect(areaDaPessoa(pessoa("ATIVA", "CLIENTE"))).toBe("portal");
  });

  it("cliente não fica no atendimento e agente não fica no portal", () => {
    expect(redirecionamentoPara(pessoa("ATIVA", "CLIENTE"), "atendimento")).toBe("/portal");
    expect(redirecionamentoPara(pessoa("ATIVA", "AGENTE"), "portal")).toBe("/atendimento");
  });

  it("quem aguarda aprovação só vê a tela de espera", () => {
    const aguardando = pessoa("AGUARDANDO_APROVACAO", "AGENTE");
    for (const area of ["atendimento", "portal", "primeiro-acesso", "acesso-nao-aprovado"] as const) {
      expect(redirecionamentoPara(aguardando, area)).toBe("/acesso-em-analise");
    }
    expect(redirecionamentoPara(aguardando, "acesso-em-analise")).toBeNull();
  });

  it("primeiro acesso e recusada só veem a própria tela", () => {
    expect(redirecionamentoPara(pessoa("PRIMEIRO_ACESSO", null), "atendimento")).toBe("/primeiro-acesso");
    expect(redirecionamentoPara(pessoa("RECUSADA", null), "portal")).toBe("/acesso-nao-aprovado");
  });

  it("sem sessão, bloqueada ou sem tipo vai para /entrar", () => {
    expect(redirecionamentoPara(null, "atendimento")).toBe("/entrar");
    expect(redirecionamentoPara(pessoa("BLOQUEADA"), "atendimento")).toBe("/entrar");
    expect(redirecionamentoPara(pessoa("ATIVA", null), "portal")).toBe("/entrar");
  });
});
