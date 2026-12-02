import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Só vale em `next dev`: libera abrir o app pelo IP da rede local (celular,
  // outro computador). Sem isso o Next 16 bloqueia o WebSocket do HMR
  // (`/_next/hmr`) e o recarregamento ao vivo falha. Não afeta build nem produção.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // cacheComponents/partialPrefetching (padrão do create-next-app nesta versão)
  // foram desligados: o Radar é um app 100% de estado no navegador, sem dados de
  // servidor para cachear, e exigiriam Suspense em volta do shell inteiro.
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
