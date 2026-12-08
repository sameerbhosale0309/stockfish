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

export default defineConfig({
  plugins: [react(), tailwindcss(), pruneServerOnlyStockfishAssets()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
