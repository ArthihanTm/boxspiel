import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist', { recursive: true });
for (const src of ['index.html','style.css','arena.css','assets','vendor','js']) cpSync(src,'dist/'+src,{ recursive:true });
