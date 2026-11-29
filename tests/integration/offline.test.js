'use strict';
// T-I8 (PLAN 9.4): the whole server and pipeline import only Node stdlib
// modules and relative project modules. Zero dependencies, by construction.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOTS = [
  path.join(__dirname, '..', '..', 'src'),
  path.join(__dirname, '..', '..', 'server'),
  path.join(__dirname, '..', '..', 'eval')
];

function listJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listJs(p));
    else if (entry.name.endsWith('.js')) out.push(p);
  }
  return out;
}

test('T-I8: no non-stdlib imports anywhere in src, server, or eval', () => {
  const files = ROOTS.flatMap(listJs);
  assert.ok(files.length >= 15, 'expected the full source tree, got ' + files.length + ' files');
  const offenders = [];
  const requirePattern = /require\(\s*'([^']+)'\s*\)/g;
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = requirePattern.exec(text)) !== null) {
      const spec = m[1];
      const isRelative = spec.startsWith('./') || spec.startsWith('../');
      const isStdlib = spec.startsWith('node:');
      if (!isRelative && !isStdlib) offenders.push(file + ' imports ' + spec);
    }
  }
  assert.deepStrictEqual(offenders, []);
});

test('T-I8: package.json declares zero dependencies', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'));
  assert.deepStrictEqual(pkg.dependencies || {}, {});
  assert.deepStrictEqual(pkg.devDependencies || {}, {});
});
