import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
for (const src of ['index.html','boxen.html','style.css','arena.css','assets','vendor','js']) cpSync(src,'dist/'+src,{ recursive:true });
