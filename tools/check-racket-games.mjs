import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

for (const dir of ['src/racket-games/shared', 'src/racket-games/table-tennis', 'src/racket-games/tennis']) {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.test.ts'))) {
    const result = spawnSync(process.execPath, [`${dir}/${file}`], { stdio: 'inherit' });
    assert.equal(result.status, 0, `${dir}/${file}`);
  }
}

for (const [dir, files, prefix] of [
  ['src/racket-games/table-tennis', ['table-tennis-settings.ts', 'table-tennis-progression.ts'], 'air.racket.tabletennis.'],
  ['src/racket-games/tennis', ['tennis-settings.ts', 'tennis-progression.ts'], 'air.racket.tennis.'],
]) {
  for (const file of files) {
    const source = readFileSync(`${dir}/${file}`, 'utf8');
    assert.ok(source.includes(prefix), `${file} uses isolated namespace ${prefix}`);
    assert.ok(!source.includes('moon.tabletennis.'), `${file} does not touch legacy storage`);
  }
  for (const file of readdirSync(dir).filter((f) => /\.(ts|tsx)$/.test(f))) {
    const source = readFileSync(`${dir}/${file}`, 'utf8');
    assert.ok(!source.includes("from '../../table-tennis-"), `V2 import escaped into legacy: ${dir}/${file}`);
  }
}
console.log('Racket Games: shared contract, Table Tennis V2 and Lawn Tennis rules pass; imports and storage are isolated.');
