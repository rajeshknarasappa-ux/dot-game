/**
 * Main application controller for DOT GAME – The Ultimate Dot Challenge.
 */
(() => {
  const STORAGE_KEY = 'dot_game_progress_v1';

  const state = {
    levels: [],
    progress: {
      unlocked_level: 1,
      completed_levels: [],
      wins: 0,
      losses: 0,
      draws: 0,
      games_played: 0,
      total_boxes_claimed: 0,
      highest_score: 0,
    },
    currentView: 'home',
    gameId: null,
    gameState: null,
    levelInfo: null,
    isPaused: false,
    isBusy: false,
    elapsedSeconds: 0,
    timerHandle: null,
    confettiFrame: null,
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  }

  // ==================== NAVIGATION ====================
  function switchView(viewName) {
    SoundFX.playClick();
    if (viewName === 'arena' && !state.gameState) {
      startGame(state.progress.unlocked_level, 'ai');
      return;
    }

    state.currentView = viewName;
    document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
    const target = $(`view-${viewName}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==================== PROGRESS & LEVELS ====================
  function saveProgressLocal(progress) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function loadProgressLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async function syncAndLoadLevels() {
    try {
      const saved = loadProgressLocal();
      if (saved) {
        await api('/api/progress/sync', {
          method: 'POST',
          body: JSON.stringify({ progress: saved }),
        });
      }
      await loadLevelsAndProgress();
    } catch (err) {
      console.error('Sync failed:', err);
      await loadLevelsAndProgress();
    }
  }

  async function loadLevelsAndProgress() {
    try {
      const data = await api('/api/levels');
      state.levels = data.levels;
      state.progress = data.progress;
      saveProgressLocal(state.progress);
      renderProgressUI();
      renderLevelsGrid();
      renderStatsView();
    } catch (err) {
      console.error('Failed to load levels:', err);
    }
  }

  function renderProgressUI() {
    const unlocked = state.progress.unlocked_level || 1;
    const wins = state.progress.wins || 0;
    const completedCount = (state.progress.completed_levels || []).length;

    $('nav-level-text').textContent = `LVL ${unlocked} / 10`;
    $('home-unlocked-level').textContent = `Level ${unlocked}`;
    $('home-campaign-wins').textContent = wins;

    $('levels-mastery-text').textContent = `${completedCount} / 10 Completed`;
    $('levels-mastery-bar').style.width = `${(completedCount / 10) * 100}%`;
  }

  function renderLevelsGrid() {
    const grid = $('levels-grid');
    grid.innerHTML = '';

    state.levels.forEach((lvl) => {
      const card = document.createElement('div');
      const statusClass = lvl.completed
        ? 'completed unlocked'
        : lvl.unlocked
          ? 'unlocked'
          : 'locked';
      card.className = `level-card ${statusClass}`;

      const badgeHtml = lvl.completed
        ? '<span class="status-pill status-completed">&#10003; Completed</span>'
        : lvl.unlocked
          ? '<span class="status-pill status-unlocked">&#9889; Unlocked</span>'
          : '<span class="status-pill status-locked">&#128274; Locked</span>';

      const lvlNumStr = String(lvl.level).padStart(2, '0');
      const btnHtml = lvl.unlocked
        ? `<button class="btn btn-primary btn-sm start-lvl-btn" data-level="${lvl.level}">Start &#9654;</button>`
        : `<button class="btn btn-dark btn-sm" disabled>Locked</button>`;

      card.innerHTML = `
        <div>
          <div class="level-card-top">
            <span class="level-num">LEVEL ${lvlNumStr}</span>
            ${badgeHtml}
          </div>
          <h3 class="level-name">${lvl.name}</h3>
          <div class="level-tags">
            <span class="tag-grid">${lvl.grid_label}</span>
            <span class="tag-diff">${lvl.difficulty}</span>
          </div>
        </div>
        <p class="level-desc">${lvl.description}</p>
        <div class="level-card-bottom">
          <span class="level-boxes">${lvl.total_boxes} Boxes</span>
          ${btnHtml}
        </div>
      `;

      grid.appendChild(card);
    });

    grid.querySelectorAll('.start-lvl-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvlNum = Number(btn.dataset.level);
        startGame(lvlNum, 'ai');
      });
    });
  }

  function renderStatsView() {
    const p = state.progress;
    const total = p.games_played || 0;
    const wins = p.wins || 0;
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

    $('stat-games-played').textContent = total;
    $('stat-wins').textContent = wins;
    $('stat-losses-draws').textContent = `${p.losses || 0} / ${p.draws || 0}`;
    $('stat-win-rate').textContent = `${winRate}%`;
    $('stat-boxes-claimed').textContent = p.total_boxes_claimed || 0;
    $('stat-highest-score').textContent = p.highest_score || 0;
    $('stat-levels-completed').textContent = `${(p.completed_levels || []).length} / 10`;

    const list = $('stats-levels-list');
    list.innerHTML = '';
    state.levels.forEach((lvl) => {
      const row = document.createElement('div');
      row.className = 'stats-level-row';
      const status = lvl.completed
        ? '<span class="text-green">&#10003; Completed</span>'
        : lvl.unlocked
          ? '<span class="text-cyan">Unlocked</span>'
          : '<span class="text-muted">Locked</span>';
      row.innerHTML = `
        <span><strong>Level ${lvl.level}:</strong> ${lvl.name} (${lvl.grid_label} &middot; ${lvl.difficulty})</span>
        ${status}
      `;
      list.appendChild(row);
    });
  }

  // ==================== TIMER ====================
  function startTimer() {
    stopTimer();
    state.timerHandle = setInterval(() => {
      if (!state.isPaused && state.gameState && !state.gameState.game_over) {
        state.elapsedSeconds += 1;
        updateTimerText();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function updateTimerText() {
    const m = String(Math.floor(state.elapsedSeconds / 60)).padStart(2, '0');
    const s = String(state.elapsedSeconds % 60).padStart(2, '0');
    $('hud-timer').textContent = `${m}:${s}`;
  }

  // ==================== GAMEPLAY ====================
  async function startGame(levelNum, mode = 'ai') {
    SoundFX.playClick();
    stopTimer();
    $('gameover-modal').classList.add('hidden');
    state.isPaused = false;
    state.isBusy = false;
    state.elapsedSeconds = 0;
    updateTimerText();
    $('pause-overlay').classList.add('hidden');
    $('btn-pause-game').innerHTML = '&#9208; Pause Game';

    try {
      const data = await api('/api/game/new', {
        method: 'POST',
        body: JSON.stringify({ level: levelNum, mode }),
      });
      state.gameId = data.game_id;
      state.levelInfo = data.level_info;
      state.gameState = data.state;

      switchView('arena');
      renderArena();
      startTimer();
    } catch (err) {
      alert(err.message);
    }
  }

  function renderArena(customMessage = null) {
    const gs = state.gameState;
    const info = state.levelInfo;
    if (!gs || !info) return;

    const isAiMode = gs.mode === 'ai';

    // Toolbar
    $('arena-title').textContent = isAiMode
      ? `Level ${info.level} · ${info.grid_label} Grid`
      : `Two Player · Level ${info.level} (${info.grid_label})`;
    $('arena-diff-badge').textContent = isAiMode ? info.difficulty : 'Local PvP';
    $('arena-mode-badge').textContent = isAiMode
      ? 'SINGLE PLAYER · VS AI'
      : 'TWO PLAYER · BLUE VS RED';
    $('btn-toggle-mode').textContent = isAiMode
      ? '2-Player Mode'
      : 'Single Player (vs AI)';

    // Player 1 & Player 2 / AI HUD
    $('hud-p1-score').textContent = gs.scores['1'];
    $('hud-p2-score').textContent = gs.scores['2'];

    const p2Card = $('hud-p2-card');
    const p1Card = $('hud-p1-card');
    const p2Avatar = $('hud-p2-avatar');
    const p2Score = $('hud-p2-score');
    const p2TurnPill = $('hud-p2-turn');
    const p1TurnPill = $('hud-p1-turn');
    const turnBanner = $('hud-turn-banner');

    p2Avatar.textContent = isAiMode ? 'AI' : 'P2';
    p2Avatar.className = `player-avatar ${isAiMode ? 'avatar-ai' : 'avatar-p2'}`;
    $('hud-p2-tag').textContent = isAiMode ? 'PYTHON AI' : 'RED · PLAYER 2';
    $('hud-p2-name').textContent = isAiMode ? `Computer (${info.difficulty})` : 'Player 2';
    p2Score.className = `player-score ${isAiMode ? 'score-ai' : 'score-p2'}`;

    p1Card.classList.remove('active-p1');
    p2Card.classList.remove('active-ai', 'active-p2');
    turnBanner.classList.remove('turn-ai', 'turn-p2');

    if (gs.current_player === 1) {
      p1Card.classList.add('active-p1');
      p1TurnPill.classList.remove('hidden');
      p2TurnPill.classList.add('hidden');
      turnBanner.textContent = 'YOUR TURN (BLUE)';
    } else {
      p1TurnPill.classList.add('hidden');
      p2TurnPill.classList.remove('hidden');
      if (isAiMode) {
        p2Card.classList.add('active-ai');
        p2TurnPill.className = 'turn-pill pill-ai';
        p2TurnPill.textContent = 'AI TURN';
        turnBanner.textContent = 'AI THINKING...';
        turnBanner.classList.add('turn-ai');
      } else {
        p2Card.classList.add('active-p2');
        p2TurnPill.className = 'turn-pill pill-p2';
        p2TurnPill.textContent = 'PLAYER 2 TURN';
        turnBanner.textContent = 'PLAYER 2 TURN (RED)';
        turnBanner.classList.add('turn-p2');
      }
    }

    // Center metrics
    $('hud-completed').textContent = gs.completed_boxes;
    $('hud-total').textContent = gs.total_boxes;
    $('hud-moves').textContent = gs.moves_count;
    $('hud-progress-pct').textContent = `${gs.progress_pct}%`;
    $('hud-progress-bar').style.width = `${gs.progress_pct}%`;

    const defaultMsg = gs.game_over
      ? 'Match complete!'
      : gs.current_player === 1
        ? "Player 1's turn — select a line"
        : isAiMode
          ? `Computer (${info.difficulty}) is calculating...`
          : "Player 2's turn — select a line";
    $('hud-status-msg').textContent = customMessage || defaultMsg;

    // Telemetry
    $('telemetry-grid-sub').textContent = `${info.grid_label} Dots (${gs.total_boxes} Boxes)`;
    $('telemetry-p2-dot').className = `legend-dot ${isAiMode ? 'dot-ai' : 'dot-p2'}`;
    $('telemetry-p2-label').textContent = isAiMode ? `Computer (${info.difficulty})` : 'Player 2';
    $('telemetry-tip-title').textContent = info.tip_title;
    $('telemetry-tip-text').textContent = info.tip;

    renderRecentMoves(gs);

    // SVG Board
    DotBoard.render($('board-container'), gs, {
      isPaused: state.isPaused,
      isBusy: state.isBusy,
      onEdgeClick: handlePlayerEdgeClick,
    });
  }

  function renderRecentMoves(gs) {
    const list = $('recent-moves-list');
    if (!gs.recent_moves || gs.recent_moves.length === 0) {
      list.innerHTML = '<div class="move-empty">No moves yet. Draw the first line!</div>';
      return;
    }

    list.innerHTML = '';
    gs.recent_moves.forEach((m) => {
      const div = document.createElement('div');
      let cls = 'move-item';
      if (m.player === 2) {
        cls += gs.mode === 'ai' ? ' move-ai' : ' move-p2';
      }
      div.className = cls;
      div.textContent = m.message;
      list.appendChild(div);
    });
  }

  async function handlePlayerEdgeClick(edgeType, row, col) {
    if (state.isBusy || state.isPaused || !state.gameState || state.gameState.game_over) {
      return;
    }

    state.isBusy = true;
    try {
      const data = await api('/api/game/move', {
        method: 'POST',
        body: JSON.stringify({
          game_id: state.gameId,
          edge_type: edgeType,
          row,
          col,
        }),
      });

      state.gameState = data.state;
      if (data.move.completed_boxes.length > 0) {
        SoundFX.playBox(false);
      } else {
        SoundFX.playLine(false);
      }

      renderArena(data.move.message);

      if (state.gameState.game_over) {
        handleGameOver(data.outcome);
        return;
      }

      // Trigger AI turn loop if it's AI's turn
      if (state.gameState.mode === 'ai' && state.gameState.current_player === 2) {
        await runAiTurnLoop();
      }
    } catch (err) {
      console.error(err);
    } finally {
      state.isBusy = false;
      renderArena();
    }
  }

  async function runAiTurnLoop() {
    const activeGameId = state.gameId;
    while (
      state.gameId === activeGameId &&
      state.gameState &&
      !state.gameState.game_over &&
      state.gameState.mode === 'ai' &&
      state.gameState.current_player === 2
    ) {
      await new Promise((r) => setTimeout(r, 340));
      if (state.isPaused || state.gameId !== activeGameId) {
        break;
      }

      const data = await api('/api/game/ai-move', {
        method: 'POST',
        body: JSON.stringify({ game_id: state.gameId }),
      });

      state.gameState = data.state;
      if (data.move.completed_boxes.length > 0) {
        SoundFX.playBox(true);
      } else {
        SoundFX.playLine(true);
      }

      renderArena(data.move.message);

      if (state.gameState.game_over) {
        handleGameOver(data.outcome);
        break;
      }
    }
  }

  function handleGameOver(outcome) {
    stopTimer();
    const gs = state.gameState;
    const isAi = gs.mode === 'ai';
    const badge = $('modal-badge');
    const title = $('modal-title');
    const sub = $('modal-sub');
    const unlockBanner = $('modal-unlock-banner');
    const nextBtn = $('btn-modal-next');

    unlockBanner.classList.add('hidden');
    nextBtn.classList.add('hidden');
    badge.classList.remove('defeat');

    if (gs.winner === 1) {
      SoundFX.playWin();
      launchConfetti();
      badge.textContent = 'VICTORY';
      title.textContent = isAi ? 'Arena Conquered!' : 'Player 1 Wins!';
      sub.textContent = isAi
        ? `You outscored Computer (${gs.difficulty}) on Level ${gs.level}.`
        : 'Blue dominates the grid!';

      if (isAi && gs.level < 10) {
        nextBtn.classList.remove('hidden');
      }
    } else if (gs.winner === 2) {
      if (isAi) {
        SoundFX.playLose();
        badge.textContent = 'DEFEAT';
        badge.classList.add('defeat');
        title.textContent = 'AI Prevails';
        sub.textContent = `Computer (${gs.difficulty}) claimed the majority of boxes. Try again!`;
      } else {
        SoundFX.playWin();
        launchConfetti();
        badge.textContent = 'VICTORY';
        title.textContent = 'Player 2 Wins!';
        sub.textContent = 'Red dominates the grid!';
      }
    } else {
      SoundFX.playWin();
      badge.textContent = 'DRAW';
      title.textContent = 'Grid Deadlock!';
      sub.textContent = 'Both sides finished with the exact same score.';
    }

    if (outcome && outcome.newly_unlocked) {
      unlockBanner.classList.remove('hidden');
      $('modal-unlock-text').textContent = `Level ${outcome.newly_unlocked} Unlocked!`;
    }

    const nextUnlocked = (outcome && outcome.progress && outcome.progress.unlocked_level) || state.progress.unlocked_level || 1;
    if (gs.level < 10 && gs.level + 1 <= nextUnlocked) {
      nextBtn.classList.remove('hidden');
    }

    $('modal-p1-score').textContent = gs.scores['1'];
    $('modal-p2-label').textContent = isAi ? 'Computer AI' : 'Player 2';
    $('modal-p2-score').textContent = gs.scores['2'];
    $('modal-p2-box').classList.toggle('red', !isAi);

    const mins = String(Math.floor(state.elapsedSeconds / 60)).padStart(2, '0');
    const secs = String(state.elapsedSeconds % 60).padStart(2, '0');
    $('modal-total-moves').textContent = gs.moves_count;
    $('modal-time-taken').textContent = `${mins}:${secs}`;

    $('gameover-modal').classList.remove('hidden');

    // Refresh progress & level cards in background
    loadLevelsAndProgress();
  }

  // ==================== CONFETTI CELEBRATION ====================
  function stopConfetti() {
    if (state.confettiFrame) {
      cancelAnimationFrame(state.confettiFrame);
      state.confettiFrame = null;
    }
    const canvas = $('confetti-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function launchConfetti() {
    stopConfetti();
    const canvas = $('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#00d4ff', '#a855f7', '#d946ef', '#3b82f6', '#10b981', '#f43f5e'];
    const particles = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 3.5,
      vy: 2.5 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.18,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
    }));

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y > canvas.height * 0.78) {
          p.alpha = Math.max(0, p.alpha - 0.025);
        }
        if (p.alpha > 0 && p.y < canvas.height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }
      if (alive) {
        state.confettiFrame = requestAnimationFrame(frame);
      } else {
        stopConfetti();
      }
    }
    state.confettiFrame = requestAnimationFrame(frame);
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Navbar tabs
    document.querySelectorAll('.nav-pill').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('brand-home-link').addEventListener('click', (e) => {
      e.preventDefault();
      switchView('home');
    });

    // Sound toggles
    const syncSoundUI = () => {
      const on = SoundFX.isEnabled();
      $('nav-sound-icon').textContent = on ? '🔊' : '🔇';
      $('btn-arena-sound').innerHTML = on ? '&#128266; Sound: On' : '&#128263; Sound: Off';
    };
    $('nav-sound-btn').addEventListener('click', () => {
      SoundFX.toggle();
      syncSoundUI();
    });
    $('btn-arena-sound').addEventListener('click', () => {
      SoundFX.toggle();
      syncSoundUI();
    });

    // Home CTAs
    $('btn-home-play').addEventListener('click', () => {
      startGame(state.progress.unlocked_level || 1, 'ai');
    });
    $('btn-home-levels').addEventListener('click', () => switchView('levels'));
    $('btn-home-howto').addEventListener('click', () => switchView('howto'));
    $('btn-home-2p-duel').addEventListener('click', () => {
      startGame(state.progress.unlocked_level || 1, 'pvp');
    });

    // Stats & How-to CTAs
    $('btn-stats-play').addEventListener('click', () => {
      startGame(state.progress.unlocked_level || 1, 'ai');
    });
    $('btn-howto-start').addEventListener('click', () => {
      startGame(state.progress.unlocked_level || 1, 'ai');
    });
    $('btn-howto-levels').addEventListener('click', () => switchView('levels'));

    // Reset progress
    $('btn-reset-progress').addEventListener('click', async () => {
      if (!confirm('Reset all campaign progress and statistics back to Level 1?')) return;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
      await api('/api/progress/reset', { method: 'POST' });
      await loadLevelsAndProgress();
    });

    // Arena toolbar
    $('btn-back-levels').addEventListener('click', () => {
      stopTimer();
      stopConfetti();
      switchView('levels');
    });

    $('btn-restart-game').addEventListener('click', () => {
      if (!state.gameState) return;
      if (state.gameState.moves_count > 0 && !state.gameState.game_over) {
        if (!confirm('Restart the current match? Your current board progress will be lost.')) {
          return;
        }
      }
      startGame(state.gameState.level, state.gameState.mode);
    });

    $('btn-toggle-mode').addEventListener('click', () => {
      if (!state.gameState) return;
      const nextMode = state.gameState.mode === 'ai' ? 'pvp' : 'ai';
      startGame(state.gameState.level, nextMode);
    });

    const togglePause = async () => {
      if (!state.gameState || state.gameState.game_over) return;
      state.isPaused = !state.isPaused;
      $('pause-overlay').classList.toggle('hidden', !state.isPaused);
      $('btn-pause-game').innerHTML = state.isPaused
        ? '&#9654; Resume Game'
        : '&#9208; Pause Game';
      renderArena();

      if (!state.isPaused && state.gameState.mode === 'ai' && state.gameState.current_player === 2 && !state.isBusy) {
        state.isBusy = true;
        await runAiTurnLoop();
        state.isBusy = false;
        renderArena();
      }
    };
    $('btn-pause-game').addEventListener('click', togglePause);
    $('btn-resume-game').addEventListener('click', togglePause);

    // Modal actions
    $('btn-modal-replay').addEventListener('click', () => {
      stopConfetti();
      if (!state.gameState) return;
      startGame(state.gameState.level, state.gameState.mode);
    });
    $('btn-modal-next').addEventListener('click', () => {
      stopConfetti();
      if (!state.gameState) return;
      const nextLvl = Math.min(10, state.gameState.level + 1);
      startGame(nextLvl, 'ai');
    });
    $('btn-modal-levels').addEventListener('click', () => {
      stopConfetti();
      $('gameover-modal').classList.add('hidden');
      switchView('levels');
    });
  }

  // Initialize
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    syncAndLoadLevels();
  });
})();
