import { defineConfig } from "vitest/config";

// Testes unitários ficam junto do código (*.test.ts). Testes de ponta a ponta: ../testes/.
export default defineConfig({
  resolve: { tsconfigPaths: true }, // aliases "@/..." do tsconfig.json
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
