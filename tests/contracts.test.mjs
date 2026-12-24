// 直接書かれた外部URLと通信APIの追加を検知する静的検査。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const sources = readdirSync(new URL('src/', root), { recursive: true })
  .map(f => 'src/' + String(f).replaceAll('\\', '/')).filter(f => /\.(?:ts|css|html|svg)$/.test(f));
const FETCH_ALLOWED = []; // 同梱ファイルの読み込みだけに使う場所

test('外部URL・外部通信・計測のコードを含まない', () => {
  assert.ok(sources.length > 10);
  for (const file of [...sources, 'index.html']) {
    const text = readFileSync(new URL(file, root), 'utf8').replaceAll(/https?:\/\/www\.w3\.org\//g, '');
    assert.doesNotMatch(text, /(?:https?:)?\/\/[a-z0-9-]+\.[a-z]{2,}/i, `${file}: 外部URL`);
    assert.doesNotMatch(text, /XMLHttpRequest|sendBeacon|WebSocket|EventSource|gtag\(|googletagmanager/, `${file}: 通信・計測`);
    if (!FETCH_ALLOWED.includes(file)) assert.doesNotMatch(text, /\bfetch\(/, `${file}: fetch`);
  }
});
