import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Cliente único do Prisma por processo (cada instância abre um pool de conexões).
 * Em desenvolvimento o recarregamento do Next recria módulos; guardar no globalThis evita pools duplicados.
 */
const globalParaBanco = globalThis as unknown as { banco?: PrismaClient };

function criarBanco(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL não definida. Copie aplicacao/.env.exemplo para aplicacao/.env.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export const banco: PrismaClient = globalParaBanco.banco ?? criarBanco();

if (process.env.NODE_ENV !== "production") {
  globalParaBanco.banco = banco;
}
