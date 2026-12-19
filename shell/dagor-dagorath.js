// rm -rf / as root. The cookie makes the middleware serve rescue.html for every page.

import { baseName, find, parentPath, walkDeepestFirst } from './fs.js';
import { killStars } from './stars.js';

const VOID_COOKIE = 'deepspace=void';

const STAR_COUNT = 350;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function breakStyles() {
  for (const sheet of document.styleSheets) {
    sheet.disabled = true;
  }
  document.querySelectorAll('canvas').forEach((canvas) => { canvas.hidden = true; });
}

const PANIC = `[    4.204242] Kernel panic - not syncing: Attempted to kill init! exitcode=0x00007f00
[    4.204242] CPU: 0 PID: 1 Comm: bash Not tainted 6.12.0-deepspace #1
[    4.204242] Hardware name: The Observable Universe/Milky Way, BIOS 13.8.0 01/01/0000
[    4.204242] Call Trace:
[    4.204242]  <TASK>
[    4.204242]  dump_stack_lvl+0x5d/0x80
[    4.204242]  panic+0x118/0x2f0
[    4.204242]  do_exit.cold+0x15/0x15
[    4.204242]  rm_rf_slash+0x42/0x42 [universe]
[    4.204242]  warp_core_shutdown+0x1e/0x30 [hyperdrive]
[    4.204242]  entry_SYSCALL_64_after_hwframe+0x76/0x7e
[    4.204242]  </TASK>
[    4.204242] Kernel Offset: disabled
[    4.204242] ---[ end Kernel panic - not syncing: Attempted to kill init! exitcode=0x00007f00 ]---`;

function kernelPanic() {
  const screen = document.createElement('pre');
  screen.style.cssText = 'position:fixed;inset:0;margin:0;padding:1rem;background:#000;color:#c8c8c8;' +
    'font:14px/1.45 monospace;white-space:pre-wrap;overflow:hidden;z-index:9999';
  screen.textContent = PANIC;

  document.body.replaceChildren(screen);
  document.body.style.background = '#000';

  setTimeout(() => window.location.reload(), 7000);
}

export async function endOfTheWorld(ctx) {
  const everything = walkDeepestFirst(ctx.sh.fs, '/').filter(({ path }) => path !== '/');
  const starFiles = everything.filter(({ path }) => path.startsWith('/usr/share/stars/')).length;
  const starsPerFile = Math.ceil(STAR_COUNT / starFiles);

  document.cookie = `${VOID_COOKIE}; path=/; max-age=86400; samesite=lax`;

  for (const { path, node } of everything) {
    const parent = find(ctx.sh.fs, parentPath(path), 'root').node;
    delete parent.children[baseName(path)];

    ctx.print(node.type === 'dir' ? `removed directory '${path}'` : `removed '${path}'`);

    if (path.startsWith('/usr/share/stars/')) {
      killStars(starsPerFile);
    }
    if (path === '/usr/share/fonts') {
      document.body.classList.add('no-fonts');
    }
    if (path === '/usr/share/themes') {
      breakStyles();
    }

    await sleep(path.startsWith('/usr/lib/') ? 3 : 12);
  }

  setTimeout(kernelPanic, 9000);
}
