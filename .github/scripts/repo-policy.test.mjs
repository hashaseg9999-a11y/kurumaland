import test from 'node:test';
import assert from 'node:assert/strict';
import { brokenEncoding, closingKeywords, forbiddenFiles, rootTextBudget, directPush } from './repo-policy.mjs';

test('Issueを閉じる書き方だけを止める', () => {
  for (const text of ['Closes #12', 'fixes: #3', 'Resolved yumino-medical/shifter#5', 'close https://github.com/o/r/issues/9'])
    assert.equal(closingKeywords([{ where: '本文', text }]).length, 1, text);
  for (const text of ['Refs #12', 'fix(popup): 直す', 'prefix #3', 'PR #12を閉じる', '', null])
    assert.equal(closingKeywords([{ where: '本文', text }]).length, 0, String(text));
});
test('禁止した種類のファイルを、許可した場所以外で止める', () => {
  const config = { forbidden: ['\\.(csv|xlsx?)$'], allowed: ['^test/fixtures/'] };
  assert.equal(forbiddenFiles(['data/a.CSV', 'b.xlsx', 'src/csv.js'], config).length, 2);
  assert.deepEqual(forbiddenFiles(['test/fixtures/a.csv'], config), []);
});
test('AGENTS.mdの上限は、超えたときだけ知らせる', () => {
  assert.equal(rootTextBudget(1201, 1200).length, 1);
  assert.deepEqual(rootTextBudget(1200, 1200), []);
  assert.deepEqual(rootTextBudget(9999, undefined), []);
});
test('マージ済みPRのないコミットを検知する', () => {
  assert.equal(directPush('abcdef0123', []).length, 1);
  assert.equal(directPush('abcdef0123', [{ merged_at: null }]).length, 1);
  assert.deepEqual(directPush('abcdef0123', [{ merged_at: '2026-12-23T00:00:00Z' }]), []);
});
test('文字化け・UTF-8以外・不要なBOMを止める', () => {
  const bom = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('x')]);
  assert.equal(brokenEncoding('a.js', Buffer.from('// \uFFFD')).length, 1);
  assert.equal(brokenEncoding('a.md', Buffer.from([0x93, 0xFA, 0x96, 0x7B])).length, 1);
  assert.equal(brokenEncoding('a.mjs', bom).length, 1);
  for (const [path, bytes] of [['a.js', Buffer.from('// 日本語')], ['a.md', bom], ['a.ps1', bom], ['a.png', Buffer.from([0x93])]])
    assert.deepEqual(brokenEncoding(path, bytes), [], path);
});
