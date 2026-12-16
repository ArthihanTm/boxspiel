// Für den statischen Start ohne npm und ohne externe Netzwerkanfragen.
import { copyFileSync, mkdirSync } from 'node:fs';

const files = {
  'three/build/three.module.min.js': 'three.module.min.js',
  'three/LICENSE': 'three.LICENSE.txt',
  '@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2': 'fredoka.woff2',
  '@fontsource-variable/fredoka/LICENSE': 'fredoka.LICENSE.txt',
  '@fontsource/titan-one/files/titan-one-latin-400-normal.woff2': 'titan.woff2',
  '@fontsource/titan-one/LICENSE': 'titan.LICENSE.txt',
};
mkdirSync('vendor', { recursive: true });
for (const [src, name] of Object.entries(files)) copyFileSync('node_modules/' + src, 'vendor/' + name);
