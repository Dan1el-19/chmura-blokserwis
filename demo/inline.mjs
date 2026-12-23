import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = new URL('./out/', import.meta.url);
const assets = readdirSync(new URL('assets/', out));
const read = (end) => assets.filter((name) => name.endsWith(end) && !name.includes('worker')).map((name) => readFileSync(new URL(`assets/${name}`, out), 'utf8')).join('\n');
const css = read('.css'), js = read('.js').replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
const html = `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><title>Chmura: podgląd animacji (dane testowe)</title>
<meta name="claude:search" content="Klikalny podgląd ruchu w interfejsie Chmury: przycisk plus, menu, okna, listy i przejścia między ekranami. Wszystkie pliki i wyceny są zmyślone, nic nie trafia na serwer.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>${css}</style></head>
<body><div id="app"></div><script type="module">${js}</script></body></html>`;
writeFileSync(new URL('./demo.html', import.meta.url), html);
console.log(assets, html.length);
