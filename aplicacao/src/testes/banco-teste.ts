/** URL do banco de testes de integração: mesmo servidor do .env, banco "chamados_teste". */
export function urlBancoTeste(urlBase: string | undefined): string {
  if (!urlBase) throw new Error("DATABASE_URL não definida (aplicacao/.env).");
  const url = new URL(urlBase);
  url.pathname = "/chamados_teste";
  return url.toString();
}
