// Everything on the pretend machine.

import { bin, dir, file, link, symlink } from './fs.js';
import * as cmd from './commands.js';
import * as egg from './eggs.js';
import { emacs } from './emacs.js';

const README = `Welcome aboard, guest.

This is the home page of deepspace, and you are in a shell. The links in
this directory are the site's pages: open one (or cd into it) to go there,
or cat a cheat sheet to read it right here.

  ls             what's here           help       every command
  open tools     the tools page        man git    the git cheat sheet

The site's endpoints work from here too: ip, dig, ipcalc, cron, tz, tzs,
uuidgen, or curl any path. From a real terminal: curl -L ${window.location.host}

Not everything on this machine is in the help. Look around.
`;

const BASH_HISTORY = `ls -la
cat /var/log/warp-core.log
sudo systemctl restart warp-core
ad-astra-42
clear
sudo systemctl status warp-core
cd /bin
ls
./hyperspace
exit
`;

const BASHRC = `# ~/.bashrc
export PS1='\\u@\\h:\\w\\$ '
alias ll='ls -l'
# TODO: stop writing passwords where people can find them
`;

const WARP_CORE_LOG = `Dec 19 03:12:44 deepspace warp-core[42]: antimatter containment at 99.7%
Dec 19 03:12:45 deepspace warp-core[42]: dilithium matrix realigned
Dec 19 03:14:02 deepspace warp-core[42]: WARNING: plasma flow irregular in nacelle 2
Dec 19 03:14:03 deepspace warp-core[42]: core breach averted (this time)
Dec 19 03:20:17 deepspace systemd[1]: Stopping warp-core.service...
Dec 19 03:20:19 deepspace systemd[1]: Started warp-core.service.
`;

const AUTH_LOG = `Dec 19 03:19:58 deepspace sudo: guest : 1 incorrect password attempt ; TTY=pts/0 ; PWD=/home/guest ; USER=root ; COMMAND=/usr/bin/systemctl restart warp-core
Dec 19 03:20:16 deepspace sudo: guest : TTY=pts/0 ; PWD=/home/guest ; USER=root ; COMMAND=/usr/bin/systemctl restart warp-core
`;

const PASSWD = `root:x:0:0:root:/root:/bin/bash
guest:x:1000:1000:guest:/home/guest:/bin/bash
hal:x:9000:9000:HAL 9000:/nonexistent:/usr/sbin/nologin
`;

const SHADOW = `root:$6$stardust$Zm9yIHRoZSBjdXJpb3VzOiB0aGVyZSBpcyBubyBoYXNoIGhlcmU:20441:0:99999:7:::
guest:$6$comet$c2FtZSBwYXNzd29yZCBhcyByb290LCBkb24ndCB0ZWxsIGFueW9uZQ:20441:0:99999:7:::
hal:!:20441:0:99999:7:::
`;

const SUDOERS = `root    ALL=(ALL:ALL) ALL
guest   ALL=(ALL:ALL) ALL
hal     ALL=(ALL) NOPASSWD: /usr/bin/open-pod-bay-doors   # I'm sorry, Dave.
`;

const OS_RELEASE = `NAME="DeepSpace GNU/Linux"
VERSION="42 (Infinity)"
ID=deepspace
PRETTY_NAME="DeepSpace GNU/Linux 42 (Infinity)"
HOME_URL="https://${window.location.host}/"
`;

const ROOT_FLAG = `You are root. Well done, commander.

The whole machine is yours now: /etc/shadow, /etc/sudoers, the lot.

One thing. Whatever you do, do NOT run

    rm -rf /

It would take the whole universe with it.
`;

const STARS = [
  'achernar', 'acrux', 'adhara', 'aldebaran', 'algol', 'alioth', 'alnair', 'alnilam', 'alnitak', 'alphard',
  'altair', 'antares', 'arcturus', 'bellatrix', 'betelgeuse', 'canopus', 'capella', 'castor', 'deneb', 'denebola',
  'diphda', 'dubhe', 'elnath', 'eltanin', 'enif', 'fomalhaut', 'gacrux', 'hadar', 'hamal', 'kochab',
  'menkar', 'merak', 'mintaka', 'mira', 'mirach', 'mirfak', 'mizar', 'naos', 'nunki', 'peacock',
  'polaris', 'pollux', 'procyon', 'rasalhague', 'regulus', 'rigel', 'sabik', 'sadr', 'saiph', 'scheat',
  'schedar', 'shaula', 'sirius', 'spica', 'suhail', 'thuban', 'vega', 'wezen', 'zubenelgenubi', 'zosma',
];

const LIBRARIES = [
  'libacl', 'libattr', 'libaudit', 'libblkid', 'libbz2', 'libc', 'libcap', 'libcom_err', 'libcrypt', 'libcrypto',
  'libdbus-1', 'libdilithium', 'libexpat', 'libffi', 'libgcc_s', 'libgcrypt', 'libgmp', 'libgnutls', 'libgpg-error', 'libhyperdrive',
  'libidn2', 'libkmod', 'liblz4', 'liblzma', 'libm', 'libmount', 'libncursesw', 'libnettle', 'libpam', 'libpcre2-8',
  'libplasma', 'libreadline', 'libseccomp', 'libselinux', 'libssl', 'libstdc++', 'libsystemd', 'libtinfo', 'libudev', 'libuuid',
  'libwarp', 'libz', 'libzstd',
];

function starFiles() {
  const stars = {};
  for (const name of STARS) {
    stars[name] = file(`${name}: still burning\n`);
  }

  return stars;
}

function libraryFiles() {
  const libraries = {};
  for (const name of LIBRARIES) {
    libraries[`${name}.so`] = symlink(`${name}.so.1`);
    libraries[`${name}.so.1`] = symlink(`${name}.so.1.0.0`);
    libraries[`${name}.so.1.0.0`] = file('\x7fELF\n');
  }

  return libraries;
}

function pageLinks(site) {
  const links = {};
  for (const page of site.pages) {
    links[page.name] = link(page.href, { owner: 'guest' });
  }
  links.github = link('/gh', { owner: 'guest' });

  return links;
}

export function buildTree(site) {
  return dir({
    bin: dir({
      comet: bin(egg.comet, null, { strings: 'there and back again' }),
      hl3: bin(egg.hl3, null, { strings: 'Freeman' }),
      hyperspace: bin(egg.hyperspaceProgram, null, { strings: 'up up down down left right left right b a' }),
      iddqd: bin(egg.iddqd, null, { strings: 'Degreelessness Mode On' }),
      idkfa: bin(egg.idkfa, null, { strings: 'Very Happy Ammo Added' }),
      meteor: bin(egg.meteor, null, { strings: 'double-click the sky' }),
      moonwalk: bin(egg.moonwalk, null, { strings: 'hee-hee' }),
      rocket: bin(egg.rocket, null, { strings: '/rocket.png' }),
      space: bin(egg.space, null, { strings: 'nebula' }),
      spiral: bin(egg.spiral, null, { strings: 'round and round' }),
      theworld: symlink('zawarudo'),
      tiny: bin(egg.tiny, null, { strings: 'honey, I shrunk the rocket' }),
      zawarudo: bin(egg.zawarudo, null, { strings: 'Toki yo tomare' }),
    }),
    boot: dir({
      'vmlinuz-6.12.0-deepspace': file('\x7fELF\n'),
      grub: dir({
        'grub.cfg': file('menuentry "DeepSpace GNU/Linux" {\n    linux /boot/vmlinuz-6.12.0-deepspace root=/dev/void ro quiet splash\n}\n'),
      }),
    }),
    dev: dir({
      null: file(''),
      random: file('4\n'), // chosen by fair dice roll
      tty: file(''),
      zero: file(''),
    }),
    etc: dir({
      hostname: file('deepspace\n'),
      motd: file('Welcome to deepspace. Unauthorised access is, frankly, encouraged.\n'),
      'os-release': file(OS_RELEASE),
      passwd: file(PASSWD),
      shadow: file(SHADOW, { secret: true }),
      sudoers: file(SUDOERS, { secret: true }),
    }),
    home: dir({
      guest: dir({
        '.bash_history': file(BASH_HISTORY, { owner: 'guest' }),
        '.bashrc': file(BASHRC, { owner: 'guest' }),
        README: file(README, { owner: 'guest' }),
        ...pageLinks(site),
      }, { owner: 'guest' }),
    }),
    proc: dir({
      cpuinfo: file('model name\t: Warp Core (∞)\ncpu MHz\t\t: 299792.458\nflags\t\t: ftl hyperdrive tachyon\n'),
      version: file('Linux version 6.12.0-deepspace (gcc 14.2) #1 SMP PREEMPT_DYNAMIC\n'),
    }),
    root: dir({
      'flag.txt': file(ROOT_FLAG, { secret: true }),
    }, { secret: true }),
    tmp: dir({}, { owner: 'guest' }),
    usr: dir({
      bin: dir({
        cat: bin(cmd.cat, 'print a file, or read a cheat sheet here'),
        clear: bin((ctx) => ctx.sh.clear(), 'clear the screen (or ctrl+l)'),
        cron: bin(cmd.cron, 'explain a cron line: cron "*/15 9-17 * * 1-5"'),
        curl: bin(cmd.curl, 'fetch a path of this site: curl /headers'),
        date: bin(cmd.date, 'print the date'),
        dig: bin(cmd.dig, 'DNS lookup: dig example.com mx'),
        emacs: bin(emacs, 'an editor: emacs file.txt (C-x C-c to quit)'),
        git: bin(cmd.git, 'git log: the commit this site was built from'),
        grep: bin(cmd.grep, 'filter lines: tzs | grep -i berlin'),
        head: bin(cmd.head, 'the first lines'),
        hostname: bin(cmd.hostname, 'the name of this machine'),
        id: bin(cmd.id, 'who you are, in numbers'),
        ip: bin(cmd.ip, 'your public IP address, and what it says about you'),
        ipcalc: bin(cmd.ipcalc, 'subnet calculator: ipcalc 10.0.0.0/22'),
        jwt: bin(cmd.jwt, 'decode a JWT (in your browser)'),
        ls: bin(cmd.ls, 'list a directory (-a, -l)'),
        make: bin(cmd.make, 'build something'),
        man: bin(cmd.man, 'explain a command, or open a cheat sheet: man git'),
        mkdir: bin(cmd.mkdir, 'make a directory'),
        nano: bin(cmd.editor, 'an editor'),
        neofetch: bin(cmd.neofetch, 'about this machine'),
        open: bin(cmd.open, 'go to a page: open tools'),
        reboot: bin(cmd.reboot, 'reboot the machine'),
        rm: bin(cmd.rm, 'remove files'),
        su: bin(cmd.su, 'become root'),
        sudo: bin(cmd.sudo, 'run a command as root'),
        touch: bin(cmd.touch, 'make an empty file'),
        tz: bin(cmd.tz, 'convert times: tz 15:00 Europe/Berlin'),
        tzs: bin(cmd.tzs, 'list timezones: tzs berlin'),
        uname: bin(cmd.uname, 'the kernel (-a for all of it)'),
        uptime: bin(cmd.uptime, 'how long you have been here'),
        uuidgen: bin(cmd.uuidgen, 'random UUIDs: uuidgen 5 -7'),
        vi: bin(cmd.editor, 'an editor'),
        vim: bin(cmd.editor, 'an editor'),
        warp: bin(egg.warp, 'jump somewhere else on the web'),
        wc: bin(cmd.wc, 'count lines, words and characters'),
        which: bin(cmd.which, 'where a command lives'),
        whoami: bin(cmd.whoami, 'who you are'),
      }),
      games: dir({
        cowsay: bin(cmd.cowsay, 'a cow says something'),
        fortune: bin(cmd.fortune, 'a fortune'),
      }),
      lib: dir(libraryFiles()),
      share: dir({
        fonts: dir({
          'ibm-plex-mono-latin-400-normal.woff2': file('wOF2\n'),
          'ibm-plex-mono-latin-600-normal.woff2': file('wOF2\n'),
        }),
        stars: dir(starFiles()),
        themes: dir({
          'deepspace.css': file('/* how all of this looks */\n'),
        }),
      }),
    }),
    var: dir({
      log: dir({
        'auth.log': file(AUTH_LOG),
        'warp-core.log': file(WARP_CORE_LOG),
      }),
    }),
  });
}
