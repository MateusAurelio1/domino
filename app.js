/* =============================================
   DOMINÓ PLACAR — app.js
   Salva dados no celular via localStorage
   ============================================= */

const STORAGE_KEY = 'domino_placar_v1';

// ---- State ----
let state = {
  nameA: 'Dupla A',
  nameB: 'Dupla B',
  scoreA: 0,
  scoreB: 0,
  target: 100,
  round: 1,
  history: [],
  historyA: [],  // stack for undo A
  historyB: [],  // stack for undo B
};

// ---- DOM refs ----
const elScoreA    = document.getElementById('scoreA');
const elScoreB    = document.getElementById('scoreB');
const elBarA      = document.getElementById('barA');
const elBarB      = document.getElementById('barB');
const elLabelA    = document.getElementById('labelA');
const elLabelB    = document.getElementById('labelB');
const elRoundNum  = document.getElementById('roundNum');
const elTarget    = document.getElementById('targetDisplay');
const elHistory   = document.getElementById('historyList');
const elWinBanner = document.getElementById('winBanner');
const elWinText   = document.getElementById('winText');
const elSettings  = document.getElementById('settingsPanel');
const elTargetIn  = document.getElementById('targetInput');
const elNameA     = document.getElementById('nameA');
const elNameB     = document.getElementById('nameB');
const cardA       = document.getElementById('cardA');
const cardB       = document.getElementById('cardB');

// ---- Init ----
function init() {
  loadState();
  render();
  bindEvents();
  registerServiceWorker();
}

// ---- Persist ----
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Não foi possível salvar:', e);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      state = { ...state, ...saved };
    }
  } catch (e) {
    console.warn('Erro ao carregar:', e);
  }
}

// ---- Render ----
function render() {
  elScoreA.textContent = state.scoreA;
  elScoreB.textContent = state.scoreB;
  elLabelA.textContent = state.nameA;
  elLabelB.textContent = state.nameB;
  elRoundNum.textContent = state.round;
  elTarget.textContent = state.target;
  elTargetIn.value = state.target;
  elNameA.value = state.nameA;
  elNameB.value = state.nameB;

  // Progress bars
  const pctA = Math.min((state.scoreA / state.target) * 100, 100);
  const pctB = Math.min((state.scoreB / state.target) * 100, 100);
  elBarA.style.width = pctA + '%';
  elBarB.style.width = pctB + '%';

  // Render history
  renderHistory();
}

function renderHistory() {
  if (state.history.length === 0) {
    elHistory.innerHTML = '<li class="history-empty">Nenhuma jogada ainda…</li>';
    return;
  }
  elHistory.innerHTML = [...state.history].reverse().map(entry => `
    <li class="history-item">
      <span class="h-team ${entry.team === 'A' ? 'h-team-a' : 'h-team-b'}">
        ${entry.team === 'A' ? state.nameA : state.nameB}
      </span>
      <span class="h-pts">+${entry.pts} pts</span>
      <span class="h-total">→ ${entry.total}</span>
      <span class="h-time">${entry.time}</span>
    </li>
  `).join('');
}

// ---- Add Points ----
function addPoints(team, pts) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  if (team === 'A') {
    state.historyA.push(state.scoreA);
    state.scoreA += pts;
    animateScore(elScoreA, cardA);
  } else {
    state.historyB.push(state.scoreB);
    state.scoreB += pts;
    animateScore(elScoreB, cardB);
  }

  state.round++;
  state.history.push({
    team,
    pts,
    total: team === 'A' ? state.scoreA : state.scoreB,
    time: timeStr,
  });

  // Vibrate on mobile if supported
  if (navigator.vibrate) navigator.vibrate(30);

  saveState();
  render();
  checkWin();
}

// ---- Undo ----
function undoPoints(team) {
  if (team === 'A' && state.historyA.length > 0) {
    state.scoreA = state.historyA.pop();
    removeLastHistoryEntry('A');
  } else if (team === 'B' && state.historyB.length > 0) {
    state.scoreB = state.historyB.pop();
    removeLastHistoryEntry('B');
  }
  if (state.round > 1) state.round--;
  saveState();
  render();
}

function removeLastHistoryEntry(team) {
  for (let i = state.history.length - 1; i >= 0; i--) {
    if (state.history[i].team === team) {
      state.history.splice(i, 1);
      break;
    }
  }
}

// ---- Animations ----
function animateScore(el, card) {
  el.classList.remove('bump');
  card.classList.remove('pulse');
  void el.offsetWidth; // reflow
  el.classList.add('bump');
  card.classList.add('pulse');
  setTimeout(() => {
    el.classList.remove('bump');
    card.classList.remove('pulse');
  }, 400);
}

// ---- Win Check ----
function checkWin() {
  if (state.scoreA >= state.target) {
    showWin(state.nameA);
  } else if (state.scoreB >= state.target) {
    showWin(state.nameB);
  }
}

function showWin(name) {
  elWinText.textContent = `🎉 ${name} venceu!`;
  elWinBanner.classList.remove('hidden');
  if (navigator.vibrate) navigator.vibrate([100, 50, 100, 50, 200]);
}

// ---- Reset ----
function resetGame() {
  if (!confirm('Resetar o placar?')) return;
  state.scoreA = 0;
  state.scoreB = 0;
  state.round = 1;
  state.history = [];
  state.historyA = [];
  state.historyB = [];
  elWinBanner.classList.add('hidden');
  saveState();
  render();
}

// ---- Settings ----
function saveSettings() {
  const newTarget = parseInt(elTargetIn.value);
  if (!isNaN(newTarget) && newTarget >= 10) state.target = newTarget;
  const na = elNameA.value.trim();
  const nb = elNameB.value.trim();
  if (na) state.nameA = na;
  if (nb) state.nameB = nb;
  elSettings.classList.add('hidden');
  saveState();
  render();
}

// ---- Events ----
function bindEvents() {
  // Point buttons
  document.querySelectorAll('.pt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      addPoints(btn.dataset.team, parseInt(btn.dataset.pts));
    });
  });

  // Undo buttons
  document.getElementById('undoA').addEventListener('click', () => undoPoints('A'));
  document.getElementById('undoB').addEventListener('click', () => undoPoints('B'));

  // Reset
  document.getElementById('btnReset').addEventListener('click', resetGame);

  // New game after win
  document.getElementById('btnNewGame').addEventListener('click', resetGame);

  // Settings toggle
  document.getElementById('btnSettings').addEventListener('click', () => {
    elSettings.classList.toggle('hidden');
  });

  // Save settings
  document.getElementById('btnSaveSettings').addEventListener('click', saveSettings);
}

// ---- Service Worker (PWA — instalar no celular) ----
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// ---- Start ----
init();
