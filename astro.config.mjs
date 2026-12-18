// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages serves the site under /browser-ai-tools. For a root deploy (e.g. Vercel),
// build with SITE_URL=https://your.domain BASE_PATH=/ npm run build
const site = process.env.SITE_URL ?? 'https://muzz56.github.io';
const base = process.env.BASE_PATH ?? '/browser-ai-tools';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // Inline the (small, gzipped ~13 KB) stylesheet so first paint doesn't wait on a second request.
  build: { inlineStylesheets: 'always' },
  integrations: [react(), sitemap({ filter: (page) => !page.includes('/404') })],
  vite: {
    plugins: [tailwindcss()],
    worker: { format: 'es' },
    optimizeDeps: { exclude: ['@huggingface/transformers', '@mlc-ai/web-llm'] },
    build: { chunkSizeWarningLimit: 8000 },
  },
});
