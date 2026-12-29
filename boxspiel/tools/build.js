import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
// GAME_SERVER: Adresse des Spielservers, wenn er nicht bei der Seite liegt. Leer heißt gleiche Adresse.
const out = process.argv[2] ?? 'dist', game = process.env.GAME_SERVER?.trim();
if (game && (!URL.canParse(game) || !/^https?:$/.test(new URL(game).protocol))) throw new Error('GAME_SERVER braucht eine Adresse wie https://game.example.com');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const src of ['index.html','manifest.webmanifest','style.css','arena.css','assets','vendor','js']) cpSync(src,out+'/'+src,{ recursive:true });

// Der Browser findet Module sonst erst Datei für Datei. Im Mobilfunk kostet jede Runde Wartezeit.
// Die Modelle der Insel (sculpts.js) sind groß und werden erst im Battle Royale gebraucht.
const modules = ['vendor/three.module.min.js', ...['js', 'js/brawl', 'js/royale'].flatMap(d => readdirSync(d).filter(f => f.endsWith('.js') && f !== 'sculpts.js').map(f => d + '/' + f))];
const links = modules.map(f => `  <link rel="modulepreload" href="${f}">\n`).join('');
const server = game ? `  <meta name="game-server" content="${new URL(game).origin}">\n` : '';
writeFileSync(out + '/index.html', readFileSync('index.html', 'utf8').replace('</head>', () => server + links + '</head>'));
