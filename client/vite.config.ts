import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function pruneServerOnlyStockfishAssets(): Plugin {
  return {
    name: 'prune-server-only-stockfish-assets',
    closeBundle() {
      const distStockfish = path.resolve(import.meta.dirname, 'dist/stockfish');
      if (!fs.existsSync(distStockfish)) return;

      for (const entry of [
        'stockfish-windows-x86-64-universal.exe',
        'src',
        'wiki',
        'scripts',
      ]) {
        const target = path.join(distStockfish, entry);
        if (fs.existsSync(target)) {
          fs.rmSync(target, { recursive: true, force: true });
        }
      }
    },
  };
}

const PREVIEW_SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; worker-src 'self' blob:; child-src 'self' blob:; connect-src 'self' http://localhost:3001 https://*.onrender.com https://api.chess.com https://lichess.org; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export default defineConfig({
  plugins: [react(), tailwindcss(), pruneServerOnlyStockfishAssets()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('node_modules')) {
            if (normalized.includes('/react-dom/') || normalized.includes('/react/')) {
              return 'react-vendor';
            }
            if (
              normalized.includes('/recharts/') ||
              normalized.includes('/d3-') ||
              normalized.includes('/victory-vendor/')
            ) {
              return 'charts-vendor';
            }
            if (normalized.includes('/react-chessboard/') || normalized.includes('/chess.js/')) {
              return 'chess-vendor';
            }
            if (normalized.includes('/locomotive-scroll/') || normalized.includes('/lenis/')) {
              return 'scroll-vendor';
            }
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    headers: PREVIEW_SECURITY_HEADERS,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
