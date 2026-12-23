// Repository rules that used to be prose in AGENTS.md. Per-repo settings: repo-policy.json.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CLOSING = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:(?:[\w.-]+\/[\w.-]+)?#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/i;

export function closingKeywords(texts) {
  return texts.filter(({ text }) => CLOSING.test(text || '')).map(({ where, text }) =>
    `${where}: 「${text.match(CLOSING)[0]}」はマージ時にIssueを閉じます。「Refs #番号」に書き換えてください。`);
}

export function forbiddenFiles(paths, { forbidden = [], allowed = [] }) {
  const deny = forbidden.map(p => new RegExp(p, 'i')), allow = allowed.map(p => new RegExp(p));
  return paths.filter(p => deny.some(r => r.test(p)) && !allow.some(r => r.test(p))).map(p =>
    `${p}: 登録できない種類のファイルです。架空データなら .github/scripts/repo-policy.json の allowed に追加してください。`);
}

const TEXT = /\.(?:m?[jt]sx?|cjs|json|html|css|md|ya?ml|py|sh)$/i, NO_BOM = /\.(?:m?[jt]sx?|cjs|json|ya?ml|py|sh)$/i;
export function brokenEncoding(path, bytes) {
  if (!TEXT.test(path)) return [];
  if (bytes.includes('\uFFFD')) return [`${path}: 文字化けした文字（U+FFFD）があります。元の文字に直し、UTF-8で保存してください。`];
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return [`${path}: UTF-8として読めません。UTF-8で保存してください。`]; }
  return NO_BOM.test(path) && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF ? [`${path}: 先頭のBOMを外してください（PowerShellは -Encoding utf8NoBOM）。`] : [];
}

export function rootTextBudget(bytes, max) {
  return max && bytes > max ? [`AGENTS.md: ${bytes}バイトです（上限 ${max}）。機械で検査できる規則は試験に、手順はREADMEに移してください。`] : [];
}

export function directPush(sha, pulls) {
  return pulls.some(p => p.merged_at) ? [] : [`${sha.slice(0, 7)}: マージ済みPRのないコミットがmainに入りました。直接pushした場合は、経緯をIssueに記録してください。`];
}

async function api(path) {
  const r = await fetch(`${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}${path}`,
    { headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`GitHub API ${r.status}: ${path}`);
  return r.json();
}

async function main() {
  const config = JSON.parse(readFileSync(new URL('./repo-policy.json', import.meta.url), 'utf8'));
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);
  const problems = [...forbiddenFiles(files, config),
    ...files.filter(f => existsSync(f) && !(config.encodingExceptions || []).some(p => new RegExp(p).test(f)) && TEXT.test(f)).flatMap(f => brokenEncoding(f, readFileSync(f))),
    ...rootTextBudget(existsSync('AGENTS.md') ? readFileSync('AGENTS.md').length : 0, config.maxRootBytes)];
  const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : {};
  if (event.pull_request && config.noClosingKeywords) {
    const { number, title, body } = event.pull_request, commits = [];
    for (let page = 1, batch; page === 1 || batch.length === 100; page++) {
      batch = await api(`/pulls/${number}/commits?per_page=100&page=${page}`);
      commits.push(...batch);
    }
    problems.push(...closingKeywords([{ where: 'PRの題名', text: title }, { where: 'PRの本文', text: body },
      ...commits.map(c => ({ where: `コミット ${c.sha.slice(0, 7)}`, text: c.commit.message }))]));
  }
  if (process.env.GITHUB_EVENT_NAME === 'push') problems.push(...directPush(process.env.GITHUB_SHA, await api(`/commits/${process.env.GITHUB_SHA}/pulls`)));
  for (const p of problems) console.error(process.env.GITHUB_ACTIONS ? `::error::${p}` : p);
  if (problems.length) process.exitCode = 1; else console.log('repo-policy: OK');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
