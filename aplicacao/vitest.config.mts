import "dotenv/config";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Mesmo servidor do .env, banco "chamados_teste" (igual a src/testes/banco-teste.ts).
const bancoTeste = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/chamados");
bancoTeste.pathname = "/chamados_teste";

const serverOnlyVazio = fileURLToPath(new URL("./src/testes/server-only-vazio.ts", import.meta.url));

// Unitários: *.test.ts junto do código (sem banco).
// Integração: *.integracao.test.ts contra o banco chamados_teste (precisa do Docker local).
// Ponta a ponta: ../testes/.
export default defineConfig({
  resolve: { tsconfigPaths: true, alias: { "server-only": serverOnlyVazio } },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unitario",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/**/*.integracao.test.{ts,tsx}"],
        },
      },
      {
        extends: true,
        test: {
          name: "integracao",
          include: ["src/**/*.integracao.test.{ts,tsx}"],
          globalSetup: ["./src/testes/preparar-banco-teste.ts"],
          env: { DATABASE_URL: bancoTeste.toString() },
          fileParallelism: false,
          // Testes que mexem em todos os agentes passam de 5 s com a máquina carregada (encerramento da sessão): D-097.
          testTimeout: 20_000,
          hookTimeout: 20_000,
        },
      },
    ],
  },
});
