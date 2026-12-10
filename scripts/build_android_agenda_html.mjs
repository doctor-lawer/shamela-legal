import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function buildAndroidStandaloneAgenda() {
  const distAssetsDir = path.join(rootDir, 'dist', 'assets');
  let cssContent = '';

  if (fs.existsSync(distAssetsDir)) {
    const cssFiles = fs.readdirSync(distAssetsDir).filter(f => f.endsWith('.css'));
    if (cssFiles.length > 0) {
      cssContent = fs.readFileSync(path.join(distAssetsDir, cssFiles[0]), 'utf8');
    }
  }

  // Bundle StandaloneAgendaApp using IIFE so it runs cleanly even on Android file:// or content:// offline viewers
  const result = await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'agenda-main.tsx')],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020', 'chrome87'],
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  const jsCode = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

  // Embed minimal SVG favicon as data URI so the HTML file is 100% self-contained
  let iconDataUri = '';
  const svgPath = path.join(rootDir, 'public', 'agenda-icon.svg');
  if (fs.existsSync(svgPath)) {
    const svgRaw = fs.readFileSync(svgPath, 'utf8');
    iconDataUri = 'data:image/svg+xml;base64,' + Buffer.from(svgRaw, 'utf8').toString('base64');
  }

  const html = `<!doctype html>
<html lang="ar" dir="rtl" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
  <title>الأجندة القضائية المحمولة - نسخة الأندرويد المستقلة</title>
  <meta name="theme-color" content="#0b0c10" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  ${iconDataUri ? `<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />` : ''}
  <style>
    ${cssContent}
    body { font-family: system-ui, -apple-system, 'Cairo', Tahoma, Arial, sans-serif; }
  </style>
</head>
<body class="bg-[#0b0c10] text-[#e5e5e7] antialiased selection:bg-[#d4af37]/30 selection:text-[#ffd700]">
  <div id="root"></div>
  <script>${jsCode}</script>
</body>
</html>`;

  const outFileName = 'الأجندة_القضائية_للأندرويد.html';
  const targets = [
    path.join(rootDir, 'public', 'downloads', outFileName),
    path.join(rootDir, 'dist', 'downloads', outFileName),
  ];

  for (const target of targets) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, html, 'utf8');
  }

  console.log(`Android Standalone Agenda HTML built: ${targets[0]} (${Math.round(html.length / 1024)} KB)`);
}

buildAndroidStandaloneAgenda().catch(err => {
  console.error('Failed to build Android Standalone Agenda HTML:', err);
  process.exit(1);
});
