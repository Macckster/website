// Easter eggs: the /bin programs, plus the Konami code, meteors and banner rocket tricks.

import { starfield } from './stars.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function playAnimation(el, animation) {
  return new Promise((resolve) => {
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = animation;
    el.addEventListener('animationend', () => resolve(), { once: true });
  });
}

// ─── The banner rocket ───────────────────────────────────────────────────────

const TRICKS = [
  'spin 0.8s ease-in-out',
  'spinFast 1.2s ease-in-out',
  'wobble 0.9s ease-in-out',
  'flip 0.9s ease-in-out',
  'bounce 1s ease-in-out',
  'glitch 0.8s steps(1)',
  'orbit 1.2s ease-in-out',
  'zigzag 1s ease-in-out',
  'shrinkGrow 0.9s ease-in-out',
  'tiltShake 0.9s ease-in-out',
];

const FLOAT = 'float 2s ease-in-out infinite';

let trickQueue = [];
let trickRunning = false;
let clickCount = 0;
let clickResetTimer = null;

async function runTricks(rocket) {
  trickRunning = true;

  while (trickQueue.length > 0) {
    await playAnimation(rocket, trickQueue.shift());
  }

  trickRunning = false;
  rocket.style.animation = FLOAT;
}

async function rocketRage(rocket) {
  trickRunning = true;
  rocket.style.animation = 'glitch 0.15s steps(1) infinite';

  const overlay = document.getElementById('rage-overlay');
  overlay.classList.remove('active');
  void overlay.offsetWidth;
  overlay.classList.add('active');

  await sleep(1500);

  overlay.classList.remove('active');
  trickRunning = false;
  rocket.style.animation = FLOAT;
}

function onRocketClick(rocket) {
  clickCount++;
  clearTimeout(clickResetTimer);
  clickResetTimer = setTimeout(() => { clickCount = 0; }, 2000);

  if (clickCount === 10) {
    clickCount = 0;
    trickQueue = [];
    rocketRage(rocket);
    return;
  }

  const last = trickQueue[trickQueue.length - 1];
  let pick;
  do {
    pick = TRICKS[Math.floor(Math.random() * TRICKS.length)];
  } while (pick === last);

  trickQueue.push(pick);
  if (!trickRunning) runTricks(rocket);
}

function ejectPilot(rocket) {
  const rect = rocket.getBoundingClientRect();
  const pilot = document.createElement('div');
  pilot.className = 'pilot';
  pilot.textContent = '🧑‍🚀';
  pilot.style.left = rect.left + rect.width / 2 + 'px';
  pilot.style.top = rect.top + rect.height * 0.15 + 'px';
  document.body.appendChild(pilot);

  requestAnimationFrame(() => requestAnimationFrame(() => pilot.classList.add('eject')));
  setTimeout(() => pilot.remove(), 2500);
  playAnimation(rocket, 'wobble 0.6s ease-in-out').then(() => { rocket.style.animation = FLOAT; });
}

function refuel() {
  const bar = document.createElement('pre');
  bar.className = 'fuel-bar';
  document.body.appendChild(bar);

  let percent = 0;
  const timer = setInterval(() => {
    percent = Math.min(percent + 5, 100);
    const filled = percent / 5;
    bar.textContent = `fueling [${'#'.repeat(filled)}${'.'.repeat(20 - filled)}] ${percent}%`;

    if (percent === 100) {
      clearInterval(timer);
      bar.textContent = 'ready for launch';
      setTimeout(() => bar.remove(), 1200);
    }
  }, 80);
}

export function wireBannerRocket(rocket) {
  const menu = document.getElementById('ctx-menu');

  rocket.style.animation = FLOAT;
  rocket.addEventListener('click', () => onRocketClick(rocket));

  rocket.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    menu.style.left = Math.min(e.clientX, window.innerWidth - 180) + 'px';
    menu.style.top = Math.min(e.clientY, window.innerHeight - 110) + 'px';
    menu.hidden = false;
  });
  document.addEventListener('click', () => { menu.hidden = true; });

  menu.querySelector('[data-action="eject"]').addEventListener('click', () => ejectPilot(rocket));
  menu.querySelector('[data-action="refuel"]').addEventListener('click', refuel);
}

// ─── Hyperspace (Konami code, or /bin/hyperspace) ────────────────────────────

const HYPERSPACE_MS = 4200;

export function hyperspace() {
  const overlay = document.getElementById('hyperspace-overlay');
  const canvas = document.getElementById('hyperspace-canvas');
  const text = document.getElementById('hyperspace-text');
  const ctx = canvas.getContext('2d');

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  const stars = Array.from({ length: 260 }, () => ({
    angle: Math.random() * Math.PI * 2,
    dist: Math.random() * 0.25 + 0.02,
    speed: Math.random() * 0.012 + 0.006,
    size: Math.random() * 1.5 + 0.5,
    hue: Math.random() < 0.7 ? 40 : 20, // amber or orange
  }));

  let startTime = null;
  let rafId;

  function drawFrame(ts) {
    if (!startTime) startTime = ts;
    const elapsed = ts - startTime;
    const t = Math.min(elapsed / HYPERSPACE_MS, 1);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const speed = t < 0.4 ? (t / 0.4) * 8 : 8 - ((t - 0.4) / 0.6) * 3;

    for (const s of stars) {
      s.dist += s.speed * speed * 0.016;
      if (s.dist > 1.5) {
        s.dist = Math.random() * 0.05;
        s.angle = Math.random() * Math.PI * 2;
      }

      const x = cx + Math.cos(s.angle) * s.dist * cx * 2;
      const y = cy + Math.sin(s.angle) * s.dist * cy * 2;
      const streak = s.dist * speed * 28;
      const x0 = cx + Math.cos(s.angle) * (s.dist * cx * 2 - streak);
      const y0 = cy + Math.sin(s.angle) * (s.dist * cy * 2 - streak);

      const gradient = ctx.createLinearGradient(x0, y0, x, y);
      gradient.addColorStop(0, `hsla(${s.hue},100%,85%,0)`);
      gradient.addColorStop(1, `hsla(${s.hue},100%,90%,${Math.min(s.dist * 3, 1)})`);

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x, y);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = s.size * (1 + s.dist * 2);
      ctx.stroke();
    }

    if (elapsed < HYPERSPACE_MS) {
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  document.body.style.animation = 'hsBodyShake 0.12s ease-in-out 5';
  overlay.hidden = false;
  overlay.style.animation = `hsOverlayIn ${HYPERSPACE_MS}ms ease-in-out forwards`;
  overlay.classList.add('active');
  text.style.animation = `hsTextIn ${HYPERSPACE_MS}ms ease-in-out forwards`;
  rafId = requestAnimationFrame(drawFrame);

  return sleep(HYPERSPACE_MS + 100).then(() => {
    cancelAnimationFrame(rafId);
    overlay.classList.remove('active');
    overlay.hidden = true;
    overlay.style.animation = '';
    text.style.animation = '';
    document.body.style.animation = '';
  });
}

// ─── Meteor shower (double-click the sky, or /bin/meteor) ────────────────────

let meteorRaf = null;

export function meteorShower() {
  const canvas = document.getElementById('meteor-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const W = canvas.width;
  const H = canvas.height;

  const particles = [];
  const comets = Array.from({ length: 10 + Math.floor(Math.random() * 5) }, (_, i) => {
    const angle = Math.PI / 4 + (Math.random() - 0.5) * 0.7;
    const speed = 9 + Math.random() * 8;
    const fromTop = Math.random() < 0.6;

    return {
      x: fromTop ? Math.random() * W : -20,
      y: fromTop ? -20 : Math.random() * H * 0.6,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      hue: Math.random() < 0.6 ? 40 : Math.random() < 0.5 ? 20 : 200,
      size: 1.5 + Math.random() * 2,
      delay: i * 90,
      dead: false,
      trail: [],
    };
  });

  let startTime = null;
  if (meteorRaf) cancelAnimationFrame(meteorRaf);

  function tick(ts) {
    if (!startTime) startTime = ts;
    const elapsed = ts - startTime;
    let anyAlive = false;

    ctx.clearRect(0, 0, W, H);

    for (const c of comets) {
      if (elapsed < c.delay) {
        anyAlive = true;
        continue;
      }
      if (c.dead) continue;

      c.x += c.vx;
      c.y += c.vy;
      c.trail.push({ x: c.x, y: c.y });
      if (c.trail.length > 28) c.trail.shift();

      if (c.x > W + 60 || c.y > H + 60 || c.x < -60) {
        c.dead = true;
        continue;
      }
      anyAlive = true;

      for (let i = 1; i < c.trail.length; i++) {
        const progress = i / c.trail.length;
        ctx.beginPath();
        ctx.moveTo(c.trail[i - 1].x, c.trail[i - 1].y);
        ctx.lineTo(c.trail[i].x, c.trail[i].y);
        ctx.strokeStyle = `hsla(${c.hue},100%,85%,${progress * 0.9})`;
        ctx.lineWidth = c.size * progress;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.size * 5);
      glow.addColorStop(0, `hsla(${c.hue},100%,100%,0.9)`);
      glow.addColorStop(0.4, `hsla(${c.hue},100%,80%,0.4)`);
      glow.addColorStop(1, `hsla(${c.hue},100%,70%,0)`);
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.size * 5, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();

      if (Math.random() < 0.35) {
        particles.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 2.5, vy: (Math.random() - 0.5) * 2.5, life: 1, hue: c.hue });
      }
    }

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= 0.04;
      if (p.life <= 0) continue;

      anyAlive = true;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.life * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue},100%,85%,${p.life})`;
      ctx.fill();
    }

    if (anyAlive) {
      meteorRaf = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, W, H);
      meteorRaf = null;
    }
  }

  meteorRaf = requestAnimationFrame(tick);
}

// ─── The /bin programs ───────────────────────────────────────────────────────

export async function hyperspaceProgram(ctx) {
  ctx.print('engaging hyperdrive...', 'accent');
  await hyperspace();
}

export function meteor(ctx) {
  ctx.print('incoming!', 'accent');
  meteorShower();
}

let godModeTimer = null;

export function iddqd(ctx) {
  ctx.print('IDDQD', 'doom big');
  ctx.print('Degreelessness Mode On', 'doom');

  document.body.classList.add('god-mode');
  clearTimeout(godModeTimer);
  godModeTimer = setTimeout(() => document.body.classList.remove('god-mode'), 3600);
}

let ammoTimer = null;

export function idkfa(ctx) {
  ctx.print('IDKFA', 'ammo big');
  ctx.print('Very Happy Ammo Added', 'ammo');

  document.body.classList.add('ammo-mode');
  clearTimeout(ammoTimer);
  ammoTimer = setTimeout(() => document.body.classList.remove('ammo-mode'), 3200);
}

const HL3_LINES = [
  'λ Half-Life 3? λ',
  'λ HL3 Confirmed λ',
  'λ It\'s Real λ',
  'λ Freeman Lives λ',
  'λ The Wait Is Over λ',
  'λ G-Man Was Right λ',
];

export async function hl3(ctx) {
  const message = HL3_LINES[Math.floor(Math.random() * HL3_LINES.length)];
  const line = ctx.print('', 'hl3 big');

  for (const char of message) {
    if (line) line.textContent += char;
    await sleep(65);
  }
}

export async function zawarudo(ctx) {
  const sfx = new Audio('/zawarudo.mp3');
  sfx.volume = 0.3;
  sfx.play().catch(() => {});

  const tint = document.createElement('div');
  tint.className = 'timestop-tint';
  document.body.appendChild(tint);
  requestAnimationFrame(() => requestAnimationFrame(() => tint.classList.add('active')));

  starfield.frozen = true;
  document.body.classList.add('time-stop');
  ctx.print('ZA WARUDO!', 'timestop big');
  ctx.print('Toki yo tomare.', 'timestop');

  await sleep(2900);
  ctx.print('Soshite toki wa ugokidasu.', 'timestop');

  await sleep(600);
  tint.classList.add('resume');
  document.body.classList.remove('time-stop');
  starfield.frozen = false;

  await sleep(600);
  tint.remove();
}

export function space(ctx) {
  const on = document.body.classList.toggle('nebula');
  const title = document.getElementById('banner-title');

  if (on && !title.querySelector('.wave-char')) {
    const chars = [...title.textContent].map((char, i) => {
      const span = document.createElement('span');
      span.className = 'wave-char';
      span.style.animationDelay = `${i * 0.08}s`;
      span.textContent = char;
      return span;
    });
    title.replaceChildren(...chars);
  }

  ctx.print(on ? 'drifting into the nebula' : 'out of the nebula', on ? 'nebula-text' : 'muted');
}

// ─── Small rockets that do one thing ─────────────────────────────────────────

const MINI_ROCKET = [
  '   /\\',
  '  |  |',
  '  |()|',
  ' /|  |\\',
  '/_|__|_\\',
  '  /||\\',
].join('\n');

function printMiniRocket(ctx) {
  const rocket = document.createElement('pre');
  rocket.className = 'mini-rocket';
  rocket.textContent = MINI_ROCKET;
  ctx.printNode(rocket);

  return rocket;
}

export async function spiral(ctx) {
  ctx.print('spiral mode', 'accent');
  await playAnimation(printMiniRocket(ctx), 'spiral 1.4s cubic-bezier(0.4,0,0.6,1)');
}

export async function moonwalk(ctx) {
  ctx.print('moonwalk', 'accent');
  await playAnimation(printMiniRocket(ctx), 'moonwalk 1.4s ease-in-out');
}

export async function tiny(ctx) {
  ctx.print('tiny mode', 'accent');
  await playAnimation(printMiniRocket(ctx), 'tinyMode 2s ease-in-out');
}

export async function comet(ctx) {
  ctx.print('comet!', 'accent');
  const rocket = printMiniRocket(ctx);

  rocket.style.transition = 'transform 0.8s cubic-bezier(0.2,0,1,0.8), opacity 0.4s ease-in 0.4s';
  rocket.style.transform = 'translateX(70vw) translateY(-40vh) rotate(45deg) scale(0.15)';
  rocket.style.opacity = '0';
  await sleep(950);

  rocket.style.transition = 'none';
  rocket.style.transform = 'translateX(-70vw) translateY(30vh) rotate(-20deg) scale(0.15)';
  await sleep(50);

  rocket.style.transition = 'transform 1s cubic-bezier(0,0,0.4,1), opacity 0.6s ease-out';
  rocket.style.transform = 'none';
  rocket.style.opacity = '1';
  await sleep(1000);
}

// ─── /bin/rocket: the real rocket takes a lap around the screen ──────────────

function randomWaypoint() {
  return {
    x: window.innerWidth * (0.1 + Math.random() * 0.8),
    y: window.innerHeight * (0.1 + Math.random() * 0.8),
  };
}

export function rocket(ctx) {
  ctx.print('liftoff', 'accent');

  const holder = document.createElement('div');
  holder.className = 'flying-rocket';
  const img = document.createElement('img');
  img.src = '/rocket.png';
  img.alt = '';
  holder.appendChild(img);
  document.body.appendChild(holder);

  img.addEventListener('click', (e) => {
    e.stopPropagation();
    playAnimation(img, TRICKS[Math.floor(Math.random() * TRICKS.length)]);
  });

  const waypoints = Array.from({ length: 6 }, randomWaypoint);
  waypoints.push({ x: window.innerWidth + 200, y: -200 }); // and away

  let x = -80;
  let y = window.innerHeight * 0.8;
  let heading = -Math.PI / 4;
  const speed = 7;
  const maxTurn = 0.07;
  const startedAt = performance.now();

  function fly() {
    const target = waypoints[0];
    const wanted = Math.atan2(target.y - y, target.x - x);
    const turn = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading));
    heading += Math.max(-maxTurn, Math.min(maxTurn, turn));

    x += Math.cos(heading) * speed;
    y += Math.sin(heading) * speed;

    if (Math.hypot(target.x - x, target.y - y) < 80) {
      waypoints.shift();
    }

    // The picture points up; heading 0 points right
    holder.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${heading + Math.PI / 2}rad)`;

    const timedOut = performance.now() - startedAt > 25000;
    if (waypoints.length === 0 || timedOut) {
      holder.remove();
      return;
    }
    requestAnimationFrame(fly);
  }

  requestAnimationFrame(fly);
}

// ─── /usr/bin/warp: jump somewhere else on the web ───────────────────────────

const DESTINATIONS = [
  { url: 'https://www.reddit.com', label: 'Reddit' },
  { url: 'https://duckduckgo.com', label: 'DuckDuckGo' },
  { url: 'https://news.ycombinator.com', label: 'Hacker News' },
  { url: 'https://xkcd.com', label: 'xkcd' },
  { url: 'https://wikipedia.org', label: 'Wikipedia' },
  { url: 'https://www.torproject.org/', label: 'Tor Project' },
];

export async function warp(ctx) {
  const wanted = ctx.args.join(' ').toLowerCase();
  const chosen = DESTINATIONS.find((d) => d.label.toLowerCase().includes(wanted || '\0'));
  const destination = chosen || DESTINATIONS[Math.floor(Math.random() * DESTINATIONS.length)];

  ctx.print('charging warp drive (ctrl+c to abort)', 'muted');
  const bar = ctx.print('');

  for (let percent = 0; percent <= 100; percent += 5) {
    if (ctx.signal.aborted) {
      throw new DOMException('aborted', 'AbortError');
    }
    const filled = percent / 5;
    if (bar) bar.textContent = `[${'#'.repeat(filled)}${'.'.repeat(20 - filled)}] ${percent}%`;
    await sleep(70);
  }

  ctx.print(`warping to ${destination.label}`, 'accent');

  const bannerRocket = document.getElementById('banner-rocket');
  playAnimation(bannerRocket, 'launch 1s ease-in forwards');
  starfield.warpStart = performance.now();
  document.body.classList.add('warp-active');

  const hud = document.getElementById('warp-destination');
  hud.querySelector('.warp-name').textContent = destination.label;
  hud.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => hud.classList.add('visible')));

  await sleep(2200);
  window.location.replace(destination.url);
  await sleep(10000); // the page goes away before this ends
}
