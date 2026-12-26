// 「成績の記録を消す」が、会員の同期で元に戻らないことのテスト（record-sync.js を模擬の通信で動かす）
// 使い方: node --test tests/record-reset.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const KEY = 'vocalTrainer_v1';

const makeApp = ({ local, reply, duringFetch }) => {
  const data = new Map([[KEY, JSON.stringify(local)]]);
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const applied = [];
  const ctx = vm.createContext({
    localStorage: storage, sessionStorage: storage, console, setTimeout: () => 0, clearTimeout() {}, location: { reload() {} },
    document: { addEventListener() {} }, applyRecordReset: (v) => applied.push(v),
    fetch: async () => { duringFetch?.(storage); return { ok: true, status: 200, json: async () => ({ changed: true, value: reply }) }; },
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'record-sync.js'), 'utf8'), ctx);
  return { sync: () => vm.runInContext('syncRecord()', ctx), saved: () => JSON.parse(data.get(KEY)), applied };
};
const old = { mtime: 100, best: { 'match:0': { stars: 3 } } };
const cleared = { mtime: 200, best: {}, resetAt: 200, since: 200 };

test('返事を待つ間に消したら、消す前の記録で上書きしない', async () => {
  const app = makeApp({ local: old, reply: { ...old, best: { 'match:0': { stars: 3 }, 'long:0': { stars: 1 } } }, duringFetch: (s) => s.setItem(KEY, JSON.stringify(cleared)) });
  await app.sync();
  assert.deepEqual(app.saved(), cleared);
  assert.equal(app.applied.length, 0);
});
test('ほかの端末で消していたら、開いている画面の成績も空にする', async () => {
  const app = makeApp({ local: old, reply: cleared });
  await app.sync();
  assert.deepEqual(app.saved(), cleared);
  assert.equal(app.applied.length, 1);
});
test('消していないときの同期は今までどおり', async () => {
  const reply = { ...old, best: { ...old.best, 'long:0': { stars: 1 } } };
  const app = makeApp({ local: old, reply });
  await app.sync();
  assert.deepEqual(app.saved(), reply);
  assert.equal(app.applied.length, 0);
});
