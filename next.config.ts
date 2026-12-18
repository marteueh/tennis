import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Forza la radice del workspace a questa cartella, ignora eventuali
  // lockfile di parent (es. C:\Users\user\package-lock.json).
  outputFileTracingRoot: process.cwd(),
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'img.youtube.com' },
      { protocol: 'https', hostname: 'i.ytimg.com' },
      { protocol: 'https', hostname: 'loc.gov' },
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
    ],
  },
  // Un solo indirizzo pubblico: www e il dominio di prova Eurhosting rimandano
  // in modo permanente a stopvolley.it (stesso percorso, stessa query).
  // Il cron della newsletter chiama 127.0.0.1:3000 e non è toccato.
  async redirects() {
    return ['www.stopvolley.it', 'tennis.customerserver083004.eurhosting.net'].map((host) => ({
      source: '/:path*',
      has: [{ type: 'host' as const, value: host }],
      destination: 'https://stopvolley.it/:path*',
      permanent: true,
    }))
  },
}

export default nextConfig
