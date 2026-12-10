import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

import fs from 'fs';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-downloads-middleware',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url === '/api/user_books') {
              const booksFile = path.join(__dirname, 'shamela_user_books.json');
              if (req.method === 'POST') {
                let body = '';
                req.on('data', chunk => { body += chunk; });
                req.on('end', () => {
                  try {
                    fs.writeFileSync(booksFile, body, 'utf8');
                  } catch {}
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: true }));
                });
                return;
              } else {
                res.setHeader('Content-Type', 'application/json');
                if (fs.existsSync(booksFile)) {
                  fs.createReadStream(booksFile).pipe(res);
                } else {
                  res.end('[]');
                }
                return;
              }
            }

            if (req.url === '/api/user_branches') {
              const branchesFile = path.join(__dirname, 'shamela_user_branches.json');
              if (req.method === 'POST') {
                let body = '';
                req.on('data', chunk => { body += chunk; });
                req.on('end', () => {
                  try {
                    fs.writeFileSync(branchesFile, body, 'utf8');
                  } catch {}
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: true }));
                });
                return;
              } else {
                res.setHeader('Content-Type', 'application/json');
                if (fs.existsSync(branchesFile)) {
                  fs.createReadStream(branchesFile).pipe(res);
                } else {
                  res.end('[]');
                }
                return;
              }
            }

            if (req.url === '/api/user_agenda') {
              const agendaFile = path.join(__dirname, 'shamela_user_agenda.json');
              if (req.method === 'POST') {
                let body = '';
                req.on('data', chunk => { body += chunk; });
                req.on('end', () => {
                  try {
                    fs.writeFileSync(agendaFile, body, 'utf8');
                  } catch {}
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: true }));
                });
                return;
              } else {
                res.setHeader('Content-Type', 'application/json');
                if (fs.existsSync(agendaFile)) {
                  fs.createReadStream(agendaFile).pipe(res);
                } else {
                  res.end('null');
                }
                return;
              }
            }

            if (req.url && req.url.startsWith('/downloads/')) {
              try {
                const decodedUrl = decodeURIComponent(req.url.split('?')[0]);
                const filePath = path.join(__dirname, 'public', decodedUrl);
                if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                  const fileName = path.basename(filePath);
                  const stat = fs.statSync(filePath);
                  res.setHeader('Content-Length', stat.size);
                  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
                  if (filePath.endsWith('.exe')) {
                    res.setHeader('Content-Type', 'application/octet-stream');
                  } else if (filePath.endsWith('.zip')) {
                    res.setHeader('Content-Type', 'application/zip');
                  } else if (filePath.endsWith('.html')) {
                    res.setHeader('Content-Type', 'text/html; charset=utf-8');
                  } else if (filePath.endsWith('.json') || filePath.endsWith('.shamela-law')) {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  }
                  fs.createReadStream(filePath).pipe(res);
                  return;
                }
              } catch (e) {
                console.error('Error serving download:', e);
              }
            }
            next();
          });
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'icon.svg',
          'agenda.webmanifest',
          'agenda-icon.svg',
          'agenda-apple-touch-icon.png',
          'agenda-192x192.png',
          'agenda-512x512.png',
          'agenda-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          name: 'المكتبة القانونية الشاملة',
          short_name: 'القانونية',
          description: 'المكتبة القانونية الشاملة للكتب والبحوث والقوانين مع البحث الذكي الفوري وتصفح PDF أوفلاين',
          theme_color: '#0f0f12',
          background_color: '#0b0c10',
          display: 'standalone',
          start_url: './',
          scope: './',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'agenda-dedicated-manifest',
        enforce: 'post',
        transformIndexHtml(html, ctx) {
          if (ctx.filename && ctx.filename.endsWith('agenda.html')) {
            return html.replace(/<link rel="manifest" href="[^"]*\/manifest\.webmanifest"\s*\/?>/gi, '');
          }
          return html;
        },
        closeBundle() {
          const agendaDist = path.join(__dirname, 'dist', 'agenda.html');
          if (fs.existsSync(agendaDist)) {
            const raw = fs.readFileSync(agendaDist, 'utf8');
            const cleaned = raw.replace(/<link rel="manifest" href="[^"]*\/manifest\.webmanifest"\s*\/?>/gi, '');
            if (cleaned !== raw) {
              fs.writeFileSync(agendaDist, cleaned, 'utf8');
            }
          }
        },
      },
    ],
    base: './',
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          agenda: path.resolve(__dirname, 'agenda.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
