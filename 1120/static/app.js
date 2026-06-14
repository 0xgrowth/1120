// minimal API helper
async function api(path, opts) {
  const res = await fetch(path, opts);
  return await res.json();
}

let currentJapanese = null;

function showScene(id) {
  document.querySelectorAll('.scene').forEach(s => {
    if (s.id === id) {
      s.style.display = '';
      s.classList.remove('exit');
      s.classList.add('enter');
    } else if (s.style.display !== 'none') {
      s.classList.remove('enter');
      s.classList.add('exit');
      // hide after animation
      setTimeout(() => { s.style.display = 'none'; }, 300);
    } else {
      s.style.display = 'none';
    }
  });
}

async function refreshState() {
  const s = await api('/api/state');
  const playerEl = document.getElementById('player');
  const monsterEl = document.getElementById('monster');
  if (playerEl) playerEl.textContent = `Player HP: ${s.player.hp} / ${s.player.maxHp}`;
  if (monsterEl) monsterEl.textContent = `Monster HP: ${s.monster.hp}`;
}

async function fetchQuestion() {
  const q = await api('/api/question');
  currentJapanese = q.japanese;
  const jap = document.getElementById('japanese');
  if (jap) jap.textContent = q.japanese;
  const ans = document.getElementById('answer'); if (ans) ans.value = '';
  const msg = document.getElementById('message'); if (msg) msg.textContent = '';
  const next = document.getElementById('next'); if (next) next.style.display = 'none';
}

async function submitAnswer() {
  const answer = (document.getElementById('answer')||{}).value || '';
  if (!currentJapanese) return;
  const res = await api('/api/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ japanese: currentJapanese, answer }),
  });

  const msg = document.getElementById('message'); if (msg) msg.textContent = res.message || '';
  await refreshState();

  if (res.monster && res.monster.hp <= 0) {
    // show victory scene
    const vmsg = document.getElementById('victoryMsg'); if (vmsg) vmsg.textContent = res.message || 'Victory!';
    showScene('scene-victory');
    playSfx('victory');
    animatePlayerAttack();
  } else if (res.player && res.player.hp <= 0) {
    const gm = document.getElementById('gameoverMsg'); if (gm) gm.textContent = res.message || 'Defeated...';
    showScene('scene-gameover');
    playSfx('defeat');
    animateMonsterAttack();
  } else {
    const next = document.getElementById('next'); if (next) next.style.display = 'inline-block';
    if (res.correct) {
      playSfx('hit');
      animatePlayerAttack();
    } else {
      playSfx('miss');
      animateMonsterAttack();
    }
  }
}

// Simple WebAudio SFX generator (no external files)
const audioCtx = (typeof window !== 'undefined' && window.AudioContext) ? new AudioContext() : null;
function playTone(freq, duration = 0.12, type = 'sine') {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  g.connect(audioCtx.destination);
  g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
  o.start();
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  o.stop(audioCtx.currentTime + duration + 0.02);
}

function playSfx(name) {
  switch (name) {
    case 'hit': playTone(880, 0.08, 'sine'); break;
    case 'miss': playTone(220, 0.12, 'sawtooth'); break;
    case 'victory': playTone(1100, 0.16, 'triangle'); playTone(1320, 0.12, 'triangle'); break;
    case 'defeat': playTone(180, 0.24, 'sine'); break;
    default: break;
  }
}

function animatePlayerAttack() {
  const p = document.querySelector('.card img.icon.player');
  if (p) {
    p.classList.remove('attack');
    // trigger reflow
    void p.offsetWidth;
    p.classList.add('attack');
    p.addEventListener('animationend', () => p.classList.remove('attack'), { once: true });
  }
  // small flash on player HP element
  const pel = document.getElementById('player'); if (pel) { pel.classList.add('flash'); setTimeout(()=>pel.classList.remove('flash'), 260); }
}

function animateMonsterAttack() {
  const m = document.querySelector('.card img.icon.monster');
  if (m) {
    m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake');
    m.addEventListener('animationend', () => m.classList.remove('shake'), { once: true });
  }
  const mel = document.getElementById('monster'); if (mel) { mel.classList.add('flash-danger'); setTimeout(()=>mel.classList.remove('flash-danger'), 260); }
}

async function doRestartToTitle() {
  await api('/api/restart');
  showScene('scene-title');
}

async function startGame() {
  await api('/api/restart');
  await refreshState();
  await fetchQuestion();
  showScene('scene-battle');
}

window.addEventListener('load', async () => {
  // scene controls
  const startBtn = document.getElementById('startBtn');
  const submitBtn = document.getElementById('submit');
  const nextBtn = document.getElementById('next');
  const restartBtn = document.getElementById('restart');
  const victoryContinue = document.getElementById('victoryContinue');
  const victoryTitle = document.getElementById('victoryTitle');
  const goRestart = document.getElementById('goRestart');
  const goTitle = document.getElementById('goTitle');

  startBtn && startBtn.addEventListener('click', startGame);
  // music toggle and leaderboard controls
  const musicToggle = document.getElementById('musicToggle');
  let musicOn = true;
  let musicTimer = null;
  function startMusic() {
    if (!audioCtx || musicTimer) return;
    const pattern = [440, 550, 660, 880];
    musicTimer = setInterval(() => {
      pattern.forEach((f, i) => setTimeout(() => playTone(f, 0.12, 'sine'), i * 140));
    }, 560);
  }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
  if (musicToggle) {
    musicToggle.addEventListener('click', () => {
      musicOn = !musicOn;
      musicToggle.textContent = musicOn ? 'Music: On' : 'Music: Off';
      if (musicOn) startMusic(); else stopMusic();
    });
  }
  // start music by default
  startMusic();

  // leaderboard functions
  async function fetchLeaderboard() {
    const list = await api('/api/leaderboard');
    const ol = document.getElementById('leaderList');
    if (!ol) return;
    ol.innerHTML = '';
    list.forEach(item => {
      const li = document.createElement('li');
      li.textContent = `${item.name} — ${item.score}`;
      ol.appendChild(li);
    });
  }

  const submitScoreBtn = document.getElementById('submitScore');
  const viewLeaderboardBtn = document.getElementById('viewLeaderboard');
  const leaderBack = document.getElementById('leaderBack');
  const leaderTitle = document.getElementById('leaderTitle');

  submitScoreBtn && submitScoreBtn.addEventListener('click', async () => {
    const name = (document.getElementById('playerName')||{}).value || 'Anon';
    const s = await api('/api/state');
    const score = (s.player && s.player.hp) ? s.player.hp : 0;
    await api('/api/score', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ name, score }) });
    // redirect to leaderboard page
    window.location.href = '/leaderboard.html';
  });

  viewLeaderboardBtn && viewLeaderboardBtn.addEventListener('click', async () => { window.location.href = '/leaderboard.html'; });
  leaderBack && leaderBack.addEventListener('click', () => showScene('scene-victory'));
  leaderTitle && leaderTitle.addEventListener('click', () => showScene('scene-title'));
  submitBtn && submitBtn.addEventListener('click', submitAnswer);
  nextBtn && nextBtn.addEventListener('click', async () => { await fetchQuestion(); await refreshState(); });
  restartBtn && restartBtn.addEventListener('click', doRestartToTitle);
  victoryContinue && victoryContinue.addEventListener('click', async () => { await fetchQuestion(); await refreshState(); showScene('scene-battle'); });
  victoryTitle && victoryTitle.addEventListener('click', () => showScene('scene-title'));
  goRestart && goRestart.addEventListener('click', startGame);
  goTitle && goTitle.addEventListener('click', () => showScene('scene-title'));

  // initial scene
  showScene('scene-title');
});