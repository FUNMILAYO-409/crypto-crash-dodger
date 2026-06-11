window.addEventListener('DOMContentLoaded', () => {
  if (window.farcaster && window.farcaster.FrameSDK) {
    window.farcaster.FrameSDK.actions.ready();
  }
});

(() => {
  'use strict';

  const STORAGE_KEY = 'cryptoCrashDodgerHighScore';

  const canvas = document.getElementById('gameCanvas');
  const context = canvas.getContext('2d');

  const startScreen = document.getElementById('startScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');
  const startButton = document.getElementById('startButton');
  const tryAgainButton = document.getElementById('tryAgainButton');

  const scoreValue = document.getElementById('scoreValue');
  const highScoreValue = document.getElementById('highScoreValue');
  const finalScoreValue = document.getElementById('finalScoreValue');

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    running: false,
    gameOver: false,
    score: 0,
    highScore: 0,
    lastTimestamp: 0,
    scoreAccumulator: 0,
    spawnAccumulator: 0,
    player: { x: 0, y: 0, targetX: 0, radius: 20 },
    enemies: [],
    pointerIsDown: false,
    pointerStartX: 0,
    pointerStartY: 0,
    pointerMoved: false,
    stars: []
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
  }

  function lerp(from, to, amount) {
    return from + (to - from) * amount;
  }

  function readHighScore() {
    try {
      const savedValue = localStorage.getItem(STORAGE_KEY);
      const parsed = Number(savedValue);
      return Number.isFinite(parsed) ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function writeHighScore(value) {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // Storage may be blocked in some clients; the game still works.
    }
  }

  function updateHud() {
    scoreValue.textContent = String(state.score);
    highScoreValue.textContent = String(state.highScore);
  }

  function showStartScreen() {
    startScreen.classList.add('overlay--visible');
    gameOverScreen.classList.remove('overlay--visible');
  }

  function showGameOverScreen() {
    startScreen.classList.remove('overlay--visible');
    gameOverScreen.classList.add('overlay--visible');
  }

  function hideAllScreens() {
    startScreen.classList.remove('overlay--visible');
    gameOverScreen.classList.remove('overlay--visible');
  }

  function rebuildStarField() {
    const starCount = 34;
    state.stars = [];

    for (let i = 0; i < starCount; i += 1) {
      state.stars.push({
        x: Math.random() * Math.max(state.width, 1),
        y: Math.random() * Math.max(state.height, 1),
        radius: randomBetween(0.7, 1.9),
        alpha: randomBetween(0.12, 0.42),
        phase: randomBetween(0, Math.PI * 2)
      });
    }
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    state.width = Math.max(1, rect.width);
    state.height = Math.max(1, rect.height);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);

    context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    context.imageSmoothingEnabled = true;

    state.player.radius = clamp(state.width * 0.06, 18, 22);
    state.player.y = state.height - 64;

    if (!state.running && !state.gameOver) {
      state.player.x = state.width * 0.5;
      state.player.targetX = state.player.x;
    } else {
      state.player.x = clamp(state.player.x, state.player.radius + 8, state.width - state.player.radius - 8);
      state.player.targetX = clamp(state.player.targetX, state.player.radius + 8, state.width - state.player.radius - 8);
    }

    rebuildStarField();
  }

  function resetGame() {
    state.running = false;
    state.gameOver = false;
    state.score = 0;
    state.scoreAccumulator = 0;
    state.spawnAccumulator = 0;
    state.enemies = [];
    state.player.radius = clamp(state.width * 0.06, 18, 22);
    state.player.x = state.width * 0.5;
    state.player.targetX = state.player.x;
    state.player.y = state.height - 64;
    state.pointerIsDown = false;
    state.pointerMoved = false;
    updateHud();
  }

  function startGame() {
    resetGame();
    hideAllScreens();
    state.running = true;
    state.lastTimestamp = performance.now();
  }

  function endGame() {
    if (state.gameOver) {
      return;
    }

    state.running = false;
    state.gameOver = true;

    if (state.score > state.highScore) {
      state.highScore = state.score;
      writeHighScore(state.highScore);
      updateHud();
    }

    finalScoreValue.textContent = String(state.score);
    showGameOverScreen();
  }

  function movePlayerToClientX(clientX) {
    const bounds = canvas.getBoundingClientRect();
    const relativeX = clientX - bounds.left;
    const minX = state.player.radius + 8;
    const maxX = state.width - state.player.radius - 8;

    state.player.targetX = clamp(relativeX, minX, maxX);
  }

  function nudgePlayer(direction) {
    const stepSize = state.width * 0.24;
    const minX = state.player.radius + 8;
    const maxX = state.width - state.player.radius - 8;

    state.player.targetX = clamp(state.player.targetX + direction * stepSize, minX, maxX);
  }

  function handlePointerDown(event) {
    if (!state.running) {
      return;
    }

    event.preventDefault();
    state.pointerIsDown = true;
    state.pointerMoved = false;
    state.pointerStartX = event.clientX;
    state.pointerStartY = event.clientY;
    movePlayerToClientX(event.clientX);

    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Safe to ignore.
    }
  }

  function handlePointerMove(event) {
    if (!state.pointerIsDown || !state.running) {
      return;
    }

    event.preventDefault();

    const deltaX = Math.abs(event.clientX - state.pointerStartX);
    const deltaY = Math.abs(event.clientY - state.pointerStartY);

    if (deltaX > 6 || deltaY > 6) {
      state.pointerMoved = true;
    }

    movePlayerToClientX(event.clientX);
  }

  function finishPointerInteraction(event) {
    if (!state.pointerIsDown) {
      return;
    }

    if (state.running && !state.pointerMoved) {
      const isLeftSideTap = event.clientX < state.width * 0.5;
      nudgePlayer(isLeftSideTap ? -1 : 1);
    }

    state.pointerIsDown = false;
    state.pointerMoved = false;
  }

  function spawnEnemy() {
    const width = randomBetween(16, 28);
    const height = randomBetween(34, 58);
    const x = randomBetween(8, Math.max(8, state.width - width - 8));
    const baseSpeed = 120 + state.score * 5;
    const speed = baseSpeed + randomBetween(0, 45);

    state.enemies.push({
      x,
      y: -height - randomBetween(12, 90),
      width,
      height,
      speed,
      bobPhase: randomBetween(0, Math.PI * 2)
    });
  }

  function circleRectCollision(circleX, circleY, circleRadius, rect) {
    const closestX = clamp(circleX, rect.x, rect.x + rect.width);
    const closestY = clamp(circleY, rect.y, rect.y + rect.height);
    const deltaX = circleX - closestX;
    const deltaY = circleY - closestY;

    return (deltaX * deltaX) + (deltaY * deltaY) <= circleRadius * circleRadius;
  }

  function updateGame(deltaSeconds) {
    const followAmount = clamp(deltaSeconds * 14, 0, 1);
    state.player.x = lerp(state.player.x, state.player.targetX, followAmount);

    if (!state.running) {
      return;
    }

    state.scoreAccumulator += deltaSeconds * 1000;
    while (state.scoreAccumulator >= 1000) {
      state.scoreAccumulator -= 1000;
      state.score += 1;

      if (state.score > state.highScore) {
        state.highScore = state.score;
        writeHighScore(state.highScore);
      }

      updateHud();
    }

    state.spawnAccumulator += deltaSeconds * 1000;
    const spawnDelay = Math.max(260, 900 - state.score * 10);

    while (state.spawnAccumulator >= spawnDelay) {
      state.spawnAccumulator -= spawnDelay;
      spawnEnemy();
    }

    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.y += enemy.speed * deltaSeconds;

      if (enemy.y > state.height + 100) {
        state.enemies.splice(i, 1);
        continue;
      }

      if (circleRectCollision(state.player.x, state.player.y, state.player.radius, enemy)) {
        endGame();
        break;
      }
    }
  }

  function drawBackground() {
    const width = state.width;
    const height = state.height;
    const bgGradient = context.createLinearGradient(0, 0, 0, height);
    bgGradient.addColorStop(0, '#020617');
    bgGradient.addColorStop(0.5, '#0f172a');
    bgGradient.addColorStop(1, '#111827');

    context.fillStyle = bgGradient;
    context.fillRect(0, 0, width, height);

    const purpleGlow = context.createRadialGradient(width * 0.2, height * 0.15, 10, width * 0.2, height * 0.15, width * 0.45);
    purpleGlow.addColorStop(0, 'rgba(139, 92, 246, 0.16)');
    purpleGlow.addColorStop(1, 'rgba(139, 92, 246, 0)');
    context.fillStyle = purpleGlow;
    context.fillRect(0, 0, width, height);

    const greenGlow = context.createRadialGradient(width * 0.82, height * 0.88, 10, width * 0.82, height * 0.88, width * 0.35);
    greenGlow.addColorStop(0, 'rgba(34, 197, 94, 0.14)');
    greenGlow.addColorStop(1, 'rgba(34, 197, 94, 0)');
    context.fillStyle = greenGlow;
    context.fillRect(0, 0, width, height);

    context.save();
    context.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    context.lineWidth = 1;

    for (let y = 40; y < height; y += 48) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }

    for (let x = 32; x < width; x += 48) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }

    context.restore();

    for (const star of state.stars) {
      context.save();
      context.globalAlpha = star.alpha;
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();

      context.globalAlpha = star.alpha * 0.35;
      context.fillStyle = '#8b5cf6';
      context.beginPath();
      context.arc(star.x, star.y, star.radius * 2.2, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawEnemy(enemy) {
    const bodyWidth = enemy.width;
    const bodyHeight = enemy.height;
    const wickHeight = 8;
    const wickWidth = Math.max(2, bodyWidth * 0.18);

    context.save();
    context.translate(enemy.x, enemy.y + Math.sin((state.score + enemy.bobPhase) * 0.35) * 1.1);
    context.shadowColor = 'rgba(239, 68, 68, 0.45)';
    context.shadowBlur = 16;

    const bodyGradient = context.createLinearGradient(0, 0, 0, bodyHeight);
    bodyGradient.addColorStop(0, '#fca5a5');
    bodyGradient.addColorStop(0.5, '#ef4444');
    bodyGradient.addColorStop(1, '#b91c1c');

    context.fillStyle = bodyGradient;
    context.fillRect(0, wickHeight, bodyWidth, bodyHeight - wickHeight);

    context.fillStyle = 'rgba(255, 255, 255, 0.12)';
    context.fillRect(bodyWidth * 0.18, wickHeight + 4, bodyWidth * 0.12, bodyHeight - wickHeight - 8);

    context.shadowBlur = 0;
    context.fillStyle = '#0f172a';
    context.fillRect((bodyWidth - wickWidth) * 0.5, 0, wickWidth, wickHeight + 2);

    context.fillStyle = '#fbbf24';
    context.beginPath();
    context.moveTo(bodyWidth * 0.5, -2);
    context.quadraticCurveTo(bodyWidth * 0.78, 2, bodyWidth * 0.5, wickHeight - 1);
    context.quadraticCurveTo(bodyWidth * 0.22, 2, bodyWidth * 0.5, -2);
    context.fill();

    context.fillStyle = '#fde68a';
    context.beginPath();
    context.arc(bodyWidth * 0.5, 2, 2.2, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }

  function drawPlayer() {
    const player = state.player;

    context.save();
    context.translate(player.x, player.y);
    context.shadowColor = 'rgba(34, 197, 94, 0.7)';
    context.shadowBlur = 22;
    context.fillStyle = '#22c55e';
    context.beginPath();
    context.arc(0, 0, player.radius, 0, Math.PI * 2);
    context.fill();

    context.shadowBlur = 0;
    context.strokeStyle = '#dcfce7';
    context.lineWidth = 3.2;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-player.radius * 0.34, -player.radius * 0.65);
    context.lineTo(-player.radius * 0.68, -player.radius * 1.05);
    context.moveTo(player.radius * 0.34, -player.radius * 0.65);
    context.lineTo(player.radius * 0.68, -player.radius * 1.05);
    context.stroke();

    context.fillStyle = 'rgba(255, 255, 255, 0.18)';
    context.beginPath();
    context.arc(-player.radius * 0.28, -player.radius * 0.26, player.radius * 0.32, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = 'rgba(139, 92, 246, 0.48)';
    context.beginPath();
    context.moveTo(0, player.radius * 0.92);
    context.quadraticCurveTo(-7, player.radius * 1.42, 0, player.radius * 1.92);
    context.quadraticCurveTo(7, player.radius * 1.42, 0, player.radius * 0.92);
    context.fill();

    context.restore();
  }

  function drawGameOverTint() {
    if (!state.gameOver) {
      return;
    }

    context.save();
    context.fillStyle = 'rgba(239, 68, 68, 0.08)';
    context.fillRect(0, 0, state.width, state.height);
    context.restore();
  }

  function render() {
    context.clearRect(0, 0, state.width, state.height);
    drawBackground();

    for (const enemy of state.enemies) {
      drawEnemy(enemy);
    }

    drawPlayer();
    drawGameOverTint();
  }

  function frame(timestamp) {
    if (!state.lastTimestamp) {
      state.lastTimestamp = timestamp;
    }

    const deltaSeconds = Math.min((timestamp - state.lastTimestamp) / 1000, 0.033);
    state.lastTimestamp = timestamp;

    updateGame(deltaSeconds);
    render();

    requestAnimationFrame(frame);
  }

  function attachEvents() {
    window.addEventListener('resize', resizeCanvas);

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        resizeCanvas();
      });
      observer.observe(document.querySelector('.frame-container'));
    }

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', finishPointerInteraction);
    canvas.addEventListener('pointercancel', finishPointerInteraction);
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });

    startButton.addEventListener('click', startGame);
    tryAgainButton.addEventListener('click', startGame);

    startScreen.addEventListener('click', (event) => {
      if (event.target === startScreen) {
        startGame();
      }
    });
  }

  function initialize() {
    state.highScore = readHighScore();
    resizeCanvas();
    resetGame();
    showStartScreen();
    updateHud();
    render();
    attachEvents();
    requestAnimationFrame(frame);
  }

  initialize();
})();