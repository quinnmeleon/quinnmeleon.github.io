// publish.bat, or: npm run publish-site
// Checks the site, records the change and sends it to GitHub, which puts it online. Nothing is sent when a check fails.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { ROOT } from './content.mjs';

/** Git from the computer, or the one that comes with GitHub Desktop. */
function findGit() {
  if (spawnSync('git', ['--version']).status === 0) return 'git';
  const at = [path.join(process.env.ProgramFiles ?? '', 'Git', 'cmd', 'git.exe')],
    desktop = path.join(process.env.LOCALAPPDATA ?? '', 'GitHubDesktop');
  if (process.env.LOCALAPPDATA && existsSync(desktop))
    for (const d of readdirSync(desktop)
      .filter(d => d.startsWith('app-'))
      .sort()
      .reverse())
      at.push(path.join(desktop, d, 'resources', 'app', 'git', 'cmd', 'git.exe'));
  return at.find(existsSync);
}
const stop = t => {
  console.error('\n✗ ' + t);
  process.exit(1);
};
const GIT = findGit();
if (!GIT)
  stop('这台电脑还没有 Git。安装 GitHub Desktop（https://desktop.github.com）并登录，再试一次。Install GitHub Desktop and sign in, then try again.');
const git = (...a) => spawnSync(GIT, a, { cwd: ROOT, encoding: 'utf8' }),
  loud = (...a) => spawnSync(GIT, a, { cwd: ROOT, stdio: 'inherit' }).status === 0,
  read = (...a) => (git(...a).stdout ?? '').trim();

// A copy from a backup has no history of its own. It is joined to the repository on GitHub; the files here stay exactly as they are.
if (!existsSync(path.join(ROOT, '.git'))) {
  const { repository } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  console.log(`连接 GitHub 仓库 Connecting to ${repository} …\n`);
  git('init', '-q', '-b', 'main');
  git('remote', 'add', 'origin', repository);
  if (!loud('fetch', '-q', 'origin') || git('rev-parse', 'origin/main').status !== 0) {
    rmSync(path.join(ROOT, '.git'), { recursive: true, force: true });
    stop('连不上 GitHub 仓库，检查网络后再试一次。Could not reach the repository. Check the internet connection and try again.');
  }
  // The copy may be older than the site online. It is joined to the version it was made from, the one it differs least from, so that whatever was
  // changed online since then stays.
  let from = 'origin/main',
    least = Infinity;
  for (const c of read('rev-list', '--max-count=40', 'origin/main').split('\n')) {
    git('reset', '-q', c);
    const n = read('status', '--porcelain').split('\n').filter(Boolean).length;
    if (n < least) [from, least] = [c, n];
    if (!n) break;
  }
  git('reset', '-q', from);
  git('branch', '-q', '--set-upstream-to=origin/main');
}
// GitHub's own address for this account, so that no private e-mail address ends up in the public history
if (!read('config', '--local', 'user.email')) {
  git('config', 'user.name', 'Quinn');
  git('config', 'user.email', '271997053+quinnmeleon@users.noreply.github.com');
}

console.log('检查网站 Checking the site …\n');
if (spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs')], { cwd: ROOT, stdio: 'inherit' }).status !== 0)
  stop('检查没有通过，什么都没有发出去。先改好上面标 ✗ 的地方。Nothing was sent. Fix the lines marked ✗ first.');

git('fetch', 'origin');
git('add', '-A');
const changed = read('diff', '--cached', '--name-status').split('\n').filter(Boolean),
  waiting = +read('rev-list', '--count', '@{u}..HEAD') || 0;
if (!changed.length && !waiting) {
  console.log('\n没有新的改动，网上已经是最新的。Nothing new: the site is up to date.');
  process.exit(0);
}
console.log(`\n这次会公开 ${changed.length} 个文件的改动 Changed files that become public:`);
for (const l of changed.slice(0, 25)) console.log('  ' + l.replace(/^A/, '＋').replace(/^M/, '改').replace(/^D/, '－').replace('\t', ' '));
if (changed.length > 25) console.log(`  …… 还有 ${changed.length - 25} 个 more`);

const ask = createInterface({ input: process.stdin, output: process.stdout }),
  note = (
    await ask.question('\n写一句这次改了什么，按回车就发出去（写 n 取消）\nDescribe the change and press Enter to publish (n cancels): ')
  ).trim();
ask.close();
if (/^(n|no|不)$/i.test(note)) {
  git('reset', '-q');
  console.log('\n取消了，什么都没有发出去。Cancelled.');
  process.exit(0);
}
if (changed.length && !loud('commit', '-q', '-m', note || 'Update the site')) stop('没有记录成功。The change was not recorded.');
if (!loud('pull', '--rebase', '--autostash', '-q'))
  stop('网上的版本和这里的合不起来。先别动，用 GitHub Desktop 打开看一下。The version online differs: open GitHub Desktop.');
if (!loud('push', '-q')) stop('没有发出去。打开 GitHub Desktop，登录后点 Push origin。Not sent: open GitHub Desktop, sign in and press Push origin.');
const repo = read('remote', 'get-url', 'origin').replace(/\.git$/, '');
console.log(`\n✓ 发出去了，几分钟后网站自动更新。Sent. The site follows in a few minutes.\n  进度 Progress: ${repo}/actions`);
