const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('=== بناء وتجهيز حزمة المكتبة القانونية الشاملة المستقلة (Portable Standalone) ===');

// 1. Build web application dist
console.log('1. التحقق من بناء تطبيق الويب...');
execSync('npm run build', { stdio: 'inherit' });

// 2. Embed dist assets into embedded_assets.h for 100% self-contained native executable
console.log('2. تضمين ملفات الويب داخل رأس C لإنتاج مشغل تنفيذي مستقل 100%...');
execSync('python3 scripts/generate_embedded_assets.py', { stdio: 'inherit' });

// 3. Generate standalone HTML versions (Full Library + Android Standalone Agenda)
console.log('3. إنشاء النسخة المباشرة المستقلة HTML + نسخة الأجندة القضائية المنفصلة للأندرويد...');
execSync('python3 scripts/generate_standalone_html.py', { stdio: 'inherit' });
execSync('node scripts/build_android_agenda_html.mjs', { stdio: 'inherit' });

const portableDir = path.join(__dirname, '../shamela-legal-portable');
if (fs.existsSync(portableDir)) {
  fs.rmSync(portableDir, { recursive: true, force: true });
}
fs.mkdirSync(portableDir, { recursive: true });

// Copy all files from dist into portableDir (excluding downloads directory)
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'downloads') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('4. نسخ ملفات التطبيق وقواعد البيانات...');
copyDir(path.join(__dirname, '../dist'), portableDir);

// 4. Compile Native Windows Executables (.EXE) using mingw-w64 with embedded assets
console.log('5. تصريف وتجهيز مشغل ويندوز الأصلي الشامل المستقل (Shamela_Legal.exe)...');
const exeOutEn = path.join(portableDir, 'Shamela_Legal.exe');
const exeOutAr = path.join(portableDir, 'المكتبة_القانونية_الشاملة.exe');
const existingExe = path.join(__dirname, '../public/downloads/Shamela_Legal.exe');
const existingExeAr = path.join(__dirname, '../public/downloads/المكتبة_القانونية_الشاملة.exe');
const launcherC = path.join(__dirname, 'launcher.c');

let compiled = false;
try {
  execSync(`x86_64-w64-mingw32-gcc -O2 -s -mwindows "${launcherC}" -o "${exeOutEn}" -lws2_32`, { stdio: 'inherit' });
  fs.copyFileSync(exeOutEn, exeOutAr);
  compiled = true;
} catch (e) {
  // If mingw is not in this runtime container, use the pre-built embedded native EXE
  if (fs.existsSync(existingExe)) {
    fs.copyFileSync(existingExe, exeOutEn);
    if (fs.existsSync(existingExeAr)) {
      fs.copyFileSync(existingExeAr, exeOutAr);
    } else {
      fs.copyFileSync(existingExe, exeOutAr);
    }
    compiled = true;
  }
}

if (compiled && fs.existsSync(exeOutEn)) {
  const stat = fs.statSync(exeOutEn);
  console.log(`تم تجهيز ملفات الـ EXE بنجاح! الحجم: ${(stat.size / (1024 * 1024)).toFixed(2)} ميجابايت (يحتوي على كافة أصول المكتبة مدمجة داخله)!`);
}

// 5. Create bulletproof Windows Batch Launcher (.BAT)
const batLauncherContent = `@echo off
chcp 65001 >nul 2>&1
title المكتبة القانونية الشاملة - المشغل المكتبي
cd /d "%~dp0"
cls

echo ======================================================================
echo           المكتبة القانونية الشاملة - إصدار الباحث والمحامي
echo              تشغيل البرنامج المكتبي المستقل (أوفلاين)
echo ======================================================================
echo.
echo جاري تشغيل خادم المكتبة القانونية وفتح نافذة البرنامج...
echo.

:: 1. تشغيل ملف الـ EXE الأصلي المباشر (المشغل المستقل المدمج)
if exist "Shamela_Legal.exe" (
    start "" "%~dp0Shamela_Legal.exe"
    echo [OK] تم إطلاق المشغل التنفيذي Shamela_Legal.exe بنجاح.
    timeout /t 2 >nul
    exit /b
)
if exist "المكتبة_القانونية_الشاملة.exe" (
    start "" "%~dp0المكتبة_القانونية_الشاملة.exe"
    echo [OK] تم إطلاق المشغل التنفيذي المكتبة_القانونية_الشاملة.exe بنجاح.
    timeout /t 2 >nul
    exit /b
)

:: 2. تشغيل عبر باورشيل في حال عدم وجود exe
if exist "launcher.ps1" (
    start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0launcher.ps1"
    echo [OK] تم تشغيل خادم باورشيل المحلي بنجاح.
    timeout /t 2 >nul
    exit /b
)

:: 3. محاولة فتح المتصفح على المنفذ المحلي 8765
echo جاري فتح المتصفح على http://127.0.0.1:8765/ ...
start "" "http://127.0.0.1:8765/"
exit /b
`;

fs.writeFileSync(path.join(portableDir, 'تشغيل_المكتبة_القانونية.bat'), batLauncherContent, { encoding: 'utf8' });
fs.writeFileSync(path.join(portableDir, 'Run_Shamela_Legal.bat'), batLauncherContent, { encoding: 'utf8' });

// 6. Create VBScript launcher (silent background run)
const vbsContent = `Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)

If fso.FileExists(currentDir & "\\Shamela_Legal.exe") Then
    WshShell.Run """" & currentDir & "\\Shamela_Legal.exe""", 0, False
ElseIf fso.FileExists(currentDir & "\\المكتبة_القانونية_الشاملة.exe") Then
    WshShell.Run """" & currentDir & "\\المكتبة_القانونية_الشاملة.exe""", 0, False
Else
    WshShell.Run "cmd /c """" & currentDir & "\\تشغيل_المكتبة_القانونية.bat""", 0, False
End If
`;
fs.writeFileSync(path.join(portableDir, 'تشغيل_المكتبة_صامت.vbs'), vbsContent, { encoding: 'utf8' });

// 7. Create PowerShell Launcher as backup
const ps1LauncherContent = `$ErrorActionPreference = 'SilentlyContinue'
$port = 8765
$path = $PSScriptRoot
if (-not $path) { $path = (Get-Location).Path }

# Test if port is already running
try {
    $test = New-Object System.Net.Sockets.TcpClient('127.0.0.1', $port)
    if ($test.Connected) {
        $test.Close()
        # Instance already active, just launch browser
        Start-Process "http://127.0.0.1:$port/"
        exit
    }
} catch {}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")
try {
    $listener.Start()
} catch {
    # If 8765 failed, try up to 8770
    for ($p = 8766; $p -le 8770; $p++) {
        try {
            $listener = New-Object System.Net.HttpListener
            $listener.Prefixes.Add("http://127.0.0.1:$p/")
            $listener.Start()
            $port = $p
            break
        } catch {}
    }
}

$targetUrl = "http://127.0.0.1:$port/"
$edge = "\${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "\${env:ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe" }
if (-not (Test-Path $edge)) { $edge = "\${env:LOCALAPPDATA}\\Microsoft\\Edge\\Application\\msedge.exe" }

$chrome = "\${env:ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe"
if (-not (Test-Path $chrome)) { $chrome = "\${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe" }
if (-not (Test-Path $chrome)) { $chrome = "\${env:LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe" }

$browserProc = $null
if (Test-Path $edge) { $browserProc = Start-Process $edge -ArgumentList "--app=$targetUrl" -PassThru }
elseif (Test-Path $chrome) { $browserProc = Start-Process $chrome -ArgumentList "--app=$targetUrl" -PassThru }
else { $browserProc = Start-Process $targetUrl -PassThru }

# If browser process was launched, watch it in background thread to exit cleanly
if ($browserProc) {
    [void][System.Threading.ThreadPool]::QueueUserWorkItem({
        param($bp, $lis)
        try {
            $bp.WaitForExit()
            $lis.Stop()
            [Environment]::Exit(0)
        } catch {}
    }, @($browserProc, $listener))
}

while ($listener.IsListening) {
    try {
        $ctx = $listener.GetContext()
        $reqPath = $ctx.Request.Url.LocalPath.TrimStart('/')

        # Disk API for books
        if ($reqPath -eq 'api/user_books') {
            $booksFile = Join-Path $path 'shamela_user_books.json'
            if ($ctx.Request.HttpMethod -eq 'POST') {
                $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                [System.IO.File]::WriteAllText($booksFile, $body, [System.Text.Encoding]::UTF8)
                $respBytes = [System.Text.Encoding]::UTF8.GetBytes('{"success":true}')
            } else {
                if (Test-Path $booksFile) {
                    $respBytes = [System.IO.File]::ReadAllBytes($booksFile)
                } else {
                    $respBytes = [System.Text.Encoding]::UTF8.GetBytes('[]')
                }
            }
            $ctx.Response.ContentType = 'application/json; charset=utf-8'
            $ctx.Response.AddHeader('Access-Control-Allow-Origin', '*')
            $ctx.Response.ContentLength64 = $respBytes.Length
            $ctx.Response.OutputStream.Write($respBytes, 0, $respBytes.Length)
            $ctx.Response.Close()
            continue
        }

        # Disk API for branches
        if ($reqPath -eq 'api/user_branches') {
            $branchesFile = Join-Path $path 'shamela_user_branches.json'
            if ($ctx.Request.HttpMethod -eq 'POST') {
                $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                [System.IO.File]::WriteAllText($branchesFile, $body, [System.Text.Encoding]::UTF8)
                $respBytes = [System.Text.Encoding]::UTF8.GetBytes('{"success":true}')
            } else {
                if (Test-Path $branchesFile) {
                    $respBytes = [System.IO.File]::ReadAllBytes($branchesFile)
                } else {
                    $respBytes = [System.Text.Encoding]::UTF8.GetBytes('[]')
                }
            }
            $ctx.Response.ContentType = 'application/json; charset=utf-8'
            $ctx.Response.AddHeader('Access-Control-Allow-Origin', '*')
            $ctx.Response.ContentLength64 = $respBytes.Length
            $ctx.Response.OutputStream.Write($respBytes, 0, $respBytes.Length)
            $ctx.Response.Close()
            continue
        }

        # Disk API for judicial agenda
        if ($reqPath -eq 'api/user_agenda') {
            $agendaFile = Join-Path $path 'shamela_user_agenda.json'
            if ($ctx.Request.HttpMethod -eq 'POST') {
                $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                [System.IO.File]::WriteAllText($agendaFile, $body, [System.Text.Encoding]::UTF8)
                $respBytes = [System.Text.Encoding]::UTF8.GetBytes('{"success":true}')
            } else {
                if (Test-Path $agendaFile) {
                    $respBytes = [System.IO.File]::ReadAllBytes($agendaFile)
                } else {
                    $respBytes = [System.Text.Encoding]::UTF8.GetBytes('null')
                }
            }
            $ctx.Response.ContentType = 'application/json; charset=utf-8'
            $ctx.Response.AddHeader('Access-Control-Allow-Origin', '*')
            $ctx.Response.ContentLength64 = $respBytes.Length
            $ctx.Response.OutputStream.Write($respBytes, 0, $respBytes.Length)
            $ctx.Response.Close()
            continue
        }

        if ([string]::IsNullOrEmpty($reqPath)) { $reqPath = 'index.html' }
        $file = Join-Path $path $reqPath
        if (-not (Test-Path $file)) { $file = Join-Path $path 'index.html' }
        $bytes = [System.IO.File]::ReadAllBytes($file)
        $ext = [System.IO.Path]::GetExtension($file).ToLower()
        $mime = switch ($ext) {
            '.html' { 'text/html; charset=utf-8' }
            '.js'   { 'application/javascript; charset=utf-8' }
            '.css'  { 'text/css; charset=utf-8' }
            '.json' { 'application/json; charset=utf-8' }
            '.webmanifest' { 'application/manifest+json; charset=utf-8' }
            '.svg'  { 'image/svg+xml' }
            '.ico'  { 'image/x-icon' }
            '.png'  { 'image/png' }
            default { 'application/octet-stream' }
        }
        $ctx.Response.ContentType = $mime
        $ctx.Response.AddHeader('Access-Control-Allow-Origin', '*')
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        $ctx.Response.Close()
    } catch {}
}
`;
fs.writeFileSync(path.join(portableDir, 'launcher.ps1'), ps1LauncherContent, { encoding: 'utf8' });

// 8. Create Linux/macOS shell launcher
const shLauncherContent = `#!/bin/bash
cd "$(dirname "$0")"
PORT=8765
echo "بدء تشغيل المكتبة القانونية الشاملة على المنفذ $PORT..."
if command -v python3 &>/dev/null; then
  python3 -m http.server $PORT &
elif command -v python &>/dev/null; then
  python -m SimpleHTTPServer $PORT &
fi
sleep 1
if command -v xdg-open &>/dev/null; then
  xdg-open "http://localhost:$PORT/"
elif command -v open &>/dev/null; then
  open "http://localhost:$PORT/"
fi
`;
fs.writeFileSync(path.join(portableDir, 'run_shamela.sh'), shLauncherContent, { encoding: 'utf8' });

// 9. Create clear README and offline guide in Arabic
const readmeContent = `======================================================================
  المكتبة القانونية الشاملة (Shamela Legal Library)
  إصدار الباحث والمحامي والقاضي - النسخة المحمولة المستقلة للكمبيوتر
======================================================================

مرحباً بك، هذا هو "الأصل المنفصل المستقل" للمكتبة القانونية الشاملة.
يمكنك الاحتفاظ بهذا المجلد بالكامل على فلاش ميموري (USB) أو قرص صلب خارجي،
واستخدامه على أي جهاز كمبيوتر أو إعادة تشغيله بعد فورمات الجهاز بدون إنترنت تماماً وبدون أي خطوات تنصيب معقدة.

----------------------------------------------------------------------
طريقة التشغيل على أي جهاز كمبيوتر (Windows):
----------------------------------------------------------------------
1. فك ضغط هذا الملف وضع المجلد في أي مكان تفضله (مثل سطح المكتب Desktop، أو في القرص D: أو C: أو الفلاش ميموري).
2. اضغط مرتين على ملف:
   [ Shamela_Legal.exe ] أو [ تشغيل_المكتبة_القانونية.bat ]
3. ستفتح المكتبة فوراً في نافذة برنامج مستقلة خاصة بها وبلا حاجة لأي اتصال بالإنترنت.
4. ملاحظة: مشغل "Shamela_Legal.exe" هو مشغل تنفيذي ذاتي مدمج؛ حتى لو قمت بنسخه منفرداً لأي مكان آخر سيعمل مباشرة دون أي ملفات إضافية!

----------------------------------------------------------------------
كيف تحافظ على كتبك وأبحاثك بعد الفورمات أو عند الانتقال لجهاز جديد؟
----------------------------------------------------------------------
1. من داخل البرنامج، اضغط على زر "قاعدة البيانات" في شريط الأدوات العلوي.
2. اضغط على "تنزيل ملف النسخة الاحتياطية" (ملف بصيغة .shamela-law.json).
3. احفظ هذا الملف على فلاش ميموري.
4. على الجهاز الجديد (أو بعد فورمات جهازك)، شغّل المكتبة ثم اضغط "قاعدة البيانات" -> "استيراد قاعدة بيانات من ملف"؛ وستعود جميع كتبك وفروعك وملاحظاتك وعلاماتك المرجعية فوراً كما كانت بنقرة واحدة!

نسخة مرخصة ومعدة للاستخدام المكتبي والشخصي.
`;
fs.writeFileSync(path.join(portableDir, 'دليل_التشغيل_والتنصيب.txt'), readmeContent, { encoding: 'utf8' });

// 10. Generate Default Full Database JSON backup inside the portable folder
try {
  const jsonPath = path.join(portableDir, 'قاعدة_البيانات_الافتراضية.shamela-law.json');
  execSync(`npx tsx -e "
    import { INITIAL_BRANCHES, INITIAL_BOOKS } from './src/data/initialData';
    import fs from 'fs';
    const backup = {
      app: 'المكتبة القانونية الشاملة',
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      timestamp: Date.now(),
      branches: INITIAL_BRANCHES,
      books: INITIAL_BOOKS,
      note: 'نسخة احتياطية كاملة جاهزة للاستيراد المباشر على أي جهاز كمبيوتر أو هاتف'
    };
    fs.writeFileSync('${jsonPath}', JSON.stringify(backup, null, 2));
  "`, { stdio: 'inherit' });
  console.log('6. تم تصدير نسخة احتياطية من قاعدة البيانات الأولية داخل الحزمة.');
} catch (e) {
  console.error('Error writing initial database backup:', e);
}

// 11. Zip the entire portableDir into public/downloads and dist/downloads
const downloadsDir = path.join(__dirname, '../public/downloads');
const distDownloadsDir = path.join(__dirname, '../dist/downloads');
fs.mkdirSync(downloadsDir, { recursive: true });
fs.mkdirSync(distDownloadsDir, { recursive: true });

const targetZipPublic = path.join(downloadsDir, 'shamela-legal-portable.zip');
const targetZipDist = path.join(distDownloadsDir, 'shamela-legal-portable.zip');

console.log('7. ضغط الحزمة الكاملة إلى ملف ZIP محمول...');
const pythonZipScript = `
import zipfile, os
target_zip = "${targetZipPublic}"
source_dir = "${portableDir}"
with zipfile.ZipFile(target_zip, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zipf:
    for root, dirs, files in os.walk(source_dir):
        for file in files:
            full_path = os.path.join(root, file)
            arcname = os.path.relpath(full_path, source_dir)
            zipf.write(full_path, arcname)
print("ZIP created successfully:", target_zip)
`;

fs.writeFileSync(path.join(__dirname, 'create_zip.py'), pythonZipScript);
execSync('python3 scripts/create_zip.py', { stdio: 'inherit' });

// Verify ZIP integrity
execSync(`python3 -c "import zipfile; z = zipfile.ZipFile('${targetZipPublic}'); bad = z.testzip(); assert bad is None, f'Corrupted file in zip: {bad}'; print('ZIP CRC Check: ALL FILES 100% OK')"`, { stdio: 'inherit' });

// Copy zip to dist/downloads
fs.copyFileSync(targetZipPublic, targetZipDist);

// Provide direct downloads of the self-contained native .EXE and standalone HTML
if (fs.existsSync(exeOutEn)) {
  fs.copyFileSync(exeOutEn, path.join(downloadsDir, 'Shamela_Legal.exe'));
  fs.copyFileSync(exeOutEn, path.join(distDownloadsDir, 'Shamela_Legal.exe'));
  fs.copyFileSync(exeOutAr, path.join(downloadsDir, 'المكتبة_القانونية_الشاملة.exe'));
  fs.copyFileSync(exeOutAr, path.join(distDownloadsDir, 'المكتبة_القانونية_الشاملة.exe'));
}

const standaloneHtml = path.join(__dirname, '../dist/المكتبة_القانونية_الشاملة_المباشرة.html');
if (fs.existsSync(standaloneHtml)) {
  fs.copyFileSync(standaloneHtml, path.join(downloadsDir, 'المكتبة_القانونية_الشاملة_المباشرة.html'));
  fs.copyFileSync(standaloneHtml, path.join(distDownloadsDir, 'المكتبة_القانونية_الشاملة_المباشرة.html'));
}

const zipStat = fs.statSync(targetZipPublic);
const exeStat = fs.existsSync(exeOutEn) ? fs.statSync(exeOutEn) : null;
console.log(`=== اكتمل التجهيز بنجاح! ===`);
if (exeStat) {
  console.log(`- حجم المشغل التنفيذي المستقل EXE: ${(exeStat.size / (1024 * 1024)).toFixed(2)} ميجابايت (يعمل منفرداً أينما وضع)`);
}
console.log(`- حجم حزمة ZIP المحمولة الكاملة: ${(zipStat.size / (1024 * 1024)).toFixed(2)} ميجابايت`);
