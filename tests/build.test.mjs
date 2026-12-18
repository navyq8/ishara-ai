import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, mkdtempSync, rmSync, cpSync, mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, sep} from 'node:path';

test('a clean build copies the lesson and its dependencies only', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'ishara-build-'));
  try {
    for (const name of ['LICENSE', 'build.mjs', 'web', 'node_modules/three/LICENSE',
                        'node_modules/three/build/three.module.min.js', 'node_modules/three/build/three.core.min.js']) {
      cpSync(name, join(cwd, name), {recursive:true});
    }
    mkdirSync(join(cwd, 'web/private'));
    execFileSync(process.execPath, ['build.mjs'], {cwd});
    const dist = join(cwd, 'dist');
    const names = readdirSync(dist, {recursive:true}).map(name => name.split(sep).join('/'));
    assert.ok(!names.some(name => /camera|recognition|private|\.json$/.test(name)));
    const html = readFileSync(join(dist,'index.html'), 'utf8');
    const code = readFileSync(join(dist, 'classroom.mjs'), 'utf8');
    for (const match of (html + code).matchAll(/(?:src=|href=|from )['"]\.\/([^'"]+)['"]/g)) {
      assert.ok(names.includes(match[1]), match[1]);
    }
    for (const [, id] of code.matchAll(/byId\('([^']+)'\)/g)) {
      assert.ok(html.includes('id="' + id + '"'), id);
    }
    assert.ok(names.includes('three/LICENSE'));
    assert.ok(names.includes('three/three.core.min.js'));
  } finally {
    rmSync(cwd, {recursive:true, force:true});
  }
});
