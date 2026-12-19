// The home page shell: prompt, history, completion, parsing, builtins.

import { starfield } from './stars.js';
import { buildTree } from './tree.js';
import { absolute, canRead, find, findFollowing } from './fs.js';
import { hyperspace, meteorShower, wireBannerRocket } from './eggs.js';

const PATH = ['/usr/local/bin', '/usr/bin', '/bin', '/usr/games'];
const IDLE_MS = 60000;
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

const output = document.getElementById('output');
const form = document.getElementById('prompt-line');
const ps1 = document.getElementById('ps1');
const input = document.getElementById('cmd');

// Filled in by the middleware
function readSite() {
  const pages = [...document.querySelectorAll('nav.sheets a')].map((a) => ({
    name: a.textContent,
    href: a.getAttribute('href'),
    sheet: !a.classList.contains('extra'),
  }));
  const commitLink = document.querySelector('footer.build a');
  const commit = commitLink ? { sha: commitLink.textContent, href: commitLink.href } : null;

  return { pages, commit };
}

// ─── Output ──────────────────────────────────────────────────────────────────

function scrollToEnd() {
  window.scrollTo(0, document.documentElement.scrollHeight);
}

function appendLine(parts, cls) {
  const line = document.createElement('div');
  line.className = cls ? `line ${cls}` : 'line';
  line.append(...parts);
  output.appendChild(line);
  scrollToEnd();

  return line;
}

function print(text, cls) {
  return appendLine([text], cls);
}

function link(text, href) {
  const a = document.createElement('a');
  a.textContent = text;
  a.href = href;
  if (/^https?:\/\//.test(href) && new URL(href).host !== window.location.host) {
    a.target = '_blank';
    a.rel = 'noopener';
  }

  return a;
}

function cmdLink(text, line, runNow = true) {
  const a = document.createElement('a');
  a.textContent = text;
  a.href = '#';
  a.className = 'cmd-link';
  a.addEventListener('click', (e) => {
    e.preventDefault();
    if (busy) return;
    if (runNow) {
      input.value = '';
      submit(line);
    } else {
      input.value = line;
      input.focus();
    }
  });

  return a;
}

// ─── The shell's state ───────────────────────────────────────────────────────

const site = readSite();

const sh = {
  user: 'guest',
  cwd: '/home/guest',
  previousCwd: '/home/guest',
  fs: buildTree(site),
  site,
  history: [],     // this session's lines; ~/.bash_history holds the older ones
  sudoUntil: 0,    // like sudo: no password again for five minutes

  home: () => (sh.user === 'root' ? '/root' : '/home/guest'),
  absolute: (path) => absolute(sh.cwd, path),
  print,
  link,
  cmdLink,
  clear: () => output.replaceChildren(),
  ask,
  lookupCommand,
  runAs,
  becomeUser,
};

let busy = false;
let controller = null;   // aborts the running command on Ctrl+C
let pendingAsk = null;   // { resolve, reject, question, secret } while a program asks something
let disconnected = false;
let historyIndex = 0;
let draft = '';          // what was on the prompt before ArrowUp

function displayPath(path) {
  const home = sh.home();
  if (path === home) return '~';
  if (path.startsWith(home + '/')) return '~' + path.slice(home.length);

  return path;
}

function promptParts() {
  const user = document.createElement('span');
  user.className = sh.user === 'root' ? 'ps1-root' : 'ps1-user';
  user.textContent = `${sh.user}@deepspace`;

  const path = document.createElement('span');
  path.className = 'ps1-path';
  path.textContent = displayPath(sh.cwd);

  return [user, ':', path, sh.user === 'root' ? '# ' : '$ '];
}

function showPrompt() {
  if (disconnected) return;

  ps1.replaceChildren(...promptParts());
  input.type = 'text';
  form.hidden = false;
  input.focus({ preventScroll: true });
  scrollToEnd();
}

function becomeUser(user) {
  sh.user = user;
  sh.previousCwd = sh.cwd;
  sh.cwd = sh.home();
}

// ─── Programs asking questions (sudo's password) ─────────────────────────────

function ask(question, { secret = false } = {}) {
  return new Promise((resolve, reject) => {
    pendingAsk = { question, secret, resolve, reject };
    ps1.textContent = question;
    input.type = secret ? 'password' : 'text';
    input.classList.toggle('secret', secret);
    form.hidden = false;
    input.focus({ preventScroll: true });
    scrollToEnd();
  });
}

function answerAsk(value) {
  const { question, secret, resolve } = pendingAsk;
  pendingAsk = null;

  print(question + (secret ? '' : value));
  input.type = 'text';
  input.classList.remove('secret');
  form.hidden = true;
  resolve(value);
}

// ─── Parsing ─────────────────────────────────────────────────────────────────

function variable(name) {
  const values = {
    USER: sh.user,
    HOME: sh.home(),
    PWD: sh.cwd,
    OLDPWD: sh.previousCwd,
    PATH: PATH.join(':'),
    SHELL: '/bin/bash',
    HOSTNAME: 'deepspace',
    TERM: 'xterm-256color',
  };

  return values[name] ?? '';
}

// Quotes, backslashes, $VARS, ~ and pipes; nothing else
function parse(line) {
  const stages = [[]];
  let word = null;
  let quote = null;

  const endWord = () => {
    if (word !== null) stages[stages.length - 1].push(word);
    word = null;
  };

  for (let i = 0; i < line.length; i++) {
    const c = line[i];

    if (quote === "'") {
      if (c === "'") quote = null;
      else word += c;
      continue;
    }

    if (c === '$' && /[A-Za-z_{]/.test(line[i + 1] || '')) {
      const match = /^\$(?:\{(\w+)\}|(\w+))/.exec(line.slice(i));
      word = (word ?? '') + variable(match[1] || match[2]);
      i += match[0].length - 1;
      continue;
    }

    if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && i + 1 < line.length) word += line[++i];
      else word += c;
      continue;
    }

    if (c === '"' || c === "'") {
      quote = c;
      word ??= '';
    } else if (c === '\\' && i + 1 < line.length) {
      word = (word ?? '') + line[++i];
    } else if (/\s/.test(c)) {
      endWord();
    } else if (c === '|') {
      endWord();
      if (stages[stages.length - 1].length === 0) return { error: "syntax error near unexpected token `|'" };
      stages.push([]);
    } else if (c === '~' && word === null && /^(\/|\s|$)/.test(line.slice(i + 1, i + 2))) {
      word = sh.home();
    } else {
      word = (word ?? '') + c;
    }
  }

  if (quote) return { error: `unexpected EOF while looking for matching \`${quote}'` };
  endWord();
  if (stages.length > 1 && stages[stages.length - 1].length === 0) return { error: "syntax error near unexpected token `|'" };

  return { stages: stages.filter((stage) => stage.length > 0) };
}

// ─── Builtins ────────────────────────────────────────────────────────────────

function cd(ctx) {
  const target = ctx.args[0] === '-' ? sh.previousCwd : ctx.args[0] ?? sh.home();
  const abs = sh.absolute(target);
  const { node, error } = findFollowing(sh.fs, abs, ctx.user);

  if (error) {
    ctx.print(`bash: cd: ${target}: ${error}`, 'err');
    return;
  }
  if (node.type === 'link') {
    window.location.href = node.href;
    return;
  }
  if (node.type !== 'dir') {
    ctx.print(`bash: cd: ${target}: Not a directory`, 'err');
    return;
  }
  if (!canRead(node, ctx.user)) {
    ctx.print(`bash: cd: ${target}: Permission denied`, 'err');
    return;
  }

  sh.previousCwd = sh.cwd;
  sh.cwd = abs;
}

function history(ctx) {
  const saved = find(sh.fs, '/home/guest/.bash_history', 'root').node;
  const older = saved && saved.type === 'file' ? saved.text.replace(/\n$/, '').split('\n') : [];

  [...older, ...sh.history].forEach((line, i) => ctx.print(`${String(i + 1).padStart(5)}  ${line}`));
}

function exit(ctx) {
  ctx.print('logout');

  if (sh.user === 'root') {
    becomeUser('guest');
    return;
  }

  ctx.print('Connection to deepspace closed.', 'muted');
  ctx.print('(press any key to reconnect)', 'muted');
  disconnected = true;
}

function help(ctx) {
  ctx.print('deepspace shell. Click a command to put it on the prompt.\n');

  for (const [name, builtin] of Object.entries(BUILTINS)) {
    ctx.printNode('  ', cmdLink(name.padEnd(10), name + ' ', false), builtin.about);
  }

  const usrBin = find(sh.fs, '/usr/bin', 'root').node;
  if (usrBin) {
    for (const [name, node] of Object.entries(usrBin.children)) {
      ctx.printNode('  ', cmdLink(name.padEnd(10), name + ' ', false), node.about);
    }
  }

  ctx.print('');
  ctx.printNode('pages: ', ...site.pages.flatMap((page) => [link(page.name, page.href), ' ']));
  ctx.print('keys:  tab completes, ↑/↓ for history, ctrl+c cancels, ctrl+l clears', 'muted');
}

const BUILTINS = {
  cd: { run: cd, about: 'change directory (cd into a page to open it)' },
  echo: { run: (ctx) => ctx.print(ctx.args.filter((a) => a !== '-n').join(' ')), about: 'print some text' },
  exit: { run: exit, about: 'log out (or stop being root)' },
  help: { run: help, about: 'this' },
  history: { run: history, about: 'what was typed here before' },
  pwd: { run: (ctx) => ctx.print(sh.cwd), about: 'where you are' },
};
BUILTINS.logout = { run: exit, about: 'same as exit' };

// ─── Running things ──────────────────────────────────────────────────────────

function lookupCommand(name, user) {
  for (const dir of PATH) {
    const path = `${dir}/${name}`;
    const { node } = findFollowing(sh.fs, path, user);
    if (node && node.type === 'bin') {
      return { path, node };
    }
  }

  return null;
}

function makeCtx(name, args, user, io) {
  return {
    name,
    args,
    user,
    sh,
    piped: io.piped,
    stdin: io.stdin,
    signal: io.signal,
    print: (text, cls) => {
      if (!io.piped) return appendLine([text], cls);
      io.collected.push(...String(text).split('\n'));
      return null;
    },
    printNode: (...parts) => {
      if (!io.piped) return appendLine(parts);
      io.collected.push(parts.map((part) => (typeof part === 'string' ? part : part.textContent)).join(''));
      return null;
    },
  };
}

async function execute(argv, user, io, withBuiltins) {
  const [name, ...args] = argv;
  const ctx = makeCtx(name, args, user, io);

  if (withBuiltins && Object.hasOwn(BUILTINS, name)) {
    await BUILTINS[name].run(ctx);
    return;
  }

  let program;
  if (name.includes('/')) {
    const { node, error } = findFollowing(sh.fs, sh.absolute(name), user);
    if (error || node.type !== 'bin') {
      print(`bash: ${name}: ${error || (node.type === 'dir' ? 'Is a directory' : 'Permission denied')}`, 'err');
      return;
    }
    program = node;
  } else {
    const found = lookupCommand(name, user);
    if (!found) {
      print(withBuiltins ? `bash: ${name}: command not found` : `sudo: ${name}: command not found`, 'err');
      return;
    }
    program = found.node;
  }

  try {
    await program.run(ctx);
  } catch (err) {
    if (err.name !== 'AbortError') {
      print(`${name}: ${err.message}`, 'err');
    }
  }
}

// For sudo: no builtins, as in real sudo
async function runAs(argv, user) {
  await execute(argv, user, { piped: false, collected: [], stdin: null, signal: controller.signal }, false);
}

async function runLine(line, signal) {
  const parsed = parse(line);

  if (parsed.error) {
    print(`bash: ${parsed.error}`, 'err');
    return;
  }

  let stdin = null;
  for (let i = 0; i < parsed.stages.length; i++) {
    const io = { piped: i < parsed.stages.length - 1, collected: [], stdin, signal };
    await execute(parsed.stages[i], sh.user, io, true);
    stdin = io.collected;
  }
}

async function submit(line) {
  if (pendingAsk) {
    answerAsk(line);
    return;
  }
  if (busy) return;

  appendLine([...promptParts(), line]);
  if (line.trim()) {
    sh.history.push(line);
  }
  historyIndex = sh.history.length;
  draft = '';

  busy = true;
  form.hidden = true;
  controller = new AbortController();

  try {
    await runLine(line, controller.signal);
  } finally {
    busy = false;
    controller = null;
    showPrompt();
  }
}

function cancel() {
  if (pendingAsk) {
    const { question, reject } = pendingAsk;
    pendingAsk = null;
    print(question + '^C');
    input.value = '';
    input.type = 'text';
    input.classList.remove('secret');
    form.hidden = true;
    reject(new DOMException('aborted', 'AbortError'));
    return;
  }
  if (busy) {
    print('^C');
    controller.abort();
    return;
  }

  appendLine([...promptParts(), input.value + '^C']);
  input.value = '';
}

// ─── Tab completion ──────────────────────────────────────────────────────────

function commandNames() {
  const names = new Set(Object.keys(BUILTINS));

  for (const dir of PATH) {
    const { node } = find(sh.fs, dir, sh.user);
    if (node && node.type === 'dir') {
      Object.keys(node.children).forEach((name) => names.add(name));
    }
  }

  return [...names];
}

function pathNames(word) {
  const slash = word.lastIndexOf('/');
  const dirPart = slash >= 0 ? word.slice(0, slash + 1) : '';
  const expanded = dirPart.startsWith('~') ? sh.home() + dirPart.slice(1) : dirPart;
  const { node } = findFollowing(sh.fs, sh.absolute(expanded || '.'), sh.user);

  if (!node || node.type !== 'dir' || !canRead(node, sh.user)) {
    return [];
  }

  return Object.entries(node.children).map(([name, child]) => dirPart + name + (child.type === 'dir' ? '/' : ''));
}

function commonPrefix(words) {
  return words.reduce((prefix, word) => {
    let i = 0;
    while (i < prefix.length && prefix[i] === word[i]) i++;
    return prefix.slice(0, i);
  });
}

function complete() {
  const value = input.value;
  const wordStart = Math.max(value.lastIndexOf(' '), value.lastIndexOf('|')) + 1;
  const word = value.slice(wordStart);
  const isCommand = value.slice(0, wordStart).replace(/.*\|/, '').trim() === '';

  const candidates = isCommand && !word.includes('/') ? commandNames() : pathNames(word);
  const showHidden = word.slice(word.lastIndexOf('/') + 1).startsWith('.');
  const matches = candidates
    .filter((c) => c.startsWith(word))
    .filter((c) => showHidden || !c.slice(c.lastIndexOf('/', c.length - 2) + 1).startsWith('.'))
    .sort();

  if (matches.length === 0) return;

  if (matches.length === 1) {
    const done = matches[0];
    input.value = value.slice(0, wordStart) + done + (done.endsWith('/') ? '' : ' ');
    return;
  }

  const prefix = commonPrefix(matches);
  if (prefix.length > word.length) {
    input.value = value.slice(0, wordStart) + prefix;
    return;
  }

  appendLine([...promptParts(), value]);
  const grid = document.createElement('div');
  grid.className = 'ls-grid';
  grid.append(...matches.map((m) => {
    const span = document.createElement('span');
    span.textContent = m.slice(m.lastIndexOf('/', m.length - 2) + 1);
    return span;
  }));
  appendLine([grid]);
}

// ─── Keys ────────────────────────────────────────────────────────────────────

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const line = input.value;
  input.value = '';
  submit(line);
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    if (!pendingAsk) complete();
  } else if (e.key === 'ArrowUp' && !pendingAsk) {
    e.preventDefault();
    if (historyIndex === sh.history.length) draft = input.value;
    historyIndex = Math.max(0, historyIndex - 1);
    input.value = sh.history[historyIndex] ?? draft;
  } else if (e.key === 'ArrowDown' && !pendingAsk) {
    e.preventDefault();
    historyIndex = Math.min(sh.history.length, historyIndex + 1);
    input.value = sh.history[historyIndex] ?? draft;
  } else if (e.ctrlKey && e.key === 'l') {
    e.preventDefault();
    sh.clear();
  } else if (e.ctrlKey && e.key === 'u') {
    e.preventDefault();
    input.value = '';
  }
});

let konamiIndex = 0;

document.addEventListener('keydown', (e) => {
  resetIdle();

  if (disconnected) {
    disconnected = false;
    sh.clear();
    welcome();
    showPrompt();
    e.preventDefault();
    return;
  }

  if (e.ctrlKey && e.key === 'c' && !window.getSelection().toString()) {
    e.preventDefault();
    cancel();
    return;
  }

  konamiIndex = e.key === KONAMI[konamiIndex] ? konamiIndex + 1 : e.key === KONAMI[0] ? 1 : 0;
  if (konamiIndex === KONAMI.length) {
    konamiIndex = 0;
    e.preventDefault();
    input.value = '';
    hyperspace();
    return;
  }

  if (!form.hidden && document.activeElement !== input && !e.ctrlKey && !e.metaKey && !e.altKey) {
    input.focus({ preventScroll: true });
  }
});

document.addEventListener('click', (e) => {
  if (window.getSelection().toString() || e.target.closest('a')) return;
  if (!form.hidden) input.focus({ preventScroll: true });
});

document.addEventListener('paste', (e) => {
  if (form.hidden || e.target === input) return;

  e.preventDefault();
  input.focus({ preventScroll: true });
  input.setRangeText(e.clipboardData.getData('text').replace(/\s+/g, ' ').trim(), input.selectionStart, input.selectionEnd, 'end');
});

document.addEventListener('dblclick', (e) => {
  if (e.target.closest('.line, pre, a, form, .flying-rocket')) return;
  window.getSelection().removeAllRanges();
  meteorShower();
});

window.addEventListener('pageshow', (e) => {
  if (e.persisted) window.location.reload();
});

// ─── The screensaver ─────────────────────────────────────────────────────────

let idleTimer = null;

function resetIdle() {
  clearTimeout(idleTimer);
  if (starfield.screensaver) {
    starfield.screensaver = false;
    document.body.classList.remove('screensaver');
  }
  idleTimer = setTimeout(() => {
    starfield.screensaver = true;
    document.body.classList.add('screensaver');
  }, IDLE_MS);
}

['mousemove', 'mousedown', 'touchstart', 'wheel'].forEach((event) => {
  document.addEventListener(event, resetIdle, { passive: true });
});

// ─── Start ───────────────────────────────────────────────────────────────────

function tagline() {
  const hour = new Date().getHours();

  if (hour < 5) return 'still awake? let\'s beam you somewhere better';
  if (hour < 9) return 'early launch window. pre-launch systems nominal';
  if (hour < 12) return 'somewhere in the universe';
  if (hour < 14) return 'solar apex. perfect orbit for a midday jump';
  if (hour < 18) return 'afternoon drift, riding the solar winds';
  if (hour < 22) return 'twilight protocol. the stars are coming out';

  return 'night shift. somewhere in the universe';
}

function lastLogin() {
  const yesterday = new Date(Date.now() - 26 * 60 * 60 * 1000 - Math.random() * 6 * 60 * 60 * 1000);
  const [weekday, month, day, year] = yesterday.toDateString().split(' ');

  return `Last login: ${weekday} ${month} ${day} ${yesterday.toTimeString().slice(0, 8)} ${year}`;
}

function welcome() {
  if (sessionStorage.getItem('deepspace:restored')) {
    sessionStorage.removeItem('deepspace:restored');
    print('Universe restored from backup. Maybe don\'t do that again.', 'accent');
  }

  const login = print(lastLogin(), 'muted');
  fetch('/ip').then((res) => (res.ok ? res.text() : '')).then((ip) => {
    if (ip.trim()) login.textContent += ` from ${ip.trim()}`;
  }).catch(() => {});

  appendLine(['Type ', cmdLink('help', 'help'), ' to get started, or ', cmdLink('ls', 'ls'), ' to look around.']);
}

document.getElementById('fallback').hidden = true;
document.querySelector('footer.build')?.remove();
document.getElementById('banner-tagline').textContent = tagline();
wireBannerRocket(document.getElementById('banner-rocket'));

welcome();
showPrompt();
resetIdle();
