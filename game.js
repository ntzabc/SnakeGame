// ============================================================
// 贪吃蛇游戏 — 模块化版本控制系统
// ============================================================
// 功能按周逐步解锁：
//   WEEK 1  (v1)  基础版        — 蛇移动、吃食物、碰撞死亡、得分
//   WEEK 2  (v2)  穿墙模式      — 蛇可从墙边穿到对面
//   WEEK 3  (v3)  等级加速      — 每5分升一级，速度加快
//   WEEK 4  (v4)  障碍物        — 随机生成石头障碍
//   WEEK 5  (v5)  道具系统      — 加速/护盾/穿墙道具
//   WEEK 6  (v6)  本地存储      — 最高分记录、游戏设置
//   WEEK 7  永久保存进度
// ============================================================

// ---------- 公共状态 ----------
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const GRID = 20;
const COLS = canvas.width / GRID;  // 20
const ROWS = canvas.height / GRID;  // 20

let snake = [{ x: 10, y: 10 }];
let direction = { x: 1, y: 0 };
let nextDir = { x: 1, y: 0 };
let food = { x: 5, y: 5 };
let obstacles = [];
let score = 0, bestScore = 0, level = 1;
let gameLoop = null, gameState = 'menu';
let speed = 150, baseSpeed = 150;
let currentWeek = 1;
let powerUps = [];
let activeBuffs = { shield: false, invincible: false, slow: false };

// ---------- 初始化 ----------
window.addEventListener('DOMContentLoaded', () => {
  const steps = [
    ['loadProgress', loadProgress],
    ['buildFeaturePanel', buildFeaturePanel],
    ['updateVersionInfo', updateVersionInfo],
    ['resetGame', resetGame],
    ['drawMenu', drawMenu],
    ['bindEvents', bindEvents],
  ];
  for (const [name, fn] of steps) {
    try { fn(); } catch (e) { console.error('[SnakeGame] ' + name + ' 失败:', e); }
  }
  console.log('[SnakeGame] 初始化完成');
});

function resetGame() {
  snake = [{ x: 10, y: 10 }];
  direction = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  food = spawnFood();
  obstacles = [];
  powerUps = [];
  activeBuffs = { shield: false, invincible: false, slow: false };
  score = 0;
  level = 1;
  baseSpeed = 150;
  speed = baseSpeed;
  gameState = 'menu';
  renderScore();
}

function loadProgress() {
  const saved = localStorage.getItem('snake_progress');
  if (saved) {
    const data = JSON.parse(saved);
    currentWeek = data.week || 1;
    bestScore = data.bestScore || 0;
  } else {
    currentWeek = 1;
    bestScore = 0;
  }
  document.getElementById('best-score').textContent = bestScore;
}

function saveProgress() {
  localStorage.setItem('snake_progress', JSON.stringify({
    week: currentWeek,
    bestScore: bestScore,
  }));
}

// ---------- 功能解锁面板 ----------
const FEATURES = [
  { week: 1, icon: '🎮', title: '基础版', desc: '蛇移动、吃食物、碰撞死亡、得分显示' },
  { week: 2, icon: '🌀', title: '穿墙模式', desc: '蛇可从墙壁一侧穿到对面，边界不再是禁区' },
  { week: 3, icon: '⚡', title: '等级加速', desc: '每5分升一级，蛇的速度逐渐加快，更有挑战性' },
  { week: 4, icon: '🪨', title: '障碍物', desc: '随机生成石头障碍，撞上石头游戏结束' },
  { week: 5, icon: '⭐', title: '道具系统', desc: '随机出现加速/护盾/穿墙道具，增加游戏变数' },
  { week: 6, icon: '💾', title: '本地存档', desc: '最高分和游戏周进度自动保存到本地' },
  { week: 7, icon: '🚀', title: '完整版', desc: '所有功能已解锁，享受完整游戏体验！' },
];

function buildFeaturePanel() {
  const list = document.getElementById('feature-list');
  list.innerHTML = '';
  const displayWeek = Math.min(currentWeek, 7);
  FEATURES.slice(0, displayWeek).forEach(f => {
    const li = document.createElement('li');
    li.textContent = `${f.icon} ${f.title}：${f.desc}`;
    list.appendChild(li);
  });
}

function updateVersionInfo() {
  const v = Math.min(currentWeek, 7);
  document.getElementById('version-info').textContent =
    `当前版本：v1.${v} · 周${v}/7 | 每7天自动更新新功能`;
}

// ---------- 事件绑定 ----------
function bindEvents() {
  document.addEventListener('keydown', onKeyDown);
  document.getElementById('start-btn').addEventListener('click', startGame);

  // 方向键按钮
  document.getElementById('btn-up').addEventListener('click',    () => tryChangeDir(0, -1));
  document.getElementById('btn-down').addEventListener('click',  () => tryChangeDir(0,  1));
  document.getElementById('btn-left').addEventListener('click',  () => tryChangeDir(-1, 0));
  document.getElementById('btn-right').addEventListener('click', () => tryChangeDir(1,  0));
}

function onKeyDown(e) {
  const map = {
    ArrowUp:    [0,-1], ArrowDown:  [0, 1],  ArrowLeft: [-1,0], ArrowRight: [1,0],
    // 修复：WASD 正确映射（Bug #1 fix）
    w: [0,-1], W: [0,-1], s: [0,1],  S: [0,1],
    a: [-1,0], A: [-1,0], d: [1,0],  D: [1,0],
  };
  const d = map[e.key];
  if (d) { e.preventDefault(); tryChangeDir(d[0], d[1]); }

  if (e.key === ' ' || e.key === 'Escape') {
    e.preventDefault();
    togglePause();
  }
}

function tryChangeDir(x, y) {
  if (gameState !== 'playing') return;
  if (direction.x + x === 0 && direction.y + y === 0) return; // 不能反方向
  nextDir = { x, y };
}

// ---------- 游戏控制 ----------
function startGame() {
  if (gameState === 'menu' || gameState === 'gameover') {
    resetGame();
  }
  gameState = 'playing';
  hideOverlay();
  if (gameLoop) clearInterval(gameLoop);
  gameLoop = setInterval(tick, speed);
}

function togglePause() {
  if (gameState === 'playing') {
    gameState = 'paused';
    clearInterval(gameLoop);
    showOverlay('已暂停', '按空格键继续', '继续');
  } else if (gameState === 'paused') {
    gameState = 'playing';
    hideOverlay();
    gameLoop = setInterval(tick, speed);
  }
}

function gameOver() {
  gameState = 'gameover';
  clearInterval(gameLoop);
  if (score > bestScore) {
    bestScore = score;
    document.getElementById('best-score').textContent = bestScore;
    saveProgress();
  }
  showOverlay('游戏结束', `得分：${score}，最高分：${bestScore}`, '再玩一次');
}

// ---------- 主循环 ----------
function tick() {
  direction = { ...nextDir };
  const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };

  // 穿墙（week 2+）
  if (currentWeek >= 2) {
    if (head.x < 0) head.x = COLS - 1;
    if (head.x >= COLS) head.x = 0;
    if (head.y < 0) head.y = ROWS - 1;
    if (head.y >= ROWS) head.y = 0;
  }

  // 碰撞检测（先检查，需要时用护盾吸收）
  // 撞墙（week 1）or 穿墙出界修正
  if (currentWeek === 1) {
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      if (currentWeek >= 5 && activeBuffs.shield) {
        activeBuffs.shield = false;
        head.x = Math.max(0, Math.min(COLS - 1, head.x));
        head.y = Math.max(0, Math.min(ROWS - 1, head.y));
      } else {
        return gameOver();
      }
    }
  }

  // 撞自身
  if (snake.some(s => s.x === head.x && s.y === head.y)) {
    return gameOver();
  }

  // 撞障碍（week 4+）
  if (currentWeek >= 4 && obstacles.some(o => o.x === head.x && o.y === head.y)) {
    if (currentWeek >= 5 && activeBuffs.shield) {
      activeBuffs.shield = false;
    } else if (!activeBuffs.invincible) {
      return gameOver();
    }
  }

  // 移动蛇头（始终加入）
  snake.unshift(head);

  // 判断是否吃到食物
  const ateFood = (head.x === food.x && head.y === food.y);
  if (ateFood) {
    score += 10;
    renderScore();
    // 升级（week 3+）
    if (currentWeek >= 3) {
      const newLevel = Math.floor(score / 50) + 1;
      if (newLevel > level) {
        level = newLevel;
        speed = Math.max(50, baseSpeed - (level - 1) * 15 + (activeBuffs.slow ? 30 : 0));
        clearInterval(gameLoop);
        gameLoop = setInterval(tick, speed);
        renderScore();
      }
    }
    // 生成障碍（week 4+，每20分）
    if (currentWeek >= 4 && score % 20 === 0) {
      spawnObstacle();
    }
    // 随机道具（week 5+）
    if (currentWeek >= 5 && Math.random() < 0.25) {
      spawnPowerUp();
    }
    food = spawnFood();
    // 吃食物时蛇头已在上面 unshift，不再 pop（等于蛇身 +1）
  } else {
    // 没吃食物：去掉尾巴（蛇不增长）
    snake.pop();
  }

  // 更新道具（捡拾 / 过期）
  updatePowerUps();

  draw();
}

// ---------- 生成函数 ----------
function spawnFood() {
  let pos;
  let tries = 0;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS),
    };
    tries++;
    // 预防性退出：整个网格都占满时跳出
    if (tries >= COLS * ROWS) break;
  } while (
    snake.some(s => s.x === pos.x && s.y === pos.y) ||
    obstacles.some(o => o.x === pos.x && o.y === pos.y) ||
    powerUps.some(p => p.x === pos.x && p.y === pos.y)
  );
  return pos;
}

function spawnObstacle() {
  if (obstacles.length >= 8) return;
  let pos;
  let tries = 0;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS),
    };
    tries++;
  } while (
    (snake.some(s => Math.abs(s.x - pos.x) < 3 && Math.abs(s.y - pos.y) < 3) ||
     pos.x === food.x && pos.y === food.y ||
     // 修复：检查是否与已有障碍重叠（Bug #2 fix）
     obstacles.some(o => o.x === pos.x && o.y === pos.y)) && tries < 50
  );
  obstacles.push(pos);
}

function spawnPowerUp() {
  const types = ['shield', 'slow', 'invincible'];
  let pos;
  let tries = 0;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS),
      type: types[Math.floor(Math.random() * types.length)],
    };
    tries++;
  } while (
    (snake.some(s => s.x === pos.x && s.y === pos.y) ||
     obstacles.some(o => o.x === pos.x && o.y === pos.y) ||
     powerUps.some(p => p.x === pos.x && p.y === pos.y)) && tries < 50
  );
  pos.ttl = 600; // 60秒（100ms/tick）
  powerUps.push(pos);
}

function updatePowerUps() {
  // 移动道具
  powerUps = powerUps.filter(p => {
    p.ttl--;
    // 蛇吃道具
    if (snake[0].x === p.x && snake[0].y === p.y) {
      applyBuff(p.type);
      return false;
    }
    return p.ttl > 0;
  });
}

function applyBuff(type) {
  if (type === 'shield')  activeBuffs.shield = true;
  if (type === 'slow') {
    activeBuffs.slow = true;
    // 缓速立即生效：在等级加速基础上加 30ms（Bug #4 fix）
    if (gameState === 'playing') {
      let speedReduction = (level - 1) * 15;
      speed = Math.max(50, baseSpeed - speedReduction + 30);
      clearInterval(gameLoop);
      gameLoop = setInterval(tick, speed);
    }
    setTimeout(() => {
      activeBuffs.slow = false;
      if (gameState === 'playing') {
        let speedReduction = (level - 1) * 15;
        speed = Math.max(50, baseSpeed - speedReduction);
        clearInterval(gameLoop);
        gameLoop = setInterval(tick, speed);
      }
    }, 5000);
  }
  if (type === 'invincible') { activeBuffs.invincible = true; setTimeout(() => { activeBuffs.invincible = false; }, 3000); }
}

// ---------- 渲染 ----------
// 兼容旧浏览器的圆角矩形（无需 ctx.roundRect）
function drawRoundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 网格背景（week 1）
  drawGrid();

  // 障碍（week 4+）
  drawObstacles();

  // 食物
  drawFood();

  // 道具（week 5+）
  drawPowerUps();

  // 蛇
  drawSnake();
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= COLS; i++) {
    ctx.beginPath();
    ctx.moveTo(i * GRID, 0);
    ctx.lineTo(i * GRID, canvas.height);
    ctx.stroke();
  }
  for (let j = 0; j <= ROWS; j++) {
    ctx.beginPath();
    ctx.moveTo(0, j * GRID);
    ctx.lineTo(canvas.width, j * GRID);
    ctx.stroke();
  }
}

function drawSnake() {
  snake.forEach((seg, i) => {
    const isHead = i === 0;
    const isShielded = activeBuffs.shield;
    const isInvincible = activeBuffs.invincible;

    if (isHead) {
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 10;
    }

    if (isInvincible) {
      ctx.fillStyle = `hsl(${(Date.now() / 20) % 360}, 80%, 60%)`;
    } else if (isShielded) {
      ctx.fillStyle = '#38bdf8';
    } else {
      ctx.fillStyle = isHead ? '#4ade80' : `rgb(${80 + i * 3}, ${220 - i * 5}, ${80 + i * 2})`;
    }

    drawRoundRect(seg.x * GRID + 1, seg.y * GRID + 1, GRID - 2, GRID - 2, 4);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 眼睛
    if (isHead) {
      ctx.fillStyle = '#000';
      const eyeSize = 3;
      const ex = seg.x * GRID + GRID / 2;
      const ey = seg.y * GRID + GRID / 2;
      const offsetX = direction.x * 3;
      const offsetY = direction.y * 3;
      ctx.beginPath();
      ctx.arc(ex + offsetX - direction.y * 3, ey + offsetY + direction.x * 3, eyeSize, 0, Math.PI * 2);
      ctx.arc(ex + offsetX + direction.y * 3, ey + offsetY - direction.x * 3, eyeSize, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawFood() {
  const pulse = Math.sin(Date.now() / 200) * 2;
  const cx = food.x * GRID + GRID / 2;
  const cy = food.y * GRID + GRID / 2;
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 12 + pulse;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, cy, GRID / 2 - 3 + pulse / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawObstacles() {
  obstacles.forEach(o => {
    ctx.fillStyle = '#475569';
    ctx.shadowColor = '#1e293b';
    ctx.shadowBlur = 4;
    drawRoundRect(o.x * GRID + 2, o.y * GRID + 2, GRID - 4, GRID - 4, 3);
    ctx.fill();
    ctx.shadowBlur = 0;
    // 石纹
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(o.x * GRID + 5, o.y * GRID + 5);
    ctx.lineTo(o.x * GRID + GRID - 5, o.y * GRID + GRID - 5);
    ctx.stroke();
  });
}

function drawPowerUps() {
  powerUps.forEach(p => {
    const icons = { shield: '🛡️', slow: '🐌', invincible: '⚡' };
    const colors = { shield: '#38bdf8', slow: '#818cf8', invincible: '#facc15' };
    const alpha = Math.min(1, p.ttl / 100);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors[p.type];
    ctx.shadowColor = colors[p.type];
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.x * GRID + GRID / 2, p.y * GRID + GRID / 2, GRID / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icons[p.type], p.x * GRID + GRID / 2, p.y * GRID + GRID / 2);
    ctx.globalAlpha = 1;
  });
}

// ---------- 菜单/结束画面 ----------
function drawMenu() {
  draw();
  showOverlay('贪吃蛇 🐍', '使用方向键或 WASD 控制移动，空格暂停', '开始游戏');
}

function showOverlay(title, msg, btnText) {
  document.getElementById('overlay').style.display = 'flex';
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-msg').textContent = msg;
  const btn = document.getElementById('start-btn');
  btn.textContent = btnText;
  if (title === '游戏结束') btn.textContent = '再玩一次';
}

function hideOverlay() {
  document.getElementById('overlay').style.display = 'none';
}

function renderScore() {
  document.getElementById('score').textContent = score;
  document.getElementById('level').textContent = level;
}
