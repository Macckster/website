// Programs in /usr/bin and /usr/games. Each gets a ctx, built by makeCtx in shell.js.

import { absolute, baseName, canRead, canWrite, dir, file, find, findFollowing, parentPath, walkDeepestFirst } from './fs.js';
import { endOfTheWorld } from './dagor-dagorath.js';

// Found in ~/.bash_history
const PASSWORD = 'ad-astra-42';

const PATH_DIRS = ['/usr/local/bin', '/usr/bin', '/bin', '/usr/games'];

const pageLoadedAt = Date.now();

function flagsOf(args) {
  return args.filter((a) => a.startsWith('-') && a.length > 1 && !a.startsWith('--')).join('');
}

function operandsOf(args) {
  return args.filter((a) => !a.startsWith('-') || a === '-');
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('aborted', 'AbortError'));
    });
  });
}

async function printFromSite(ctx, path) {
  const res = await fetch(path, { signal: ctx.signal });
  const text = await res.text();

  ctx.print(text.replace(/\n+$/, ''));
}

function findPage(ctx, name) {
  return ctx.sh.site.pages.find((p) => p.name === name.replace(/^\/|\/$/g, ''));
}

// ─── Looking around ──────────────────────────────────────────────────────────

function lsEntry(ctx, name, node) {
  if (node.type === 'link') {
    return ctx.sh.link(name, node.href);
  }

  const span = document.createElement('span');
  span.textContent = node.type === 'dir' ? name + '/' : name;
  span.className = { dir: 'dir', bin: 'exe', symlink: 'sym', file: '' }[node.type];

  return span;
}

function lsMode(node) {
  if (node.type === 'dir') return node.secret ? 'drwx------' : 'drwxr-xr-x';
  if (node.type === 'bin') return '-rwxr-xr-x';
  if (node.type === 'link' || node.type === 'symlink') return 'lrwxrwxrwx';
  return node.secret ? '-rw-------' : '-rw-r--r--';
}

function lsSize(name, node) {
  if (node.type === 'dir') return 4096;
  if (node.type === 'file') return node.text.length;
  if (node.type === 'bin') return 14000 + name.length * 1337;
  return name.length;
}

export function ls(ctx) {
  const flags = flagsOf(ctx.args);
  const showHidden = flags.includes('a');
  const long = flags.includes('l');
  const targets = operandsOf(ctx.args);

  if (targets.length === 0) {
    targets.push('.');
  }

  for (const target of targets) {
    const abs = ctx.sh.absolute(target);
    const { node, error } = find(ctx.sh.fs, abs, ctx.user);

    if (error) {
      ctx.print(`ls: cannot access '${target}': ${error}`, 'err');
      continue;
    }
    if (node.type === 'dir' && !canRead(node, ctx.user)) {
      ctx.print(`ls: cannot open directory '${target}': Permission denied`, 'err');
      continue;
    }
    if (targets.length > 1) {
      ctx.print(`${target}:`);
    }

    const entries = node.type === 'dir'
      ? Object.entries(node.children).filter(([name]) => showHidden || !name.startsWith('.')).sort(([a], [b]) => a.localeCompare(b))
      : [[baseName(abs), node]];

    if (ctx.piped) {
      entries.forEach(([name]) => ctx.print(name));
    } else if (long) {
      ctx.print(`total ${entries.length * 4}`);
      for (const [name, child] of entries) {
        const owner = child.owner.padEnd(5);
        const meta = `${lsMode(child)} 1 ${owner} ${owner} ${String(lsSize(name, child)).padStart(6)} Dec 19  2026 `;
        const pointer = child.type === 'symlink' ? ` -> ${child.target}` : child.type === 'link' ? ` -> ${child.href}` : '';
        ctx.printNode(meta, lsEntry(ctx, name, child), pointer);
      }
    } else if (entries.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'ls-grid';
      grid.append(...entries.map(([name, child]) => lsEntry(ctx, name, child)));
      ctx.printNode(grid);
    }
  }
}

function binaryGarbage(name, node) {
  const hint = node.strings ? `${node.strings}^@` : '';

  return `^?ELF^B^A^A^@^@^@^@^@^@^@^@^@^C^@>^@^A^@^@^@^P^U^@^@^@^@^@^@@^@^@^@^@^@^@^@` +
    `${name}^@GLIBC_2.34^@${hint}warp_core_init^@__cxa_finalize^@^@^@^@`;
}

export async function cat(ctx) {
  const targets = operandsOf(ctx.args);

  if (targets.length === 0 && ctx.stdin) {
    ctx.stdin.forEach((line) => ctx.print(line));
    return;
  }

  for (const target of targets) {
    const abs = ctx.sh.absolute(target);
    const { node, error } = findFollowing(ctx.sh.fs, abs, ctx.user);

    if (error) {
      ctx.print(`cat: ${target}: ${error}`, 'err');
    } else if (node.type === 'dir') {
      ctx.print(`cat: ${target}: Is a directory`, 'err');
    } else if (!canRead(node, ctx.user)) {
      ctx.print(`cat: ${target}: Permission denied`, 'err');
    } else if (node.type === 'bin') {
      ctx.print(binaryGarbage(baseName(abs), node), 'muted');
    } else if (node.type === 'link') {
      const page = ctx.sh.site.pages.find((p) => p.href === node.href);
      if (page && page.sheet) {
        await printFromSite(ctx, `${node.href}?tty`);
      } else {
        ctx.print(`cat: ${target}: is a web page, try 'open ${target}'`, 'err');
      }
    } else {
      ctx.print(node.text.replace(/\n$/, ''));
    }
  }
}

export function open(ctx) {
  const target = ctx.args[0];

  if (!target) {
    ctx.print('usage: open <page or url>', 'err');
    return;
  }
  if (/^https?:\/\//.test(target)) {
    window.location.href = target;
    return;
  }

  const { node } = findFollowing(ctx.sh.fs, ctx.sh.absolute(target), ctx.user);
  if (node && node.type === 'link') {
    window.location.href = node.href;
    return;
  }

  const page = findPage(ctx, target);
  if (page) {
    window.location.href = page.href;
    return;
  }

  ctx.print(`open: ${target}: no such page (try 'ls ~')`, 'err');
}

export function man(ctx) {
  const name = ctx.args[0];

  if (!name) {
    ctx.print('What manual page do you want?\nFor example, try \'man man\'.');
    return;
  }
  if (name === 'man') {
    ctx.print('MAN(1)\n\nNAME\n       man - an interface to the system reference manuals\n\n' +
      'DESCRIPTION\n       man <command> explains a command. man <page> opens one of the cheat sheets.');
    return;
  }

  const page = findPage(ctx, name);
  if (page) {
    window.location.href = page.href;
    return;
  }

  const found = ctx.sh.lookupCommand(name, ctx.user);
  if (found && found.node.about) {
    ctx.print(`${name.toUpperCase()}(1)\n\nNAME\n       ${name} - ${found.node.about}`);
    return;
  }

  ctx.print(`No manual entry for ${name}`, 'err');
}

export function which(ctx) {
  for (const name of operandsOf(ctx.args)) {
    const found = ctx.sh.lookupCommand(name, ctx.user);
    if (found) {
      ctx.print(found.path);
    } else {
      ctx.print(`which: no ${name} in (${PATH_DIRS.join(':')})`, 'err');
    }
  }
}

// ─── Text ────────────────────────────────────────────────────────────────────

function inputLines(ctx, operand, name) {
  if (operand === undefined) {
    return ctx.stdin || [];
  }

  const { node, error } = findFollowing(ctx.sh.fs, ctx.sh.absolute(operand), ctx.user);
  if (error || node.type !== 'file' || !canRead(node, ctx.user)) {
    ctx.print(`${name}: ${operand}: ${error || (node.type === 'dir' ? 'Is a directory' : 'Permission denied')}`, 'err');
    return [];
  }

  return node.text.replace(/\n$/, '').split('\n');
}

export function grep(ctx) {
  const ignoreCase = flagsOf(ctx.args).includes('i');
  const [pattern, operand] = operandsOf(ctx.args);

  if (pattern === undefined) {
    ctx.print('usage: grep [-i] PATTERN [FILE]', 'err');
    return;
  }

  const needle = ignoreCase ? pattern.toLowerCase() : pattern;
  for (const line of inputLines(ctx, operand, 'grep')) {
    if ((ignoreCase ? line.toLowerCase() : line).includes(needle)) {
      ctx.print(line);
    }
  }
}

export function head(ctx) {
  let count = 10;
  const operands = [];

  for (let i = 0; i < ctx.args.length; i++) {
    if (ctx.args[i] === '-n') {
      i++;
      count = Number(ctx.args[i]) || 10;
    } else if (/^-\d+$/.test(ctx.args[i])) {
      count = Number(ctx.args[i].slice(1));
    } else {
      operands.push(ctx.args[i]);
    }
  }

  inputLines(ctx, operands[0], 'head').slice(0, count).forEach((line) => ctx.print(line));
}

export function wc(ctx) {
  const lines = inputLines(ctx, operandsOf(ctx.args)[0], 'wc');

  if (flagsOf(ctx.args).includes('l')) {
    ctx.print(String(lines.length));
    return;
  }

  const words = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const chars = lines.reduce((sum, line) => sum + line.length + 1, 0);

  ctx.print(`${String(lines.length).padStart(7)} ${String(words).padStart(7)} ${String(chars).padStart(7)}`);
}

// ─── The site's tools ────────────────────────────────────────────────────────

export async function curl(ctx) {
  const target = operandsOf(ctx.args)[0];

  if (!target) {
    ctx.print('curl: try \'curl /ip\', or \'cat ~/README\' for the endpoints', 'err');
    return;
  }

  let path = target;
  if (/^https?:\/\//.test(target)) {
    const url = new URL(target);
    if (url.host !== window.location.host) {
      ctx.print(`curl: (6) Could not resolve host: ${url.host}`, 'err');
      return;
    }
    path = url.pathname + url.search;
  } else if (target.startsWith(window.location.host)) {
    path = target.slice(window.location.host.length);
  }
  if (!path.startsWith('/')) {
    path = '/' + path;
  }

  await printFromSite(ctx, path);
}

export async function ip(ctx) {
  await printFromSite(ctx, '/ip?extra=1');
}

export async function dig(ctx) {
  const [name, type] = ctx.args.filter((a) => !a.startsWith('+') && !a.startsWith('-'));

  if (!name) {
    ctx.print('usage: dig <name> [type]', 'err');
    return;
  }

  await printFromSite(ctx, `/dns/${encodeURIComponent(name)}${type ? '/' + encodeURIComponent(type) : ''}`);
}

export async function ipcalc(ctx) {
  const [network] = operandsOf(ctx.args);

  await printFromSite(ctx, network ? `/cidr/${encodeURI(network)}` : '/cidr');
}

export async function cron(ctx) {
  // The endpoint wants _ for spaces
  const expression = ctx.args.join(' ').trim().replace(/\s+/g, '_');

  await printFromSite(ctx, expression ? `/cron/${encodeURI(expression)}` : '/cron');
}

export async function tz(ctx) {
  const path = ctx.args.map((a) => a.replace(/\s+/g, '_')).join('/');

  await printFromSite(ctx, path ? `/tz/${encodeURI(path)}` : '/tz');
}

export async function tzs(ctx) {
  const [filter] = operandsOf(ctx.args);

  await printFromSite(ctx, filter ? `/tzs/${encodeURIComponent(filter)}` : '/tzs');
}

export async function uuidgen(ctx) {
  const count = operandsOf(ctx.args).find((a) => /^\d+$/.test(a)) || '1';
  const timeOrdered = ctx.args.some((a) => ['-7', '-t', '--time', '--v7'].includes(a));

  await printFromSite(ctx, `/uuid/${count}${timeOrdered ? '?v=7' : ''}`);
}

function decodeBase64Url(part) {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)), (c) => c.charCodeAt(0));

  return JSON.parse(new TextDecoder().decode(bytes));
}

// Decoded locally, like /jwt
export function jwt(ctx) {
  const token = ctx.args[0] || (ctx.stdin || [])[0];

  if (!token) {
    ctx.print('usage: jwt <token>    (decoded in your browser, never sent anywhere)', 'err');
    return;
  }

  const [header, payload] = token.trim().split('.');
  try {
    ctx.print('header', 'accent');
    ctx.print(JSON.stringify(decodeBase64Url(header), null, 2));
    ctx.print('payload', 'accent');
    ctx.print(JSON.stringify(decodeBase64Url(payload), null, 2));
  } catch {
    ctx.print('jwt: that does not look like a JWT', 'err');
  }
}

// ─── About this machine ──────────────────────────────────────────────────────

export function whoami(ctx) {
  ctx.print(ctx.user);
}

export function id(ctx) {
  if (ctx.user === 'root') {
    ctx.print('uid=0(root) gid=0(root) groups=0(root)');
  } else {
    ctx.print('uid=1000(guest) gid=1000(guest) groups=1000(guest),42(astronauts)');
  }
}

export function hostname(ctx) {
  ctx.print('deepspace');
}

export function uname(ctx) {
  if (flagsOf(ctx.args).includes('a')) {
    ctx.print('Linux deepspace 6.12.0-deepspace #1 SMP PREEMPT_DYNAMIC Sat Dec 19 2026 x86_64 GNU/Linux');
  } else {
    ctx.print('Linux');
  }
}

export function date(ctx) {
  const now = new Date();
  const zone = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(now).find((p) => p.type === 'timeZoneName').value;
  const [weekday, month, day, year] = now.toDateString().split(' ');

  ctx.print(`${weekday} ${month} ${day} ${now.toTimeString().slice(0, 8)} ${zone} ${year}`);
}

function uptimeText() {
  const minutes = Math.floor((Date.now() - pageLoadedAt) / 60000);
  const seconds = Math.floor((Date.now() - pageLoadedAt) / 1000) % 60;

  return minutes > 0 ? `${minutes} min` : `${seconds} sec`;
}

export function uptime(ctx) {
  ctx.print(` ${new Date().toTimeString().slice(0, 8)} up ${uptimeText()},  1 user,  load average: 0.42, 0.42, 0.42`);
}

const NEOFETCH_ART = [
  '      /\\      ',
  '     /  \\     ',
  '    |    |    ',
  '    | () |    ',
  '    |    |    ',
  '   /|    |\\   ',
  '  / |____| \\  ',
  '     /||\\     ',
  '     ||||     ',
  '              ',
];

export function neofetch(ctx) {
  const commit = ctx.sh.site.commit ? ctx.sh.site.commit.sha : 'local';
  const info = [
    `${ctx.user}@deepspace`,
    '-'.repeat(ctx.user.length + 10),
    'OS: DeepSpace GNU/Linux x86_64',
    'Host: the observable universe',
    `Kernel: 6.12.0-deepspace (${commit})`,
    `Uptime: ${uptimeText()}`,
    'Shell: bash 5.2.37',
    `Resolution: ${window.innerWidth}x${window.innerHeight}`,
    'CPU: Warp Core (∞) @ 299,792 km/s',
    'Memory: 42MiB / ∞',
  ];

  NEOFETCH_ART.forEach((art, i) => {
    const rocket = document.createElement('span');
    rocket.className = 'accent';
    rocket.textContent = art;
    ctx.printNode(rocket, '  ', info[i] || '');
  });
}

export function git(ctx) {
  const commit = ctx.sh.site.commit;

  if (ctx.args[0] !== 'log') {
    ctx.print('fatal: not a git repository (or any of the parent directories): .git', 'err');
    return;
  }
  if (!commit) {
    ctx.print('fatal: your current branch \'main\' does not have any commits yet (local build)', 'err');
    return;
  }

  ctx.printNode('commit ', ctx.sh.link(commit.sha, commit.href), ' (HEAD -> main, origin/main)');
  ctx.print('Author: the deploy\n\n    the version of this site you are looking at');
}

// ─── Becoming root ───────────────────────────────────────────────────────────

async function authenticate(ctx, question) {
  if (ctx.user === 'root' || Date.now() < ctx.sh.sudoUntil) {
    return true;
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    const answer = await ctx.sh.ask(question, { secret: true });

    if (answer.trim() === PASSWORD) {
      ctx.sh.sudoUntil = Date.now() + 5 * 60 * 1000;
      return true;
    }
    if (attempt < 3) {
      ctx.print('Sorry, try again.');
    }
  }

  ctx.print('sudo: 3 incorrect password attempts');
  ctx.print('This incident will be reported.', 'muted');

  return false;
}

export async function sudo(ctx) {
  if (ctx.args.length === 0) {
    ctx.print('usage: sudo command\n       sudo -i', 'err');
    return;
  }

  if (!(await authenticate(ctx, '[sudo] password for guest: '))) {
    return;
  }

  const wantsShell = ['-i', '-s', 'su', 'bash', '-su'].includes(ctx.args[0]);
  if (wantsShell) {
    ctx.sh.becomeUser('root');
    return;
  }

  await ctx.sh.runAs(ctx.args, 'root');
}

export async function su(ctx) {
  if (ctx.user !== 'root') {
    const answer = await ctx.sh.ask('Password: ', { secret: true });

    if (answer.trim() !== PASSWORD) {
      await sleep(1500, ctx.signal);
      ctx.print('su: Authentication failure', 'err');
      return;
    }
  }

  ctx.sh.becomeUser('root');
}

export function make(ctx) {
  if (ctx.args.join(' ') !== 'me a sandwich') {
    ctx.print('make: *** No targets specified and no makefile found.  Stop.', 'err');
  } else if (ctx.user === 'root') {
    ctx.print('Okay.');
  } else {
    ctx.print('What? Make it yourself.');
  }
}

export function reboot(ctx) {
  if (ctx.user !== 'root') {
    ctx.print(`${ctx.name}: must be superuser.`, 'err');
    return;
  }

  window.location.reload();
}

// ─── Changing things ─────────────────────────────────────────────────────────

function create(ctx, operand, makeNode) {
  const abs = ctx.sh.absolute(operand);
  const parent = find(ctx.sh.fs, parentPath(abs), ctx.user);

  if (parent.error || parent.node.type !== 'dir') {
    ctx.print(`${ctx.name}: cannot create '${operand}': ${parent.error || 'Not a directory'}`, 'err');
    return;
  }
  if (!canWrite(parent.node, ctx.user)) {
    ctx.print(`${ctx.name}: cannot create '${operand}': Permission denied`, 'err');
    return;
  }

  parent.node.children[baseName(abs)] ??= makeNode(ctx.user);
}

export function touch(ctx) {
  operandsOf(ctx.args).forEach((operand) => create(ctx, operand, (owner) => file('', { owner })));
}

export function mkdir(ctx) {
  operandsOf(ctx.args).forEach((operand) => create(ctx, operand, (owner) => dir({}, { owner })));
}

async function removeEverythingAsGuest(ctx) {
  for (const { path, node } of walkDeepestFirst(ctx.sh.fs, '/')) {
    if (path === '/') continue;

    const parent = find(ctx.sh.fs, parentPath(path), 'root').node;
    const empty = node.type !== 'dir' || Object.keys(node.children).length === 0;

    if (parent && canWrite(parent, 'guest') && empty) {
      delete parent.children[baseName(path)];
    } else if (path.split('/').length <= 3) {
      ctx.print(`rm: cannot remove '${path}': Permission denied`, 'err');
      await sleep(12, ctx.signal);
    }
  }
}

export async function rm(ctx) {
  const flags = flagsOf(ctx.args);
  const recursive = /[rR]/.test(flags) || ctx.args.includes('--recursive');
  const force = flags.includes('f') || ctx.args.includes('--force');
  const targets = operandsOf(ctx.args);

  if (targets.length === 0) {
    ctx.print('rm: missing operand', 'err');
    return;
  }

  for (const target of targets) {
    const abs = target === '/*' ? '/' : ctx.sh.absolute(target);
    const { node, error } = find(ctx.sh.fs, abs, ctx.user);

    if (error) {
      if (!force) ctx.print(`rm: cannot remove '${target}': ${error}`, 'err');
      continue;
    }
    if (node.type === 'dir' && !recursive) {
      ctx.print(`rm: cannot remove '${target}': Is a directory`, 'err');
      continue;
    }

    if (abs === '/') {
      if (ctx.user === 'root') {
        await endOfTheWorld(ctx);
      } else {
        await removeEverythingAsGuest(ctx);
      }
      continue;
    }

    const parent = find(ctx.sh.fs, parentPath(abs), ctx.user).node;
    if (!canWrite(parent, ctx.user)) {
      ctx.print(`rm: cannot remove '${target}': Permission denied`, 'err');
      continue;
    }

    delete parent.children[baseName(abs)];
  }
}

// ─── /usr/games ──────────────────────────────────────────────────────────────

const FORTUNES = [
  'Houston, we\'ve had a problem.',
  'That\'s one small step for a man, one giant leap for mankind.',
  'Space is big. Really big.',
  'The Earth is the cradle of humanity, but one cannot live in the cradle forever.',
  'Failure is not an option.',
  'Somewhere, something incredible is waiting to be known.',
  'Ad astra per aspera.',
  'There is no "rm -rf /" in space. Or is there?',
];

export function fortune(ctx) {
  ctx.print(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]);
}

export function cowsay(ctx) {
  const text = ctx.args.join(' ') || (ctx.stdin || []).join(' ') || 'moo';

  ctx.print([
    ' ' + '_'.repeat(text.length + 2),
    `< ${text} >`,
    ' ' + '-'.repeat(text.length + 2),
    '        \\   ^__^',
    '         \\  (oo)\\_______',
    '            (__)\\       )\\/\\',
    '                ||----w |',
    '                ||     ||',
  ].join('\n'));
}

export function editor(ctx) {
  ctx.print(`${ctx.name}: not installed. You would never have found the way out anyway.`, 'err');
}
