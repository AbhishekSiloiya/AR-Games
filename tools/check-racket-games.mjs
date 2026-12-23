import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir = 'src/racket-games/table-tennis';
for (const file of readdirSync(dir).filter(f => f.endsWith('.test.ts'))) {
  const result = spawnSync(process.execPath, [`${dir}/${file}`], { stdio: 'inherit' });
  assert.equal(result.status, 0, file);
}
for (const file of ['table-tennis-settings.ts', 'table-tennis-progression.ts']) {
  const source = readFileSync(`${dir}/${file}`, 'utf8');
  assert.ok(source.includes('air.racket.tabletennis.'));
  assert.ok(!source.includes('moon.tabletennis.'));
}
for (const file of readdirSync(dir).filter(f => /\.(ts|tsx)$/.test(f))) {
  const source = readFileSync(`${dir}/${file}`, 'utf8');
  assert.ok(!source.includes("from '../../table-tennis-"), `V2 import escaped into legacy: ${file}`);
}
console.log('Racket Games: copied rules pass; V2 imports and storage are isolated.');
