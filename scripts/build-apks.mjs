import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const distDir = path.join(rootDir, 'dist');
const tempRoot = path.join(rootDir, 'build-android-temp');
const androidDir = path.join(rootDir, 'android');
const capConfigPath = path.join(rootDir, 'capacitor.config.json');
const downloadsDir = path.join(rootDir, 'public', 'downloads');
const distDownloadsDir = path.join(rootDir, 'dist', 'downloads');

const originalCapConfig = fs.existsSync(capConfigPath)
  ? fs.readFileSync(capConfigPath, 'utf8')
  : null;

function copyWebAssets(src, dest, isAgendaApp = false) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'downloads') continue;
    if (entry.name === 'المكتبة_القانونية_الشاملة_المباشرة.html') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyWebAssets(srcPath, destPath, isAgendaApp);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
  if (isAgendaApp) {
    const agendaEntry = path.join(src, 'agenda.html');
    if (fs.existsSync(agendaEntry)) {
      fs.copyFileSync(agendaEntry, path.join(dest, 'index.html'));
    }
  }
}

async function applyAndroidIcons(iconSrcPath) {
  if (!fs.existsSync(iconSrcPath)) return;
  const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
  const densities = [
    { dir: 'mipmap-mdpi', size: 48, fgSize: 108 },
    { dir: 'mipmap-hdpi', size: 72, fgSize: 162 },
    { dir: 'mipmap-xhdpi', size: 96, fgSize: 216 },
    { dir: 'mipmap-xxhdpi', size: 144, fgSize: 324 },
    { dir: 'mipmap-xxxhdpi', size: 192, fgSize: 432 },
  ];

  for (const { dir, size, fgSize } of densities) {
    const targetDir = path.join(resDir, dir);
    if (!fs.existsSync(targetDir)) continue;

    await sharp(iconSrcPath)
      .resize(size, size)
      .png()
      .toFile(path.join(targetDir, 'ic_launcher.png'));

    await sharp(iconSrcPath)
      .resize(size, size)
      .png()
      .toFile(path.join(targetDir, 'ic_launcher_round.png'));

    const fgInner = Math.round(fgSize * 0.66);
    const pad = Math.floor((fgSize - fgInner) / 2);
    await sharp(iconSrcPath)
      .resize(fgInner, fgInner)
      .extend({
        top: pad,
        bottom: fgSize - fgInner - pad,
        left: pad,
        right: fgSize - fgInner - pad,
        background: { r: 11, g: 12, b: 16, alpha: 1 },
      })
      .png()
      .toFile(path.join(targetDir, 'ic_launcher_foreground.png'));
  }
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

function updateAndroidStrings(appName) {
  const stringsPath = path.join(androidDir, 'app', 'src', 'main', 'res', 'values', 'strings.xml');
  if (!fs.existsSync(stringsPath)) return;
  let xml = fs.readFileSync(stringsPath, 'utf8');
  const escaped = escapeXml(appName);
  xml = xml.replace(/<string name="app_name">[^<]*<\/string>/, `<string name="app_name">${escaped}</string>`);
  xml = xml.replace(/<string name="title_activity_main">[^<]*<\/string>/, `<string name="title_activity_main">${escaped}</string>`);
  fs.writeFileSync(stringsPath, xml, 'utf8');
}

async function buildSingleApk({ appId, appName, webDirName, iconPath, outputFileNames, isAgenda }) {
  console.log(`\n=== بناء حزمة Android APK: ${appName} (${appId}) ===`);

  const webDir = path.join(tempRoot, webDirName);
  fs.rmSync(webDir, { recursive: true, force: true });
  copyWebAssets(distDir, webDir, isAgenda);

  const capConfig = {
    appId,
    appName,
    webDir: path.relative(rootDir, webDir).replace(/\\/g, '/'),
    server: {
      androidScheme: 'https',
    },
    android: {
      allowMixedContent: true,
    },
  };
  fs.writeFileSync(capConfigPath, JSON.stringify(capConfig, null, 2), 'utf8');

  fs.rmSync(androidDir, { recursive: true, force: true });
  execSync('npx cap add android', { cwd: rootDir, stdio: 'inherit' });

  await applyAndroidIcons(iconPath);
  updateAndroidStrings(appName);

  execSync('npx cap sync android', { cwd: rootDir, stdio: 'inherit' });

  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  if (process.platform !== 'win32') {
    fs.chmodSync(path.join(androidDir, 'gradlew'), 0o755);
  }
  execSync(`${gradlew} assembleDebug --no-daemon`, { cwd: androidDir, stdio: 'inherit' });

  const builtApk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (!fs.existsSync(builtApk)) {
    throw new Error(`APK output missing at ${builtApk}`);
  }

  fs.mkdirSync(downloadsDir, { recursive: true });
  fs.mkdirSync(distDownloadsDir, { recursive: true });

  for (const outName of outputFileNames) {
    fs.copyFileSync(builtApk, path.join(downloadsDir, outName));
    fs.copyFileSync(builtApk, path.join(distDownloadsDir, outName));
    const sizeMb = (fs.statSync(builtApk).size / (1024 * 1024)).toFixed(2);
    console.log(`APK جاهز: ${outName} (${sizeMb} MB)`);
  }
}

async function main() {
  if (!fs.existsSync(path.join(distDir, 'index.html')) || !fs.existsSync(path.join(distDir, 'agenda.html'))) {
    console.log('Building Vite dist first...');
    execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });
  }

  fs.rmSync(tempRoot, { recursive: true, force: true });
  fs.mkdirSync(tempRoot, { recursive: true });

  try {
    await buildSingleApk({
      appId: 'com.shamela.legallibrary',
      appName: 'المكتبة القانونية الشاملة',
      webDirName: 'library-web',
      iconPath: path.join(rootDir, 'public', 'pwa-512x512.png'),
      outputFileNames: ['Shamela_Legal.apk'],
      isAgenda: false,
    });

    await buildSingleApk({
      appId: 'com.shamela.judicialagenda',
      appName: 'الأجندة القضائية',
      webDirName: 'agenda-web',
      iconPath: path.join(rootDir, 'public', 'agenda-512x512.png'),
      outputFileNames: ['Judicial_Agenda.apk'],
      isAgenda: true,
    });
  } finally {
    fs.rmSync(androidDir, { recursive: true, force: true });
    fs.rmSync(tempRoot, { recursive: true, force: true });
    if (originalCapConfig !== null) {
      fs.writeFileSync(capConfigPath, originalCapConfig, 'utf8');
    }
  }

  console.log('\n=== اكتمل بناء تطبيقات Android APK بنجاح! ===');
}

main().catch((err) => {
  console.error('APK Build Failed:', err);
  process.exit(1);
});
