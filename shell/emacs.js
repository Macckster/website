// A small emacs: C-x C-s saves, C-x C-f opens, C-x C-c quits, C-g cancels.

import { absolute, baseName, canRead, canWrite, file, find, findFollowing, parentPath } from './fs.js';

const SCRATCH = ';; This buffer is for text that is not saved.\n;; To save it anyway, C-x C-s.\n\n';

export function emacs(ctx) {
  return new Promise((resolve) => {
    const screen = document.createElement('div');
    screen.className = 'emacs';
    const text = document.createElement('textarea');
    text.spellcheck = false;
    const modeLine = document.createElement('div');
    modeLine.className = 'emacs-mode-line';
    const minibuffer = document.createElement('div');
    minibuffer.className = 'emacs-minibuffer';
    screen.append(text, modeLine, minibuffer);
    document.body.appendChild(screen);

    let path = null;
    let saved = '';
    let afterCtrlX = false;

    const modified = () => text.value !== saved;

    function updateModeLine() {
      const line = text.value.slice(0, text.selectionStart).split('\n').length;
      const name = path ? baseName(path) : '*scratch*';
      const mode = path ? 'Text' : 'Lisp Interaction';

      modeLine.textContent = `-UUU:${modified() ? '**' : '--'}-  ${name.padEnd(20)} All  L${line}   (${mode})`;
    }

    function message(msg) {
      minibuffer.textContent = msg;
    }

    // Resolves with what was typed, or null after C-g
    function ask(question) {
      return new Promise((answer) => {
        const input = document.createElement('input');
        input.spellcheck = false;
        minibuffer.replaceChildren(question, input);
        input.focus();

        input.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            message('');
            text.focus();
            answer(input.value);
          } else if (e.ctrlKey && e.code === 'KeyG') {
            e.preventDefault();
            message('Quit');
            text.focus();
            answer(null);
          }
        });
      });
    }

    function open(target) {
      const abs = absolute(ctx.sh.cwd, target);
      const { node, error } = findFollowing(ctx.sh.fs, abs, ctx.user);

      if (error === 'No such file or directory') {
        path = abs;
        text.value = '';
        saved = '';
        message('(New file)');
      } else if (error) {
        message(`${target}: ${error}`);
      } else if (node.type === 'dir') {
        message(`${target} is a directory`);
      } else if (node.type !== 'file') {
        message(`${target} is not a text file`);
      } else if (!canRead(node, ctx.user)) {
        message(`Opening input file: Permission denied, ${abs}`);
      } else {
        path = abs;
        text.value = node.text;
        saved = node.text;
        message('');
      }

      text.setSelectionRange(0, 0);
      updateModeLine();
    }

    async function save() {
      if (!path) {
        const name = await ask('File to save in: ');
        if (!name) return;
        path = absolute(ctx.sh.cwd, name);
      }

      const parent = find(ctx.sh.fs, parentPath(path), ctx.user).node;
      const existing = parent && parent.type === 'dir' ? parent.children[baseName(path)] : undefined;
      const allowed = existing ? ctx.user === 'root' || existing.owner === ctx.user : parent && canWrite(parent, ctx.user);

      if (!parent || parent.type !== 'dir') {
        message(`Opening output file: No such file or directory, ${path}`);
      } else if (existing && existing.type !== 'file') {
        message(`${path} is not a text file`);
      } else if (!allowed) {
        message(`Opening output file: Permission denied, ${path}`);
      } else {
        if (existing) {
          existing.text = text.value;
        } else {
          parent.children[baseName(path)] = file(text.value, { owner: ctx.user });
        }
        saved = text.value;
        message(`Wrote ${path}`);
      }

      updateModeLine();
    }

    async function quit() {
      if (modified() && path) {
        const answer = await ask('Modified buffers exist; exit anyway? (yes or no) ');
        if (answer !== 'yes') return;
      }

      screen.remove();
      resolve();
    }

    async function metaX() {
      const command = await ask('M-x ');

      if (command === null) return;
      if (command === 'save-buffer') return save();
      if (command === 'kill-emacs') return quit();
      if (command === 'butterfly') {
        message('Amazing physics going on...');
        setTimeout(() => message('Successfully flipped one bit!'), 1500);
        return;
      }

      message(`[No match: ${command}]`);
    }

    function killLine() {
      const start = text.selectionStart;
      const end = text.value.indexOf('\n', start);
      const stop = end === start ? end + 1 : end === -1 ? text.value.length : end;

      text.setRangeText('', start, stop, 'start');
    }

    function moveToLineEdge(toEnd) {
      const at = text.selectionStart;
      const position = toEnd
        ? (text.value.indexOf('\n', at) + 1 || text.value.length + 1) - 1
        : text.value.lastIndexOf('\n', at - 1) + 1;

      text.setSelectionRange(position, position);
    }

    text.addEventListener('keydown', (e) => {
      if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;

      if (!e.ctrlKey && !e.altKey) {
        if (afterCtrlX && e.key.length === 1) {
          e.preventDefault();
          afterCtrlX = false;
          message(`C-x ${e.key} is undefined`);
        }
        return;
      }

      // Keep the shell's own Ctrl+C and Ctrl+L away from the editor
      e.stopPropagation();
      const key = e.code.replace('Key', '').toLowerCase();

      if (e.altKey && key === 'x') {
        e.preventDefault();
        metaX();
        return;
      }

      if (afterCtrlX) {
        e.preventDefault();
        afterCtrlX = false;
        message('');
        if (key === 's') save();
        else if (key === 'c') quit();
        else if (key === 'f') ask('Find file: ').then((name) => name && open(name));
        else message(`C-x C-${key} is undefined`);
        return;
      }

      const handlers = {
        x: () => { afterCtrlX = true; message('C-x-'); },
        g: () => message('Quit'),
        a: () => moveToLineEdge(false),
        e: () => moveToLineEdge(true),
        k: killLine,
      };
      if (handlers[key]) {
        e.preventDefault();
        handlers[key]();
        updateModeLine();
      }
    });

    ['input', 'keyup', 'click'].forEach((event) => text.addEventListener(event, updateModeLine));

    if (ctx.args[0]) {
      open(ctx.args[0]);
    } else {
      text.value = SCRATCH;
      saved = SCRATCH;
      text.setSelectionRange(SCRATCH.length, SCRATCH.length);
    }
    if (!minibuffer.textContent) {
      message('C-x C-s save, C-x C-f open a file, C-x C-c quit');
    }

    updateModeLine();
    text.focus();
  });
}
