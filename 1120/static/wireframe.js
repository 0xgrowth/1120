function showScene(id) {
  document.querySelectorAll('.scene').forEach(s => {
    s.style.display = (s.id === id) ? '' : 'none';
  });
}

window.addEventListener('load', () => {
  const startBtn = document.getElementById('startBtn');
  const btnVictory = document.getElementById('btnVictory');
  const btnGameOver = document.getElementById('btnGameOver');

  startBtn && startBtn.addEventListener('click', () => showScene('scene-battle'));
  btnVictory && btnVictory.addEventListener('click', () => { showScene('scene-victory'); if (typeof playSfx==='function') playSfx('victory'); if (typeof animatePlayerAttack==='function') animatePlayerAttack(); });
  btnGameOver && btnGameOver.addEventListener('click', () => { showScene('scene-gameover'); if (typeof playSfx==='function') playSfx('defeat'); if (typeof animateMonsterAttack==='function') animateMonsterAttack(); });

  // allow clicking the victory/gameover screens to return to title
  const victory = document.getElementById('scene-victory');
  const gameover = document.getElementById('scene-gameover');
  victory && victory.addEventListener('click', () => showScene('scene-title'));
  gameover && gameover.addEventListener('click', () => showScene('scene-title'));

  // start on title
  showScene('scene-title');
});