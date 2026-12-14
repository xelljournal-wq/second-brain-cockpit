#!/usr/bin/env python3
"""Сборка: app/index.html + модули → одна строка внутри main.js (каталог Obsidian ставит только main.js, manifest.json, styles.css)."""
import json, re, os, pathlib
R = pathlib.Path(__file__).parent
html = (R / 'src/app/index.html').read_text(encoding='utf-8')
html = re.sub(r'/\*@include ([\w.-]+)\*/', lambda m: (R / 'src/app' / m.group(1)).read_text(encoding='utf-8'), html)
main = (R / 'src/main.js').read_text(encoding='utf-8')
out = '/* Second Brain Cockpit — собрано build.py из src/. Исходники: src/main.js и src/app/ */\n' + 'const APP_HTML = ' + json.dumps(html, ensure_ascii=False) + ';\n' + main
(R / 'main.js').write_text(out, encoding='utf-8')
(R / 'styles.css').write_text((R / 'src/styles.css').read_text(encoding='utf-8'), encoding='utf-8')
print('main.js', len(out) // 1024, 'KB')
