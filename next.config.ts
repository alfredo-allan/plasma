import type { NextConfig } from "next";

/**
 * Backend Flask (ex.: `https://api.plasma.com.br/api/v1`). Quando definido,
 * o Next repassa `/api/v1/*` pra lá - o navegador continua falando só com o
 * domínio da loja (cookie de sessão first-party = Safari aceita; ver
 * `src/lib/apiClient.ts`). Sem ele, quem responde `/api/v1/*` é o backend
 * mock em `src/app/api/v1/**` (só em desenvolvimento).
 */
const FLASK_API_URL = process.env.FLASK_API_URL?.replace(/\/+$/, "");
/** Origem do Flask (sem o `/api/v1`) - de onde vêm as fotos em `/media/*` */
const FLASK_ORIGIN = FLASK_API_URL?.replace(/\/api\/v1$/, "");

/**
 * Cabeçalhos de segurança em todas as páginas. Nada aqui limita scripts
 * (three.js, GSAP, SDK do Mercado Pago seguem funcionando) - são as travas
 * que não quebram nada:
 * - ninguém embute a loja num <iframe> (clickjacking no login/admin);
 * - o navegador não "adivinha" tipo de arquivo (upload vira script);
 * - o endereço completo não vaza pra outros sites (ex.: /pedido/ID);
 * - câmera/microfone/localização desligados.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  // não anuncia "X-Powered-By: Next.js"
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  images: {
    // 90 = galeria e lightbox do produto (foto grande, onde compressão
    // aparece); 75 = padrão pro resto (cards, miniaturas).
    qualities: [75, 90],
  },
  async rewrites() {
    if (!FLASK_API_URL) return [];
    return {
      // `beforeFiles`: vale ANTES das rotas do próprio app, então o Flask
      // assume no lugar do mock sem precisar apagar nada.
      beforeFiles: [
        { source: "/api/v1/:path*", destination: `${FLASK_API_URL}/:path*` },
        // Fotos enviadas pelo painel (produtos, avatares, notas fiscais,
        // avaliações) - servidas pelo Flask em /media/*, também pelo mesmo
        // domínio da loja.
        { source: "/media/:path*", destination: `${FLASK_ORIGIN}/media/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
