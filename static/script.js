const API = '';
let currentState = [], solution = null, pathIdx = 0, playing = false, playTimer = null;

function log(msg, type='info') {
  const el = document.getElementById('log');
  const d = document.createElement('div');
  d.className = `log-entry ${type}`;
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
  d.innerHTML = `<span class="ts">${ts}</span><span class="msg">${msg}</span>`;
  el.prepend(d);
}

function showLoading(msg='Processing...') {
  document.getElementById('loadingText').textContent = msg;
  document.getElementById('loading').classList.add('show');
}
function hideLoading() { document.getElementById('loading').classList.remove('show'); }

function renderBoard(containerId, state, movedIdx=-1) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  state.forEach((v, i) => {
    const d = document.createElement('div');
    d.className = 'tile' + (v===0?' blank':'') + (i===movedIdx?' moved':'');
    d.textContent = v===0 ? '' : v;
    el.appendChild(d);
  });
}

function renderGoal() {
  const goal = [1,2,3,4,5,6,7,8,0];
  const el = document.getElementById('boardGoal');
  el.innerHTML = '';
  goal.forEach(v => {
    const d = document.createElement('div');
    d.className = 'tile' + (v===0?' blank':' goal-match');
    d.textContent = v===0 ? '' : v;
    el.appendChild(d);
  });
}

function updateHeuristic(h) {
  const maxH = 24;
  document.getElementById('hVal').textContent = h;
  document.getElementById('hBadge').textContent = `h = ${h}`;
  document.getElementById('hFill').style.width = Math.min(100,(h/maxH)*100)+'%';
}

function renderMiniBoard(state, activeClass='') {
  const grid = document.createElement('div');
  grid.className = 'mini-grid';
  state.forEach(v => {
    const t = document.createElement('div');
    t.className = 'mini-tile'+(v===0?' blank':'')+(activeClass?` ${activeClass}`:'');
    t.textContent = v===0 ? '' : v;
    grid.appendChild(t);
  });
  return grid;
}

function resetUI() {
  ['sVisited','sPath','sStep','sMove'].forEach(id => document.getElementById(id).textContent='—');
  document.getElementById('pathInfo').textContent = 'run solver to see solution path';
  document.getElementById('moveChip').textContent = '—';
  document.getElementById('moveChip').className = 'move-chip start';
  document.getElementById('pathScroll').innerHTML = '';
  document.getElementById('visitedGrid').innerHTML = '';
  document.getElementById('visitedBadge').textContent = '0 states';
  document.getElementById('solvedBadge').style.display = 'none';
  ['btnPrev','btnNext','btnPlay'].forEach(id => document.getElementById(id).disabled=true);
}

async function checkServer() {
  try {
    const r = await fetch(`${API}/api/new-puzzle`);
    if (r.ok) {
      document.getElementById('serverBadge').textContent = 'flask: connected';
      document.getElementById('serverBadge').className = 'badge green';
      log('Connected to Flask server','success');
    }
  } catch {
    document.getElementById('serverBadge').textContent = 'server offline';
    document.getElementById('serverBadge').className = 'badge';
    log('Cannot reach Flask server — run app.py','err');
  }
}

async function newPuzzle() {
  stopPlay();
  solution = null; pathIdx = 0;
  resetUI();
  showLoading('Generating puzzle...');
  try {
    const r = await fetch(`${API}/api/new-puzzle`);
    const data = await r.json();
    currentState = data.state;
    renderBoard('boardCurrent', currentState);
    updateHeuristic(data.heuristic);
    document.getElementById('btnSolve').disabled = false;
    log(`New puzzle generated — h = ${data.heuristic}`,'info');
  } catch { log('Failed to reach server','err'); }
  hideLoading();
}

async function solvePuzzle() {
  stopPlay();
  document.getElementById('btnSolve').disabled = true;
  showLoading('Running Best First Search...');
  log('Starting Best First Search...','info');
  try {
    const r = await fetch(`${API}/api/solve/${currentState.join(',')}`);
    const data = await r.json();
    if (!data.solved) { log('No solution found','err'); hideLoading(); return; }

    solution = data;
    const pathSet = new Set(data.path.map(s=>s.join(',')));

    document.getElementById('sVisited').textContent = data.stats.visited_count;
    document.getElementById('sPath').textContent    = data.stats.path_length;
    document.getElementById('visitedBadge').textContent = `${data.stats.visited_count} states`;

    // Render ALL visited states at once
    const vGrid = document.getElementById('visitedGrid');
    vGrid.innerHTML = '';
    const frag = document.createDocumentFragment();
    data.visited.forEach((s,i) => {
      const onPath = pathSet.has(s.join(','));
      const item = document.createElement('div');
      item.className = 'visited-item'+(onPath?' on-path':'');
      item.appendChild(renderMiniBoard(s, onPath?'active':''));
      const lbl = document.createElement('div');
      lbl.className = 'visited-num';
      lbl.textContent = `#${i+1}`;
      item.appendChild(lbl);
      frag.appendChild(item);
    });
    vGrid.appendChild(frag);

    pathIdx = 0;
    renderPathStep(0);
    buildPathThumbs();

    ['btnPrev','btnNext','btnPlay'].forEach(id => document.getElementById(id).disabled=false);

    const badge = document.getElementById('solvedBadge');
    badge.textContent = `solved in ${data.stats.path_length} moves`;
    badge.className = 'badge green';
    badge.style.display = '';

    log(`Solved! Path: ${data.stats.path_length} moves · visited: ${data.stats.visited_count} states`,'success');
    startPlay();
  } catch(e) { log('Solver error: '+e.message,'err'); }
  hideLoading();
}

function buildPathThumbs() {
  const scroll = document.getElementById('pathScroll');
  scroll.innerHTML = '';
  solution.path.forEach((s,i) => {
    const isGoal = i === solution.path.length-1;
    const thumb = document.createElement('div');
    thumb.className = 'path-thumb'+(isGoal?' goal-thumb':'');
    thumb.dataset.idx = i;
    thumb.appendChild(renderMiniBoard(s, i===pathIdx?'active':(isGoal?'goal-tile':'')));
    const lbl = document.createElement('div');
    lbl.className = 'thumb-label';
    lbl.textContent = i===0?'start':isGoal?'goal':`s${i}`;
    thumb.appendChild(lbl);
    thumb.onclick = () => { stopPlay(); renderPathStep(i); scrollThumb(i); };
    scroll.appendChild(thumb);
  });
}

function scrollThumb(idx) {
  const scroll = document.getElementById('pathScroll');
  const thumb = scroll.children[idx];
  if (thumb) thumb.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'});
}

function renderPathStep(idx) {
  if (!solution) return;
  pathIdx = Math.max(0, Math.min(solution.path.length-1, idx));
  const s = solution.path[pathIdx];
  const move = solution.moves[pathIdx];

  let movedIdx = -1;
  if (pathIdx > 0) {
    const prev = solution.path[pathIdx-1];
    for (let i=0;i<9;i++) { if (s[i]!==prev[i]&&s[i]!==0){movedIdx=i;break;} }
  }
  renderBoard('boardCurrent', s, movedIdx);

  const h = s.reduce((acc,v,i)=>{
    if(v===0) return acc;
    const gi=[1,2,3,4,5,6,7,8,0].indexOf(v);
    return acc+Math.abs(Math.floor(i/3)-Math.floor(gi/3))+Math.abs(i%3-gi%3);
  },0);
  updateHeuristic(h);

  const chip = document.getElementById('moveChip');
  if (pathIdx===0)                          { chip.textContent='START'; chip.className='move-chip start'; }
  else if (pathIdx===solution.path.length-1){ chip.textContent='GOAL';  chip.className='move-chip goal';  }
  else { chip.textContent=move?move.dir.toUpperCase():'—'; chip.className='move-chip'; }

  document.getElementById('sStep').textContent = pathIdx;
  document.getElementById('sMove').textContent = move?move.dir:'start';
  document.getElementById('pathInfo').textContent = `step ${pathIdx} / ${solution.path.length-1}`;

  ['btnPrev'].forEach(id=>document.getElementById(id).disabled=pathIdx===0);
  ['btnNext'].forEach(id=>document.getElementById(id).disabled=pathIdx===solution.path.length-1);

  const scroll = document.getElementById('pathScroll');
  Array.from(scroll.children).forEach((thumb,i)=>{
    const isGoal=i===solution.path.length-1;
    thumb.className='path-thumb'+(i===pathIdx?' active':'')+(isGoal?' goal-thumb':'');
    thumb.querySelectorAll('.mini-tile:not(.blank)').forEach(t=>{
      t.classList.remove('active','goal-tile');
      if(i===pathIdx) t.classList.add('active');
      else if(isGoal) t.classList.add('goal-tile');
    });
  });
  scrollThumb(pathIdx);
}

function stepPath(d) { stopPlay(); renderPathStep(pathIdx+d); }

function startPlay() {
  if (!solution) return;
  playing = true;
  document.getElementById('btnPlay').textContent = '⏸ Pause';
  const speed = parseInt(document.getElementById('speedSlider').value);
  playTimer = setInterval(()=>{
    if (pathIdx < solution.path.length-1) renderPathStep(pathIdx+1);
    else stopPlay();
  }, speed);
}

function stopPlay() {
  playing = false; clearInterval(playTimer);
  document.getElementById('btnPlay').textContent = '▶ Play';
}

function togglePlay() { if(playing) stopPlay(); else startPlay(); }

document.getElementById('speedSlider').addEventListener('input', function(){
  document.getElementById('speedVal').textContent = this.value+'ms';
  if(playing){ stopPlay(); startPlay(); }
});

renderGoal();
checkServer();
newPuzzle();

window.newPuzzle = newPuzzle;
window.solvePuzzle = solvePuzzle;
window.stepPath = stepPath;
window.togglePlay = togglePlay;