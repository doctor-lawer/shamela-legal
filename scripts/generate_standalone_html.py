import os
import re
import subprocess

def build_standalone_html():
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    dist_dir = os.path.join(root_dir, 'dist')
    index_path = os.path.join(dist_dir, 'index.html')

    with open(index_path, 'r', encoding='utf-8') as f:
        html = f.read()

    css_files = [f for f in os.listdir(os.path.join(dist_dir, 'assets')) if f.endswith('.css')]
    if not css_files:
        print("Error: CSS files not found in dist/assets")
        return

    css_path = os.path.join(dist_dir, 'assets', css_files[0])
    with open(css_path, 'r', encoding='utf-8') as f:
        css_content = f.read()

    # Bundle src/main.tsx into a single self-contained IIFE script so no chunk imports fail
    bundled_js_path = os.path.join(dist_dir, 'assets', '_standalone_bundle.iife.js')
    subprocess.run(
        [
            'npx',
            'esbuild',
            os.path.join(root_dir, 'src', 'main.tsx'),
            '--bundle',
            '--minify',
            '--format=iife',
            '--platform=browser',
            '--target=es2020',
            '--jsx=automatic',
            '--loader:.css=empty',
            '--define:process.env.NODE_ENV="production"',
            f'--outfile={bundled_js_path}',
        ],
        check=True,
    )

    with open(bundled_js_path, 'r', encoding='utf-8') as f:
        js_content = f.read()
    os.remove(bundled_js_path)

    # Clean offline-file-notice and Vite module script/preload tags
    html = re.sub(r'<div id="offline-file-notice".*?</script>\s*</div>', '<div id="root"></div>', html, flags=re.DOTALL)
    html = re.sub(r'<link rel="modulepreload"[^>]*>', '', html)
    html = re.sub(r'<script id="vite-plugin-pwa:register-sw"[^>]*></script>', '', html)
    html = re.sub(r'<link rel="manifest"[^>]*>', '', html)

    # Inline CSS
    css_tag = f'<style>\n{css_content}\n</style>'
    html = re.sub(r'<link rel="stylesheet"[^>]*>', lambda _: css_tag, html)

    # Inline IIFE JS safely
    safe_js = js_content.replace('</script>', '<\\/script>')
    js_tag = f'<script>\n{safe_js}\n</script>'
    html = re.sub(r'<script type="module"[^>]*src="[^"]*"[^>]*></script>', lambda _: js_tag, html)

    out_path = os.path.join(dist_dir, 'المكتبة_القانونية_الشاملة_المباشرة.html')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html)

    public_downloads = os.path.join(root_dir, 'public', 'downloads')
    os.makedirs(public_downloads, exist_ok=True)
    with open(os.path.join(public_downloads, 'المكتبة_القانونية_الشاملة_المباشرة.html'), 'w', encoding='utf-8') as f:
        f.write(html)

    print(f"Standalone HTML generated: {out_path} ({len(html) // 1024} KB)")

if __name__ == '__main__':
    build_standalone_html()
