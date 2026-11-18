import { connection } from "next/server";
import { banco } from "@/lib/banco";

/**
 * Verificação de saúde (usada pelo monitoramento de disponibilidade).
 * GET /api/saude → 200 se a aplicação e o banco respondem; 503 se o banco não responde.
 * Não expõe detalhes do erro para quem chama; o detalhe vai para o log do servidor.
 */
export async function GET() {
  await connection(); // sempre no momento da requisição, nunca pré-renderizado no build

  try {
    await banco.$queryRaw`SELECT 1`;
    return Response.json({ situacao: "ok", banco: "ok" });
  } catch (erro) {
    console.error("[saude] banco indisponível:", erro);
    return Response.json({ situacao: "erro", banco: "indisponivel" }, { status: 503 });
  }
}
