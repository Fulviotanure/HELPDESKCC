import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Triagem otimista (Next 16: proxy substitui o middleware): sem cookie de sessão, áreas logadas vão para /entrar.
 * A verificação de verdade (sessão no banco, situação, perfil e permissão) é feita em cada página e ação por
 * src/modulos/acesso/sessao.ts.
 */
export function proxy(requisicao: NextRequest) {
  if (!getSessionCookie(requisicao)) {
    return NextResponse.redirect(new URL("/entrar", requisicao.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/atendimento/:path*", "/portal/:path*", "/primeiro-acesso", "/acesso-em-analise", "/acesso-nao-aprovado"],
};
