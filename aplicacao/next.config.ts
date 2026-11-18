import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // forbidden() → src/app/forbidden.tsx (403) nas páginas e ações sem permissão.
  experimental: { authInterrupts: true },
  // Cabeçalhos de segurança: sem embutir em iframe (clickjacking nos botões de aprovar/bloquear), sem vazar o
  // endereço (token do convite) para outros sites, sem adivinhar tipo de arquivo.
  async headers() {
    return [
      {
        source: "/:caminho*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
