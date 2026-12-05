// Builds the single Code.gs file that runs in Google Apps Script
// from the separate files in apps-script/ (in the order listed in .clasp.json.example).
//
//   node scripts/build-apps-script.mjs [outputFolder]     (default: build/apps-script)
//
// The live project keeps everything in ONE file, Code.gs. This script recreates
// that file exactly, so a push only changes what was really changed in apps-script/.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const out = process.argv[2] || 'build/apps-script';
const order = JSON.parse(readFileSync('.clasp.json.example', 'utf8')).filePushOrder;
const names = order.map((f) => basename(f, '.gs'));
const line = '// ' + '='.repeat(64);

const header =
  `// POS backend - ALL FILES IN ONE (${names.join(', ')})\n` +
  '// Paste this as the ONLY .gs file in your Apps Script project (delete the other .gs files).\n\n';

const sections = order.map((file, i) => {
  const code = readFileSync(file, 'utf8').replace(/\s+$/, '');
  return `${line}\n// ${names[i]}.gs\n${line}\n${code}`;
});

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'Code.gs'), header + sections.join('\n\n'));
console.log(`Built ${join(out, 'Code.gs')} from ${order.length} files.`);
