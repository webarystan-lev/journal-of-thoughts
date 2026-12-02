// Выгружает зашитые seed-записи из src/app/journal-entries.ts в JSON для `npx convex run entries:seed`.
// Использование: node scripts/export-seed.mjs > /tmp/seed.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import Module from 'node:module';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'src/app/journal-entries.ts');
const outPath = path.join(root, 'src/app/.journal-entries.seed.cjs');

const source = fs.readFileSync(sourcePath, 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
fs.writeFileSync(outPath, outputText);

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '@angular/core') {
    return {
      Injectable: () => () => {},
      signal: (initial) => ({ value: initial, set() {}, asReadonly() { return this; } }),
    };
  }
  if (request === '../environments/environment') {
    return { environment: { convexUrl: 'https://placeholder.convex.cloud' } };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const service = require(outPath);
const journalEntries = new service.JournalEntries();

const journals = ['short', 'long', 'ai', 'school-of-christ'];
const entries = [];
for (const journalId of journals) {
  for (const entry of journalEntries.getEntries(journalId)) {
    if (!entry.entry || !entry.entry.trim() || entry.entry.trim() === ' ') continue;
    entries.push({ journalId, date: entry.date.trim(), body: entry.entry });
  }
}

fs.unlinkSync(outPath);
console.log(JSON.stringify({ entries }));
