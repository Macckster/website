// The starfield. Body classes set its colour; `starfield` holds the rest.

const canvas = document.getElementById('star-canvas');
const ctx = canvas.getContext('2d');

export const starfield = {
  frozen: false,       // za warudo: nothing moves
  warpStart: 0,        // performance.now() when a warp began, 0 when not warping
  screensaver: false,  // idle: stars fly out from the centre
};

const STAR_COUNT = 350;
const MARGIN = 40;

let stars = [];

let mouseX = window.innerWidth / 2;
let mouseY = window.innerHeight / 2;
let targetMouseX = mouseX;
let targetMouseY = mouseY;

function newStar() {
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.2,
    vy: (Math.random() - 0.5) * 0.2,
    size: 1 + Math.random() * 2,
    depth: Math.random(),
  };
}

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

for (let i = 0; i < STAR_COUNT; i++) {
  stars.push(newStar());
}

export function killStars(count) {
  stars.splice(0, count);
}

document.addEventListener('mousemove', (e) => {
  targetMouseX = e.clientX;
  targetMouseY = e.clientY;
});

window.addEventListener('resize', () => {
  const scaleX = window.innerWidth / canvas.width;
  const scaleY = window.innerHeight / canvas.height;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  for (const s of stars) {
    s.x *= scaleX;
    s.y *= scaleY;
  }
});

function starColour() {
  const body = document.body.classList;
  if (body.contains('god-mode')) return '#39ff14';
  if (body.contains('ammo-mode')) return '#ffd700';
  if (body.contains('nebula')) return '#e9d5ff';
  return '#ffffff';
}

function glowColour() {
  const body = document.body.classList;
  if (body.contains('nebula')) return '#a855f7';
  if (body.contains('god-mode')) return '#39ff14';
  return null;
}

function moveScreensaver(s, W, H) {
  const dx = s.x - W / 2;
  const dy = s.y - H / 2;
  const speed = 0.01 + s.depth * 0.02;
  s.x += dx * speed;
  s.y += dy * speed;

  const gone = s.x < -MARGIN || s.x > W + MARGIN || s.y < -MARGIN || s.y > H + MARGIN;
  if (gone) {
    s.x = W / 2 + (Math.random() - 0.5) * W * 0.2;
    s.y = H / 2 + (Math.random() - 0.5) * H * 0.2;
  }
}

function moveDrift(s, W, H) {
  s.x += s.vx;
  s.y += s.vy;
  if (s.x < -MARGIN) s.x = W + MARGIN;
  if (s.x > W + MARGIN) s.x = -MARGIN;
  if (s.y < -MARGIN) s.y = H + MARGIN;
  if (s.y > H + MARGIN) s.y = -MARGIN;
}

function draw() {
  mouseX += (targetMouseX - mouseX) * 0.05;
  mouseY += (targetMouseY - mouseY) * 0.05;

  const W = canvas.width;
  const H = canvas.height;
  const centerX = W / 2;
  const centerY = H / 2;
  const offsetX = (mouseX - centerX) / centerX;
  const offsetY = (mouseY - centerY) / centerY;

  const warp = starfield.warpStart ? Math.min((performance.now() - starfield.warpStart) / 1400, 1) : 0;
  const glow = glowColour();

  ctx.clearRect(0, 0, W, H);
  ctx.shadowColor = glow || 'transparent';
  ctx.shadowBlur = glow ? 4 : 0;

  for (const s of stars) {
    if (starfield.screensaver) {
      moveScreensaver(s, W, H);
    } else if (!starfield.frozen && !warp) {
      moveDrift(s, W, H);
    }

    const sx = s.x + offsetX * s.depth * 30;
    const sy = s.y + offsetY * s.depth * 30;
    const edgeX = Math.min(s.x / MARGIN, (W - s.x) / MARGIN, 1);
    const edgeY = Math.min(s.y / MARGIN, (H - s.y) / MARGIN, 1);
    const opacity = (0.2 + s.depth * 0.55) * Math.max(0, Math.min(edgeX, edgeY));

    if (warp > 0) {
      const dx = sx - centerX;
      const dy = sy - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const streak = warp * 80 * s.depth;
      ctx.beginPath();
      ctx.moveTo(sx - (dx / dist) * streak, sy - (dy / dist) * streak);
      ctx.lineTo(sx + (dx / dist) * 2, sy + (dy / dist) * 2);
      ctx.strokeStyle = `rgba(229,165,10,${opacity})`;
      ctx.lineWidth = s.size * (1 + warp * 2);
      ctx.lineCap = 'round';
      ctx.stroke();
    } else {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = starColour();
      ctx.beginPath();
      ctx.arc(sx, sy, s.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  requestAnimationFrame(draw);
}

draw();
