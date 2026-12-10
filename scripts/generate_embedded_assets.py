import os
import sys

def main():
    dist_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '../dist'))
    output_h = os.path.abspath(os.path.join(os.path.dirname(__file__), 'embedded_assets.h'))
    
    files_to_embed = []
    for root, dirs, files in os.walk(dist_dir):
        if 'downloads' in root:
            continue
        for f in sorted(files):
            full_path = os.path.join(root, f)
            rel_path = '/' + os.path.relpath(full_path, dist_dir).replace('\\', '/')
            files_to_embed.append((rel_path, full_path))

    print(f"Embedding {len(files_to_embed)} files into {output_h}...")

    mime_types = {
        '.html': 'text/html; charset=utf-8',
        '.htm': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.ico': 'image/x-icon',
        '.woff2': 'font/woff2',
        '.woff': 'font/woff',
        '.ttf': 'font/ttf',
    }

    with open(output_h, 'w', encoding='utf-8') as out:
        out.write('#ifndef EMBEDDED_ASSETS_H\n')
        out.write('#define EMBEDDED_ASSETS_H\n\n')
        out.write('#include <stddef.h>\n\n')
        out.write('typedef struct {\n')
        out.write('    const char *path;\n')
        out.write('    const char *mime;\n')
        out.write('    const unsigned char *data;\n')
        out.write('    size_t size;\n')
        out.write('} EmbeddedFile;\n\n')

        file_entries = []
        for i, (rel_path, full_path) in enumerate(files_to_embed):
            var_name = f"embedded_data_{i}"
            with open(full_path, 'rb') as f:
                content = f.read()
            
            ext = os.path.splitext(rel_path)[1].lower()
            mime = mime_types.get(ext, 'application/octet-stream')
            
            out.write(f'static const unsigned char {var_name}[{len(content)}] = {{\n')
            # Write bytes in chunks of 32
            chunk_size = 32
            for offset in range(0, len(content), chunk_size):
                chunk = content[offset:offset+chunk_size]
                out.write('    ' + ','.join(f'{b}' for b in chunk) + ',\n')
            out.write('};\n\n')

            file_entries.append((rel_path, mime, var_name, len(content)))

        out.write(f'static const EmbeddedFile g_embeddedFiles[{len(file_entries)}] = {{\n')
        for rel_path, mime, var_name, size in file_entries:
            out.write(f'    {{ "{rel_path}", "{mime}", {var_name}, {size} }},\n')
        out.write('};\n\n')
        out.write(f'static const size_t g_embeddedFileCount = {len(file_entries)};\n\n')
        out.write('#endif // EMBEDDED_ASSETS_H\n')

    print(f"Generated {output_h} successfully ({len(file_entries)} files).")

if __name__ == '__main__':
    main()
