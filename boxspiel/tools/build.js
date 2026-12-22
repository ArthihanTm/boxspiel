import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist', { recursive: true });
for (const src of ['index.html','manifest.webmanifest','style.css','arena.css','assets','vendor','js']) cpSync(src,'dist/'+src,{ recursive:true });

// Der Browser findet Module sonst erst Datei für Datei. Im Mobilfunk kostet jede Runde Wartezeit.
// Die Modelle der Insel (sculpts.js) sind groß und werden erst im Battle Royale gebraucht.
const modules = ['vendor/three.module.min.js', ...['js', 'js/brawl', 'js/royale'].flatMap(d => readdirSync(d).filter(f => f.endsWith('.js') && f !== 'sculpts.js').map(f => d + '/' + f))];
const links = modules.map(f => `  <link rel="modulepreload" href="${f}">\n`).join('');
writeFileSync('dist/index.html', readFileSync('index.html', 'utf8').replace('</head>', () => links + '</head>'));
