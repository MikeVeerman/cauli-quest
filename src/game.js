const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

const WORLD_WIDTH = 3500;
const GRAVITY = 0.52;
const SPEED = 4.3;
const JUMP_VELOCITY = -11.2;

const keys = { left: false, right: false, jump: false };

const imagePaths = {
  hero: "output/imagegen/cauliflower-hero.png",
  bg: "output/imagegen/veggie-garden-bg.png",
  tile: "output/imagegen/ground-tile.png",
  carrot: "output/imagegen/carrot-gem.png",
  beetle: "output/imagegen/beetle-enemy.png",
};

const images = {};
for (const [name, path] of Object.entries(imagePaths)) {
  const img = new Image();
  img.src = path;
  images[name] = img;
}
const processedImages = {
  tile: null,
};

function colorDistanceSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function getPreparedTileImage() {
  if (!(images.tile.complete && images.tile.naturalWidth > 0)) return null;
  if (processedImages.tile) return processedImages.tile;

  const w = images.tile.naturalWidth;
  const h = images.tile.naturalHeight;
  const offscreen = document.createElement("canvas");
  offscreen.width = w;
  offscreen.height = h;

  const offCtx = offscreen.getContext("2d");
  offCtx.drawImage(images.tile, 0, 0, w, h);

  const imgData = offCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const cornerIdx = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4];

  let baseR = 0;
  let baseG = 0;
  let baseB = 0;
  for (const idx of cornerIdx) {
    baseR += data[idx];
    baseG += data[idx + 1];
    baseB += data[idx + 2];
  }
  baseR /= cornerIdx.length;
  baseG /= cornerIdx.length;
  baseB /= cornerIdx.length;

  // Remove flat matte background color while preserving painted tile detail.
  const thresholdSq = 22 * 22;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    if (colorDistanceSq(data[i], data[i + 1], data[i + 2], baseR, baseG, baseB) <= thresholdSq) {
      data[i + 3] = 0;
    }
  }

  offCtx.putImageData(imgData, 0, 0);
  processedImages.tile = offscreen;
  return processedImages.tile;
}

const platforms = [
  { x: 0, y: 470, w: 680, h: 70 },
  { x: 770, y: 420, w: 260, h: 26 },
  { x: 1110, y: 370, w: 190, h: 26 },
  { x: 1390, y: 430, w: 220, h: 26 },
  { x: 1700, y: 360, w: 180, h: 26 },
  { x: 1970, y: 290, w: 180, h: 26 },
  { x: 2240, y: 360, w: 210, h: 26 },
  { x: 2550, y: 430, w: 230, h: 26 },
  { x: 2880, y: 470, w: 620, h: 70 },
];

const carrots = [
  { x: 820, y: 375, got: false },
  { x: 1180, y: 325, got: false },
  { x: 1450, y: 385, got: false },
  { x: 1760, y: 315, got: false },
  { x: 2040, y: 245, got: false },
  { x: 2305, y: 315, got: false },
  { x: 2620, y: 385, got: false },
];

const totalCarrots = carrots.length;

const checkpoints = [
  { x: 80, y: 390, label: "Start" },
  { x: 1390, y: 374, label: "Patch 1" },
  { x: 2550, y: 374, label: "Patch 2" },
];

const enemies = [
  {
    x: 900,
    startX: 900,
    y: 392,
    w: 42,
    h: 28,
    dir: 1,
    minX: 790,
    maxX: 980,
    speed: 1.2,
    active: true,
    respawn: 0,
  },
  {
    x: 1710,
    startX: 1710,
    y: 332,
    w: 42,
    h: 28,
    dir: -1,
    minX: 1700,
    maxX: 1830,
    speed: 1.05,
    active: true,
    respawn: 0,
  },
  {
    x: 2910,
    startX: 2910,
    y: 442,
    w: 42,
    h: 28,
    dir: 1,
    minX: 2890,
    maxX: 3430,
    speed: 1.5,
    active: true,
    respawn: 0,
  },
];

const player = {
  x: 80,
  y: 390,
  w: 44,
  h: 56,
  vx: 0,
  vy: 0,
  onGround: false,
  facing: 1,
  alive: true,
};

let cameraX = 0;
let score = 0;
let lives = 3;
let carrotsCollected = 0;
let checkpointIndex = 0;
let won = false;
let gameOver = false;
let deathFrames = 0;
let deathReason = "";
let levelStartAt = 0;
let elapsedSeconds = 0;

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function updateStatusLine() {
  if (!statusEl) return;

  if (gameOver) {
    statusEl.textContent = "Run over. Press R to restart the run.";
    return;
  }

  if (won) {
    statusEl.textContent = `Run clear in ${elapsedSeconds}s. Press R to run again.`;
    return;
  }

  if (!player.alive) {
    statusEl.textContent = `${deathReason} Respawning at ${checkpoints[checkpointIndex].label}...`;
    return;
  }

  if (player.x > WORLD_WIDTH - 220 && carrotsCollected < totalCarrots) {
    statusEl.textContent = "Goal gate is closed. Collect every carrot first.";
    return;
  }

  statusEl.textContent = `Checkpoint: ${checkpoints[checkpointIndex].label} | Carrots ${carrotsCollected}/${totalCarrots} | Lives ${lives}`;
}

function reset() {
  checkpointIndex = 0;
  player.x = checkpoints[0].x;
  player.y = checkpoints[0].y;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.alive = true;
  player.facing = 1;

  cameraX = 0;
  score = 0;
  lives = 3;
  carrotsCollected = 0;
  won = false;
  gameOver = false;
  deathFrames = 0;
  deathReason = "";
  levelStartAt = performance.now();
  elapsedSeconds = 0;

  carrots.forEach((c) => {
    c.got = false;
  });

  enemies.forEach((e) => {
    e.x = e.startX;
    e.dir = 1;
    e.active = true;
    e.respawn = 0;
  });

  updateStatusLine();
}

function respawnAtCheckpoint() {
  const checkpoint = checkpoints[checkpointIndex];
  player.x = checkpoint.x;
  player.y = checkpoint.y;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.alive = true;
  deathFrames = 0;
  deathReason = "";
}

function killPlayer(reason) {
  if (!player.alive || won || gameOver) return;

  player.alive = false;
  player.vx = 0;
  player.vy = 0;
  deathFrames = 55;
  deathReason = reason;
  lives -= 1;
}

function handleInput() {
  if (!player.alive || won || gameOver) return;

  player.vx = 0;
  if (keys.left) {
    player.vx = -SPEED;
    player.facing = -1;
  }
  if (keys.right) {
    player.vx = SPEED;
    player.facing = 1;
  }
  if (keys.jump && player.onGround) {
    player.vy = JUMP_VELOCITY;
    player.onGround = false;
  }
}

function updateCheckpoints() {
  while (checkpointIndex + 1 < checkpoints.length && player.x >= checkpoints[checkpointIndex + 1].x) {
    checkpointIndex += 1;
  }
}

function tickRespawnTimer() {
  if (player.alive || won || gameOver) return;

  deathFrames -= 1;
  if (deathFrames > 0) return;

  if (lives > 0) {
    respawnAtCheckpoint();
    return;
  }

  gameOver = true;
}

function updateEnemies() {
  for (const e of enemies) {
    if (!e.active) {
      e.respawn -= 1;
      if (e.respawn <= 0) {
        e.active = true;
        e.x = e.startX;
        e.dir = 1;
      }
      continue;
    }

    e.x += e.speed * e.dir;
    if (e.x < e.minX || e.x > e.maxX) {
      e.dir *= -1;
    }

    if (!player.alive || !overlap(player, e)) continue;

    const stomp = player.vy > 0 && player.y + player.h - 12 < e.y;
    if (stomp) {
      player.vy = -8.2;
      score += 20;
      e.active = false;
      e.respawn = 180;
    } else {
      killPlayer("The beetle got you.");
    }
  }
}

function physics() {
  if (won || gameOver) return;

  if (!player.alive) {
    tickRespawnTimer();
    return;
  }

  player.x += player.vx;
  player.vy += GRAVITY;
  player.y += player.vy;

  player.onGround = false;
  for (const p of platforms) {
    const hit = overlap(player, p);
    if (!hit) continue;

    const prevBottom = player.y - player.vy + player.h;
    if (prevBottom <= p.y + 4 && player.vy >= 0) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
    } else if (player.x + player.w / 2 < p.x + p.w / 2) {
      player.x = p.x - player.w;
    } else {
      player.x = p.x + p.w;
    }
  }

  if (player.y > canvas.height + 140 || player.x < -80) {
    killPlayer("You fell out of the garden.");
  }

  for (const c of carrots) {
    if (c.got || !player.alive) continue;
    const hitbox = { x: c.x, y: c.y, w: 26, h: 30 };
    if (overlap(player, hitbox)) {
      c.got = true;
      score += 10;
      carrotsCollected += 1;
    }
  }

  updateEnemies();
  updateCheckpoints();

  if (player.alive && player.x > WORLD_WIDTH - 120) {
    if (carrotsCollected === totalCarrots) {
      won = true;
    } else {
      player.x = WORLD_WIDTH - 120;
    }
  }

  const target = player.x - canvas.width * 0.35;
  cameraX = Math.max(0, Math.min(target, WORLD_WIDTH - canvas.width));
}

function drawBackground() {
  if (images.bg.complete && images.bg.naturalWidth > 0) {
    const parallax = cameraX * 0.4;
    for (let x = -parallax % 1024 - 1024; x < canvas.width + 1024; x += 1024) {
      ctx.drawImage(images.bg, x, 0, 1024, canvas.height);
    }
  } else {
    ctx.fillStyle = "#7fd1f7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#bde7ff";
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(120 + i * 140 - (cameraX * 0.2) % 170, 120 + (i % 3) * 20, 50, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTile(p) {
  const sx = p.x - cameraX;
  if (images.tile.complete && images.tile.naturalWidth > 0) {
    const tileImage = getPreparedTileImage() || images.tile;
    const tileW = 64;
    const tileH = 64;
    for (let tx = 0; tx < p.w; tx += tileW) {
      for (let ty = 0; ty < p.h; ty += tileH) {
        ctx.drawImage(tileImage, sx + tx, p.y + ty, tileW, tileH);
      }
    }
    return;
  }

  ctx.fillStyle = "#7a5a32";
  ctx.fillRect(sx, p.y, p.w, p.h);
  ctx.fillStyle = "#6ea64f";
  ctx.fillRect(sx, p.y, p.w, 8);
}

function drawPlayer() {
  if (!player.alive) return;

  const x = player.x - cameraX;
  if (images.hero.complete && images.hero.naturalWidth > 0) {
    if (player.facing < 0) {
      ctx.save();
      ctx.translate(x + player.w, player.y);
      ctx.scale(-1, 1);
      ctx.drawImage(images.hero, 0, 0, player.w, player.h);
      ctx.restore();
      return;
    }
    ctx.drawImage(images.hero, x, player.y, player.w, player.h);
    return;
  }

  ctx.fillStyle = "#f7f0de";
  ctx.beginPath();
  ctx.ellipse(x + 22, player.y + 21, 18, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#70ab54";
  ctx.fillRect(x + 16, player.y + 30, 12, 22);
  ctx.fillStyle = "#2f3b2a";
  ctx.beginPath();
  ctx.arc(x + 16, player.y + 19, 2.2, 0, Math.PI * 2);
  ctx.arc(x + 28, player.y + 19, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawCarrot(c) {
  if (c.got) return;
  const x = c.x - cameraX;
  if (images.carrot.complete && images.carrot.naturalWidth > 0) {
    ctx.drawImage(images.carrot, x, c.y, 24, 28);
    return;
  }
  ctx.fillStyle = "#ff9447";
  ctx.beginPath();
  ctx.moveTo(x + 12, c.y + 28);
  ctx.lineTo(x + 2, c.y + 10);
  ctx.lineTo(x + 22, c.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#69b048";
  ctx.fillRect(x + 10, c.y + 4, 4, 8);
}

function drawEnemy(e) {
  if (!e.active) return;
  const x = e.x - cameraX;
  if (images.beetle.complete && images.beetle.naturalWidth > 0) {
    ctx.drawImage(images.beetle, x, e.y, e.w, e.h);
    return;
  }
  ctx.fillStyle = "#7f3d2a";
  ctx.beginPath();
  ctx.ellipse(x + e.w / 2, e.y + e.h / 2, e.w / 2, e.h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCheckpoints() {
  for (let i = 1; i < checkpoints.length; i++) {
    const cp = checkpoints[i];
    const x = cp.x - cameraX;
    if (x < -30 || x > canvas.width + 30) continue;

    ctx.fillStyle = i <= checkpointIndex ? "#4caf50" : "#d6b96a";
    ctx.fillRect(x - 3, cp.y - 72, 6, 72);
    ctx.fillStyle = i <= checkpointIndex ? "#96ff8f" : "#ffe6a2";
    ctx.beginPath();
    ctx.moveTo(x + 3, cp.y - 70);
    ctx.lineTo(x + 38, cp.y - 58);
    ctx.lineTo(x + 3, cp.y - 46);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHud() {
  ctx.fillStyle = "#1f281c";
  ctx.font = "20px Trebuchet MS";
  ctx.fillText(`Score: ${score}`, 18, 32);
  ctx.fillText(`Lives: ${lives}`, 18, 58);
  ctx.fillText(`Carrots: ${carrotsCollected}/${totalCarrots}`, 18, 84);

  const timeX = canvas.width - 150;
  ctx.fillText(`Time: ${elapsedSeconds}s`, timeX, 32);

  if (!player.alive && !gameOver) {
    ctx.fillStyle = "#1f281ccc";
    ctx.fillRect(190, 180, 580, 160);
    ctx.fillStyle = "#fbe2cf";
    ctx.font = "34px Trebuchet MS";
    ctx.fillText(deathReason, 250, 242);
    ctx.font = "22px Trebuchet MS";
    ctx.fillText(`Respawning in ${(deathFrames / 60).toFixed(1)}s`, 360, 286);
  } else if (gameOver) {
    ctx.fillStyle = "#1f281ccc";
    ctx.fillRect(190, 180, 580, 170);
    ctx.fillStyle = "#ffd0cc";
    ctx.font = "42px Trebuchet MS";
    ctx.fillText("Garden Lost", 356, 244);
    ctx.font = "24px Trebuchet MS";
    ctx.fillText("Press R to restart", 364, 292);
  } else if (won) {
    ctx.fillStyle = "#1f281ccc";
    ctx.fillRect(190, 180, 580, 170);
    ctx.fillStyle = "#d4ffbc";
    ctx.font = "42px Trebuchet MS";
    ctx.fillText("Garden Saved!", 320, 244);
    ctx.font = "24px Trebuchet MS";
    ctx.fillText(`Clear Time: ${elapsedSeconds}s`, 372, 280);
    ctx.fillText("Press R to play again", 350, 314);
  }
}

function drawGoal() {
  const flagX = WORLD_WIDTH - 80 - cameraX;
  ctx.fillStyle = "#775b3a";
  ctx.fillRect(flagX, 300, 8, 170);
  ctx.fillStyle = carrotsCollected === totalCarrots ? "#8dff72" : "#ff8443";
  ctx.beginPath();
  ctx.moveTo(flagX + 8, 305);
  ctx.lineTo(flagX + 70, 326);
  ctx.lineTo(flagX + 8, 347);
  ctx.closePath();
  ctx.fill();
}

function render() {
  drawBackground();
  platforms.forEach(drawTile);
  drawCheckpoints();
  carrots.forEach(drawCarrot);
  enemies.forEach(drawEnemy);
  drawGoal();
  drawPlayer();
  drawHud();
}

function tick() {
  elapsedSeconds = Math.floor((performance.now() - levelStartAt) / 1000);
  handleInput();
  physics();
  render();
  updateStatusLine();
  requestAnimationFrame(tick);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = true;
  if (["ArrowUp", " ", "w", "W"].includes(e.key)) keys.jump = true;
  if (e.key.toLowerCase() === "r") reset();
});

document.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = false;
  if (["ArrowUp", " ", "w", "W"].includes(e.key)) keys.jump = false;
});

reset();
tick();
