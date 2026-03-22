/* ═══════════════════════════════════════════════════════════════
   KURDABOARD — app.js  v5.1.1
   100% offline · IndexedDB · Full CRUD · Drag & Drop
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ─── Global Error Boundary ──────────────────────────────────── */
window.onerror = (msg, src, line, col, err) => {
  console.error('Uncaught error:', msg, 'at', src, line, col, err);
  // Show user-friendly message for critical errors
  const toast = document.getElementById('toast');
  if (toast && !toast.classList.contains('show')) {
    toast.textContent = 'Ein unerwarteter Fehler ist aufgetreten. Bitte Seite neu laden.';
    toast.classList.add('show');
    setTimeout(() => toast?.classList.remove('show'), 4000);
  }
  return false; // don't suppress default browser error handling
};

window.onunhandledrejection = ev => {
  console.error('Unhandled promise rejection:', ev.reason);
};

/* ─── Secure UID ────────────────────────────────────────────── */
const uid = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);


/* ─── Date Helpers ───────────────────────────────────────────── */
const formatDate = (dateStr, compact=false) => {
  if (!dateStr || dateStr === '—') return '—';
  const d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (!isNaN(d.getTime())) {
    if (compact) return d.toLocaleDateString('de', {day:'numeric', month:'short'});
    return d.toLocaleDateString('de', {day:'numeric', month:'short', year:'numeric'});
  }
  return dateStr; // legacy fallback
};

const isOverdue = dateStr => {
  if (!dateStr || dateStr === '—' || dateStr === 'Today') return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false; // legacy string — skip
  return d < new Date() && new Date(dateStr).toDateString() !== new Date().toDateString();
};

/* ═══════════════════════════════════════════════════════════════
   DATABASE  (IndexedDB)
═══════════════════════════════════════════════════════════════ */
const DB_NAME = 'kurdaboard-v5';
const DB_VER  = 1;
let _db;

function openDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('boards'))
        d.createObjectStore('boards', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('tasks')) {
        const ts = d.createObjectStore('tasks', { keyPath: 'id' });
        ts.createIndex('boardId', 'boardId', { unique: false });
      }
      if (!d.objectStoreNames.contains('comments')) {
        const cs = d.createObjectStore('comments', { keyPath: 'id' });
        cs.createIndex('taskId', 'taskId', { unique: false });
      }
    };
    req.onsuccess = e => { _db = e.target.result; res(); };
    req.onerror   = e => rej(e.target.error);
  });
}

const DB = {
  get:  (store, key)  => _idbR(store, 'readonly',  s => s.get(key)),
  all:  store         => _idbR(store, 'readonly',  s => s.getAll()),
  idx:  (store, i, v) => _idbR(store, 'readonly',  s => s.index(i).getAll(v)),
  put:  (store, obj)  => _idbR(store, 'readwrite', s => s.put(obj)),
  del:  (store, key)  => _idbV(store, 'readwrite', s => s.delete(key)),
};

function _idbR(store, mode, fn) {
  return new Promise((res, rej) => {
    const r = fn(_db.transaction(store, mode).objectStore(store));
    r.onsuccess = () => res(r.result);
    r.onerror   = () => rej(r.error);
  });
}
function _idbV(store, mode, fn) {
  return new Promise((res, rej) => {
    const tx = _db.transaction(store, mode);
    fn(tx.objectStore(store));
    tx.oncomplete = () => res();
    tx.onerror    = () => rej(tx.error);
  });
}
function _idbClear(store) {
  return new Promise((res, rej) => {
    const tx = _db.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete = () => res();
    tx.onerror    = () => rej(tx.error);
  });
}

/* ═══════════════════════════════════════════════════════════════
   TEAM & SEED DATA
═══════════════════════════════════════════════════════════════ */
const TEAM = [
  { id:'u1', initials:'SC', name:'Sarah Chen',    bg:'#dae2ff', fg:'#0040a2', role:'Designer'  },
  { id:'u2', initials:'AM', name:'Alex Martinez', bg:'#d6e3fb', fg:'#3b485a', role:'Developer' },
  { id:'u3', initials:'JD', name:'John Doe',      bg:'#3870ea', fg:'#ffffff', role:'Manager'   },
  { id:'u4', initials:'KL', name:'Kim Lee',        bg:'#8df7c1', fg:'#005235', role:'QA'        },
  { id:'u5', initials:'MR', name:'Marco Rossi',   bg:'#ffdad6', fg:'#93000a', role:'DevOps'    },
];
const getUser = id => TEAM.find(u => u.id === id) || TEAM[0];

const SEED_BOARDS = [
  { id:'b1', name:'Mobile App Redesign',   emoji:'📱', color:'#0b55cf', tags:['active','shared'], featured:false, updatedAt: Date.now()-7200000  },
  { id:'b2', name:'Q4 Marketing Campaign', emoji:'📢', color:'#006c47', tags:['active'],           featured:false, updatedAt: Date.now()-86400000 },
  { id:'b3', name:'Velocity Launch',       emoji:'⚡', color:'#3870ea', tags:['active','shared'],  featured:true,  updatedAt: Date.now()-3600000  },
];
const _d = (offset) => {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
const SEED_TASKS = [
  { id:'t1', boardId:'b1', column:'todo',       priority:'urgent', title:'Design system audit for mobile navigation components',      desc:'Review all navigation components across mobile screens for consistency and design-token compliance.',   assigneeId:'u1', dueDate:_d(7), checklist:[{t:'Review current patterns',d:true},{t:'Document inconsistencies',d:false},{t:'Propose changes',d:false}],                 createdAt:Date.now()-500000, updatedAt:Date.now()-7200000  },
  { id:'t2', boardId:'b1', column:'todo',       priority:'medium', title:'API documentation for the workspace module',                desc:'Write comprehensive API docs covering all REST endpoints with request/response examples.',             assigneeId:'u2', dueDate:_d(10), checklist:[{t:'List all endpoints',d:true},{t:'Write examples',d:false}],                                               createdAt:Date.now()-480000, updatedAt:Date.now()-86000    },
  { id:'t3', boardId:'b1', column:'inprogress', priority:'medium', title:'User interview analysis: Core pain points',                 desc:'Synthesize findings from 12 user interviews. Identify top 3 pain points to address in next sprint.',    assigneeId:'u3', dueDate:new Date().toISOString().slice(0,10),  checklist:[{t:'Transcribe interviews',d:true},{t:'Code themes',d:true},{t:'Write summary',d:false},{t:'Present findings',d:false}], createdAt:Date.now()-460000, updatedAt:Date.now()-1800000 },
  { id:'t4', boardId:'b1', column:'inprogress', priority:'urgent', title:'Redesign mobile onboarding flow for premium users',         desc:'Current flow has 40% drop-off on the subscription screen. We need to simplify the value proposition and reduce the number of steps from 5 to 3. Focus on visual storytelling and social proof.', assigneeId:'u1', dueDate:_d(13), checklist:[{t:'Review competitor flows',d:true},{t:'Draft new wireframes',d:true},{t:'Design high-fidelity mockups',d:false},{t:'Stakeholder approval',d:false}], createdAt:Date.now()-440000, updatedAt:Date.now()-7200000 },
  { id:'t5', boardId:'b1', column:'done',       priority:'low',    title:'Release notes for v2.4.0',                                 desc:'',                                                                                                    assigneeId:'u2', dueDate:_d(-5),  checklist:[],                                                                                                             createdAt:Date.now()-420000, updatedAt:Date.now()-604800000},
  { id:'t6', boardId:'b1', column:'done',       priority:'low',    title:'Accessibility audit Q3',                                   desc:'',                                                                                                    assigneeId:'u4', dueDate:_d(-12), checklist:[],                                                                                                             createdAt:Date.now()-400000, updatedAt:Date.now()-700000   },
  { id:'t7', boardId:'b2', column:'todo',       priority:'medium', title:'Social media content calendar for Q4',                     desc:'Plan and schedule posts across Twitter, LinkedIn, Instagram, and TikTok.',                            assigneeId:'u1', dueDate:_d(15), checklist:[{t:'Identify key dates',d:false},{t:'Draft copy',d:false}],                                               createdAt:Date.now()-380000, updatedAt:Date.now()-380000   },
  { id:'t8', boardId:'b2', column:'inprogress', priority:'urgent', title:'Email campaign A/B test setup',                            desc:'',                                                                                                    assigneeId:'u3', dueDate:_d(12), checklist:[{t:'Define variants',d:true},{t:'Set up tracking',d:false}],                                                    createdAt:Date.now()-360000, updatedAt:Date.now()-360000   },
  { id:'t9', boardId:'b3', column:'inprogress', priority:'urgent', title:'Production environment setup and CI/CD pipeline',          desc:'Configure staging and production servers with automated deployment pipeline.',                        assigneeId:'u5', dueDate:_d(16), checklist:[{t:'Provision servers',d:true},{t:'Set up CI/CD',d:true},{t:'Configure SSL',d:false},{t:'Load testing',d:false}], createdAt:Date.now()-340000, updatedAt:Date.now()-340000  },
  { id:'t10',boardId:'b3', column:'todo',       priority:'medium', title:'Beta user onboarding documentation',                       desc:'Write step-by-step onboarding guide for first 100 beta users.',                                       assigneeId:'u1', dueDate:_d(17), checklist:[],                                                                                                             createdAt:Date.now()-320000, updatedAt:Date.now()-320000  },
  { id:'t11',boardId:'b3', column:'done',       priority:'low',    title:'Domain and SSL certificate setup',                         desc:'',                                                                                                    assigneeId:'u5', dueDate:_d(5), checklist:[],                                                                                                             createdAt:Date.now()-300000, updatedAt:Date.now()-300000  },
];
const SEED_COMMENTS = [
  { id:'c1', taskId:'t4', authorId:'u2', text:'The Lottie animations for step 2 are ready. Should I link them here or wait for the prototype?', createdAt: Date.now()-3600000 },
  { id:'c2', taskId:'t4', authorId:'u1', text:'Wait for the prototype, Alex. I want to test the transitions first.',                             createdAt: Date.now()-3000000 },
  { id:'c3', taskId:'t9', authorId:'u5', text:'Servers are provisioned. Moving on to CI/CD pipeline config next.', createdAt: Date.now()-1800000 },
];

async function seedIfEmpty() {
  try {
    const existing = await DB.all('boards');
    // Exclude all internal meta keys — they live in the boards store but aren't real boards
    if (existing.filter(b => !b.id.startsWith('__')).length) return;
    await Promise.all([
      ...SEED_BOARDS.map(b   => DB.put('boards',   b)),
      ...SEED_TASKS.map(t    => DB.put('tasks',    t)),
      ...SEED_COMMENTS.map(c => DB.put('comments', c)),
    ]);
  } catch(e) {
    console.error('seedIfEmpty failed:', e);
  }
}

/* ═══════════════════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════════════════ */
const _S = {
  view:          'dashboard',
  prevView:      'dashboard',
  boardId:       '',   // set dynamically on first boot
  taskId:        null,
  task:          null,
  filter:        'all',
  search:        '',
  prio:          'medium',
  col:           'todo',
  assigneeId:    'u2',
  dueDate:       new Date().toISOString().slice(0,10),
  dragId:        null,
  currentUserId: 'u3',
  prefs:         { autosave:true, notifications:true, compact:false, autoexport:false },
};

/* Read-only proxy prevents external deletion, allows writes from inline handlers */
window.S = new Proxy(_S, {
  set(t, k, v) { t[k] = v; return true; },
  deleteProperty() { return false; },
});

/* ═══════════════════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════════════════ */
const $   = id => document.getElementById(id);
const esc = s  => s ? String(s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&#x27;').replace(/`/g,'&#x60;') : '';
const escColor = s => /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : '#0b55cf';
const escId    = s => String(s).replace(/[^a-zA-Z0-9\-_]/g, '');

const timeAgo = ts => {
  if (!ts) return 'just now';
  const d = Date.now() - ts;
  if (d < 60000)    return 'just now';
  if (d < 3600000)  return `${Math.round(d/60000)}m ago`;
  if (d < 86400000) return `${Math.round(d/3600000)}h ago`;
  return `${Math.round(d/86400000)}d ago`;
};

const COL_LABEL = { todo:'To Do', inprogress:'In Progress', done:'Done' };

const chipHTML = {
  urgent: '<span class="chip chip-urgent">Urgent</span>',
  medium: '<span class="chip chip-medium">Medium</span>',
  low:    '<span class="chip chip-low">Low</span>',
};

const avEl = (u, sz=28) =>
  `<span class="av" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.38)}px;background:${escColor(u.bg)};color:${u.fg};border:none">${esc(u.initials)}</span>`;

/* Icon helper — returns inline SVG string. Registered on window for use in index.html too */
window.ico = (name, style='') =>
  `<span class="ico"${style ? ` style="${style}"` : ''} aria-hidden="true"><svg><use href="#i-${name}"/></svg></span>`;

let _tt;
window.showToast = msg => {
  const t = $('toast');
  if (!t) return;
  // Only allow HTML for internal undo messages (never user content)
  // Internal messages are identified by containing our specific undo anchor
  const isSafeInternal = typeof msg === 'object' || 
    (typeof msg === 'string' && msg.includes('_undoDelete()'));
  if (isSafeInternal) {
    t.innerHTML = String(msg);
  } else {
    t.textContent = String(msg); // always textContent for user-derived content
  }
  t.classList.add('show');
  clearTimeout(_tt);
  _tt = setTimeout(() => t?.classList.remove('show'), 2800);
};

const showLoading = show => $('app-loader')?.classList.toggle('hidden', !show);

async function touchBoard(bid) {
  try {
    const b = await DB.get('boards', bid);
    if (b && !bid.startsWith('__')) { b.updatedAt = Date.now(); await DB.put('boards', b); }
  } catch(e) { /* non-critical — board touch failure doesn't break UX */ }
}

/* ═══════════════════════════════════════════════════════════════
   ROUTER
═══════════════════════════════════════════════════════════════ */
const VIEW_TITLE = {
  dashboard: 'Project Workspace',
  board:     'Kanban Board',
  task:      'Task Detail',
  create:    'Neue Task',
  settings:  'Einstellungen',
  profile:   'Mein Profil',
};
const FLEX_VIEWS = new Set(['board','task','create','profile']);

let _navEls = null;
const navEls = () => _navEls || (_navEls = document.querySelectorAll('.nav-link, .mob-nav-btn'));

function showView(view) {
  _S.prevView = _S.view;
  _S.view = view;

  document.querySelectorAll('.view-panel').forEach(p => {
    const active = p.id === `view-${view}`;
    p.classList.toggle('hidden', !active);
    p.classList.toggle('is-flex', active && FLEX_VIEWS.has(view));
  });

  const ht = $('header-title');
  if (ht) ht.textContent = VIEW_TITLE[view] || '';

  const back = $('header-back');
  if (back) back.classList.toggle('hidden', !['task','create','profile'].includes(view));

  navEls().forEach(el => el.classList.toggle('active', el.dataset.view === view));

  ({
    dashboard: renderDashboard,
    board:     renderBoard,
    task:      renderTask,
    create:    renderCreate,
    settings:  renderSettings,
    profile:   renderProfile,
  })[view]?.();
}
window.showView = showView;

window.goBack = () => {
  if (_S.view === 'task')    { showView('board');     return; }
  if (_S.view === 'create')  { showView(_S.prevView === 'board' ? 'board' : 'dashboard'); return; }
  if (_S.view === 'profile') { showView(_S.prevView || 'dashboard'); return; }
  showView('dashboard');
};

/* ═══════════════════════════════════════════════════════════════
   DASHBOARD
═══════════════════════════════════════════════════════════════ */
async function renderDashboard() {
  try {
  const [boards, allTasks] = await Promise.all([DB.all('boards'), DB.all('tasks')]);

  // Strip internal meta keys — __profile__, __prefs__ are not real boards
  const realBoards = boards.filter(b => b.id && !b.id.startsWith('__') && b.name);

  const visible = realBoards.filter(b => {
    if (b.archived  && _S.filter !== 'archived') return false;
    if (!b.archived && _S.filter === 'archived') return false;
    if (_S.filter === 'active' && b.archived) return false;
    if (_S.filter === 'shared' && !b.shared && !b.tags?.includes('shared')) return false;
    if (_S.search && !b.name.toLowerCase().includes(_S.search.toLowerCase())) return false;
    return true;
  }).sort((a, b) => (b.updatedAt||0) - (a.updatedAt||0));

  const list  = $('dashboard-boards');
  const empty = $('dashboard-empty');
  if (!list) return;
  empty?.classList.add('hidden'); // always hide first, re-show below if needed

  // Only show empty state when there are truly no boards matching the current filter
  if (!visible.length) {
    list.innerHTML = '';
    // If there ARE real boards but the filter hides them, show a different hint
    if (realBoards.length > 0) {
      empty.innerHTML = `
        <span class="ico" aria-hidden="true" style="font-size:48px;display:block;margin-bottom:10px;color:var(--out-v)"><svg><use href="#i-search_off"/></svg></span>
        <p style="font-weight:600;margin-bottom:3px">Keine Boards gefunden</p>
        <p style="font-size:.85rem;margin-bottom:12px">Kein Board passt zum aktuellen Filter</p>
        <button type="button" class="filter-chip active" style="margin:0 auto" onclick="setFilter('all',document.querySelector('.filter-chip'))">Alle anzeigen</button>`;
    } else {
      empty.innerHTML = `
        <span class="ico" aria-hidden="true" style="font-size:48px;display:block;margin-bottom:10px;color:var(--out-v)"><svg><use href="#i-search_off"/></svg></span>
        <p style="font-weight:600;margin-bottom:3px">Noch keine Boards</p>
        <p style="font-size:.85rem">Erstelle dein erstes Board um loszulegen</p>`;
    }
    empty?.classList.remove('hidden');
    return;
  }
  empty?.classList.add('hidden');

  list.innerHTML = visible.map(board => {
    const tasks  = allTasks.filter(t => t.boardId === board.id);
    const todo   = tasks.filter(t => t.column === 'todo').length;
    const inp    = tasks.filter(t => t.column === 'inprogress').length;
    const done   = tasks.filter(t => t.column === 'done').length;
    const pct    = tasks.length ? Math.round(done / tasks.length * 100) : 0;
    const safeId = escId(board.id);

    // Featured board gets hero card style (Velocity Launch in Stitch design)
    if (board.featured) {
      const members = [
        ...new Set(tasks.map(t => t.assigneeId))
      ].slice(0, 3).map(aid => getUser(aid));
      const extras = tasks.length > 3 ? tasks.length - 3 : 0;
      return `
      <article class="board-card board-card-featured" onclick="openBoard('${safeId}')" tabindex="0" role="button"
               onkeydown="if(event.key==='Enter')openBoard('${safeId}')"
               style="background:linear-gradient(135deg,${escColor(board.color)},${escColor(board.color)}cc)">
        <div class="board-featured-body">
          <div class="board-featured-top">
            <div class="board-featured-title">
              <span style="font-size:20px;margin-right:6px" aria-hidden="true">${esc(board.emoji||'📋')}</span>
              <span>${esc(board.name)}</span>
            </div>
            <p class="board-featured-sub">Updated ${timeAgo(board.updatedAt)}</p>
          </div>
          <div class="board-featured-foot">
            <div class="av-cluster">
              ${members.map(m => avEl(m, 30)).join('')}
              ${extras > 0 ? `<span class="av" style="width:30px;height:30px;font-size:10px;background:rgba(255,255,255,.25);color:#fff;border:none">+${extras}</span>` : ''}
            </div>
            <span class="board-priority-badge">Priority: High</span>
          </div>
        </div>
        <button type="button" class="icon-btn board-featured-menu" onclick="event.stopPropagation();boardMenu('${safeId}')"
                aria-label="Board options" style="color:rgba(255,255,255,.7)">
          ${ico('more_vert')}
        </button>
      </article>`;
    }

    // Standard board card
    return `
    <article class="board-card" onclick="openBoard('${safeId}')" tabindex="0" role="button"
             aria-label="${esc(board.name)} öffnen"
             onkeydown="if(event.key==='Enter')openBoard('${safeId}')">
      <div class="board-stripe" style="background:${escColor(board.color)}"></div>
      <div class="board-body">
        <div class="board-head">
          <div class="board-title-wrap">
            <h3 class="board-name">
              <span aria-hidden="true">${esc(board.emoji||'📋')}</span>
              ${esc(board.name)}
            </h3>
            <p class="board-sub">Updated ${timeAgo(board.updatedAt)}</p>
          </div>
          <button type="button" class="icon-btn" onclick="event.stopPropagation();boardMenu('${safeId}')" aria-label="Board options">
            ${ico('more_vert')}
          </button>
        </div>
        <div class="stat-row">
          <div class="stat-cell"><div class="stat-lbl">To Do</div><div class="stat-val">${todo}</div></div>
          <div class="stat-cell doing"><div class="stat-lbl">Doing</div><div class="stat-val">${inp}</div></div>
          <div class="stat-cell donestat"><div class="stat-lbl">Done</div><div class="stat-val">${done}</div></div>
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
        <div class="prog-row"><span>Progress</span><span class="prog-pct">${pct}%</span></div>
      </div>
    </article>`;
  }).join('');
  } catch(e) { console.error('renderDashboard:', e); showToast('Fehler beim Laden der Boards'); }
}


/* ── Board task filter ── */
let _boardFilter = '';
let _boardFilterTimer = null;
window.filterBoardTasks = q => {
  clearTimeout(_boardFilterTimer);
  _boardFilterTimer = setTimeout(() => {
    _boardFilter = q.toLowerCase().trim();
    const cards = document.querySelectorAll('.t-card');
    cards.forEach(card => {
      const title = card.querySelector('.t-title')?.textContent?.toLowerCase() || '';
      card.style.display = (!_boardFilter || title.includes(_boardFilter)) ? '' : 'none';
    });
    // Update column badge + no-results per column
    document.querySelectorAll('.k-body').forEach(col => {
      const visible = [...col.querySelectorAll('.t-card')].filter(c => c.style.display !== 'none');
      const noRes   = col.querySelector('.k-no-results');
      // Update the badge in the column header
      const colId = col.id?.replace('drop-','');
      const badge = document.querySelector(`.k-col-hd .k-badge`);
      // Find the matching col header via DOM proximity
      const kCol  = col.closest('.k-col');
      const kBadge = kCol?.querySelector('.k-badge');
      if (kBadge) kBadge.textContent = _boardFilter ? visible.length : col.querySelectorAll('.t-card').length;
      if (_boardFilter && visible.length === 0) {
        if (!noRes) {
          const d = document.createElement('div');
          d.className = 'k-no-results';
          d.style.cssText = 'text-align:center;padding:20px 8px;color:var(--out);font-size:var(--text-sm)';
          d.textContent = 'Keine Tasks gefunden';
          col.appendChild(d);
        }
      } else {
        noRes?.remove();
      }
    });
  }, 150);
};
window.openBoard = async id => {
  // Validate board exists before navigating
  try {
    const b = await DB.get('boards', id);
    if (!b) { showToast('Board nicht gefunden'); renderDashboard(); return; }
    _S.boardId = id;
    _boardFilter = '';
    showView('board');
  } catch(e) {
    _S.boardId = id;
    _boardFilter = '';
    showView('board');
  }
};
let _searchTimer = null;
window.searchBoards = q => {
  // FIX 5: debounce — wait 180ms after last keystroke before filtering
  clearTimeout(_searchTimer);
  _searchTimer = setTimeout(() => { _S.search = q; renderDashboard(); }, 180);
};
window.setFilter = (f, el) => {
  _S.filter = f;
  _S.search  = '';
  const si = $('dash-search');
  if (si) si.value = '';
  document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  renderDashboard();
};

/* ═══════════════════════════════════════════════════════════════
   KANBAN BOARD
═══════════════════════════════════════════════════════════════ */
const COLS = [
  { id:'todo',       label:'To Do'       },
  { id:'inprogress', label:'In Progress' },
  { id:'done',       label:'Done'        },
];

async function renderBoard() {
  try {
  const [board, tasks] = await Promise.all([
    DB.get('boards', _S.boardId),
    DB.idx('tasks', 'boardId', _S.boardId),
  ]);
  if (!board) {
    showToast('Board nicht gefunden');
    showView('dashboard');
    return;
  }

  const bt = $('board-title');
  if (bt) bt.innerHTML = `<span style="margin-right:6px" aria-hidden="true">${esc(board.emoji||'📋')}</span>${esc(board.name)}`;

  // Update board sprint label with board emoji
  const sl = $('board-sprint-label');
  if (sl) sl.textContent = 'Active Sprint';

  const kanban = $('kanban-cols');
  if (!kanban) return;

  kanban.innerHTML = COLS.map(col => {
    const ct     = tasks.filter(t => t.column === col.id);
    const safeCol = escId(col.id);
    return `
    <div class="k-col">
      <div class="k-col-hd">
        <div class="k-col-left">
          <span class="k-col-name">${esc(col.label)}</span>
          <span class="k-badge" style="${col.id==='done'?'background:var(--ter-c);color:var(--on-ter)':col.id==='inprogress'?'background:var(--sec-c);color:var(--on-sec-c)':''}">${ct.length}</span>
        </div>
        <button type="button" class="icon-btn k-add-btn" onclick="quickAdd('${safeCol}')" aria-label="Add task to ${esc(col.label)}">
          ${ico('add_circle')}
        </button>
      </div>
      <div class="k-body${col.id==='done'?' k-done':''}"
           id="drop-${safeCol}"
           ondragover="event.preventDefault();dragOver('${safeCol}')"
           ondragleave="dragLeave('${safeCol}')"
           ondrop="drop(event,'${safeCol}')">
        ${ct.map(taskCard).join('')}
        <div class="k-drop-zone" aria-hidden="true"></div>
      </div>
      <button type="button" class="add-dashed" onclick="quickAdd('${safeCol}')">+ Add Task</button>
    </div>`;
  }).join('');
  } catch(e) { console.error('renderBoard:', e); showToast('Fehler beim Laden des Boards'); }
}

function taskCard(t) {
  const u    = getUser(t.assigneeId);
  const inp  = t.column === 'inprogress';
  const done = t.column === 'done';
  const ck   = t.checklist || [];
  const dn   = ck.filter(c => c.d).length;
  const sid  = escId(t.id);
  const overdue  = !done && isOverdue(t.dueDate);
  const dateIcon = done
    ? ico('check_circle', 'font-size:14px')
    : overdue
      ? ico('warning', 'font-size:14px;color:var(--err)')
      : ico('calendar_today', 'font-size:14px');

  return `
  <div class="t-card${inp ? ' t-active' : ''}"
       draggable="true"
       ondragstart="dragStart(event,'${sid}')"
       ondragend="dragEnd(event)"
       ontouchstart="touchDragStart(event,'${sid}')"
       ontouchmove="touchDragMove(event)"
       ontouchend="touchDragEnd(event,'${sid}')"
       onclick="openTask('${sid}')"
       tabindex="0" role="button"
       onkeydown="if(event.key==='Enter')openTask('${sid}')">
    <div class="t-top">
      ${chipHTML[t.priority] || chipHTML.medium}
      <button type="button" class="icon-btn t-menu" onclick="event.stopPropagation();taskMenu('${sid}')" aria-label="Task options">
        ${ico('more_horiz', 'font-size:18px')}
      </button>
    </div>
    <p class="t-title${done ? ' t-done' : ''}">${esc(t.title)}</p>
    ${ck.length ? `<div class="t-ck">
      <div class="t-ck-bar"><div class="t-ck-fill" style="width:${Math.round(dn/ck.length*100)}%"></div></div>
      <span class="t-ck-lbl">${dn}/${ck.length}</span>
    </div>` : ''}
    <div class="t-foot">
      <span class="t-date${done ? ' t-date-done' : ''}">
        ${dateIcon}
        <span>${esc(formatDate(t.dueDate, true) || '—')}</span>
      </span>
      <span title="${esc(u.name)}">${avEl(u, 26)}</span>
    </div>
  </div>`;
}

/* Drag & Drop */
window.dragStart = (e, id) => {
  _S.dragId = id;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
};
window.dragEnd = e => {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.k-body').forEach(c => c.classList.remove('drag-over'));
};
window.dragOver  = col => $(`drop-${escId(col)}`)?.classList.add('drag-over');
window.dragLeave = col => $(`drop-${escId(col)}`)?.classList.remove('drag-over');
/* ─── Touch Drag & Drop (Mobile) ─────────────────────────── */
let _touchDragId = null;
let _touchClone   = null;

window.touchDragStart = (e, id) => {
  _touchDragId = id;
  const card = e.currentTarget;
  const rect = card.getBoundingClientRect();
  _touchClone = card.cloneNode(true);
  Object.assign(_touchClone.style, {
    position:'fixed', left:rect.left+'px', top:rect.top+'px',
    width:rect.width+'px', opacity:'.75', pointerEvents:'none',
    zIndex:'999', transform:'scale(1.03)', transition:'none',
    borderRadius:'var(--r-m)', boxShadow:'0 8px 32px rgba(0,0,0,.2)'
  });
  document.body.appendChild(_touchClone);
  card.style.opacity = '.3';
};

window.touchDragMove = e => {
  if (!_touchClone) return;
  e.preventDefault();
  const t = e.touches[0];
  _touchClone.style.left = (t.clientX - 40) + 'px';
  _touchClone.style.top  = (t.clientY - 40) + 'px';
  // highlight drop target
  document.querySelectorAll('.k-body').forEach(col => col.classList.remove('drag-over'));
  const el = document.elementFromPoint(t.clientX, t.clientY);
  el?.closest('.k-body')?.classList.add('drag-over');
};

window.touchDragEnd = async (e, id) => {
  if (_touchClone) { _touchClone.remove(); _touchClone = null; }
  document.querySelectorAll('.t-card').forEach(c => c.style.opacity = '');
  document.querySelectorAll('.k-body').forEach(c => c.classList.remove('drag-over'));
  const t = e.changedTouches[0];
  const el = document.elementFromPoint(t.clientX, t.clientY);
  const colEl = el?.closest('.k-body');
  if (!colEl) return;
  const col = colEl.id.replace('drop-', '');
  if (!col || !_touchDragId) return;
  try {
    const task = await DB.get('tasks', _touchDragId);
    if (!task || task.column === col) return;
    task.column = col;
    task.updatedAt = Date.now();
    await DB.put('tasks', task);
    await touchBoard(task.boardId);
    renderBoard();
    showToast(`Moved to ${COL_LABEL[col] || col}`);
  } catch(err) { console.error('touchDragEnd:', err); }
  _touchDragId = null;
};


window.drop = async (e, col) => {
  e.preventDefault();
  $(`drop-${escId(col)}`)?.classList.remove('drag-over');
  if (!_S.dragId) return;
  try {
    const task = await DB.get('tasks', _S.dragId);
    _S.dragId = null;
    if (!task || task.column === col) return;
    task.column = col;
    task.updatedAt = Date.now();
    await DB.put('tasks', task);
    await touchBoard(task.boardId);
    renderBoard();
    showToast(`Moved to ${COL_LABEL[col] || col}`);
  } catch(e) { _S.dragId = null; console.error('drop:', e); }
};

/* ═══════════════════════════════════════════════════════════════
   TASK DETAIL
═══════════════════════════════════════════════════════════════ */
window.openTask = async id => {
  try {
    const task = await DB.get('tasks', id);
    if (!task) return;
    _S.taskId = id;
    _S.task = JSON.parse(JSON.stringify(task));
    showView('task');
  } catch(e) { console.error('openTask:', e); showToast('Aufgabe konnte nicht geöffnet werden'); }
};

async function renderTask() {
  try {
  const t = _S.task;
  if (!t) return;

  const [u, comments] = await Promise.all([
    Promise.resolve(getUser(t.assigneeId)),
    DB.idx('comments', 'taskId', t.id),
  ]);

  const ck = t.checklist || [];
  const dn = ck.filter(c => c.d).length;

  const statusOpts = Object.entries(COL_LABEL).map(([v, l]) =>
    `<option value="${esc(v)}"${t.column===v?' selected':''}>${esc(l)}</option>`).join('');
  const prioOpts = ['urgent','medium','low'].map(p =>
    `<option value="${esc(p)}"${t.priority===p?' selected':''}>${p[0].toUpperCase()+p.slice(1)}</option>`).join('');

  const ckHtml = ck.map((item, i) => `
    <div class="ck-row" data-ck-index="${i}">
      <span class="ico ck-icon${item.d?' filled':''}" aria-hidden="true" onclick="toggleCheck(${i})" style="cursor:pointer;flex-shrink:0">
        <svg><use href="${item.d?'#i-check_circle':'#i-radio_button_unchecked'}"/></svg>
      </span>
      <span class="ck-text${item.d?' t-done':''}" onclick="toggleCheck(${i})" style="flex:1;cursor:pointer">${esc(item.t)}</span>
      <button type="button" class="ck-edit-btn icon-btn" onclick="editCheckItem(${i})" aria-label="Bearbeiten" style="width:24px;height:24px;opacity:.5;flex-shrink:0">
        ${ico('edit','font-size:14px')}
      </button>
      <button type="button" class="ck-del-btn icon-btn" onclick="deleteCheckItem(${i})" aria-label="Löschen" style="width:24px;height:24px;opacity:.5;flex-shrink:0;color:var(--err)">
        ${ico('delete','font-size:14px')}
      </button>
    </div>`).join('');

  const commHtml = [...comments].sort((a,b)=>a.createdAt-b.createdAt).map(c => {
    const cu = getUser(c.authorId);
    const ts = new Date(c.createdAt).toLocaleTimeString('en',{hour:'numeric',minute:'2-digit'});
    return `<div class="comm">
      ${avEl(cu, 32)}
      <div class="comm-body">
        <div class="comm-bubble">
          <div class="comm-meta">
            <span class="comm-name">${esc(cu.name)}</span>
            <span class="comm-time">${ts}</span>
          </div>
          <p class="comm-text">${esc(c.text)}</p>
        </div>
      </div>
    </div>`;
  }).join('');

  $('task-detail-inner').innerHTML = `
    <div class="td-head">
      <div class="td-chips">
        <span class="chip chip-progress">${esc(COL_LABEL[t.column]||'Active')}</span>
        <span class="td-age">Updated ${timeAgo(t.updatedAt||t.createdAt)}</span>
      </div>
      <h2 class="td-title" id="td-title-el">${esc(t.title)}</h2>
      <button type="button" class="link-btn" onclick="editTitle()">Edit title</button>
    </div>

    <div class="td-meta-grid">
      <div class="meta-cell">
        <div class="meta-lbl" id="td-status-lbl">STATUS</div>
        <select id="td-status" class="meta-sel" aria-labelledby="td-status-lbl" onchange="_S.task.column=this.value">
          ${statusOpts}
        </select>
      </div>
      <div class="meta-cell">
        <div class="meta-lbl" id="td-prio-lbl">PRIORITY</div>
        <select id="td-prio" class="meta-sel" aria-labelledby="td-prio-lbl" onchange="_S.task.priority=this.value;syncPrioColor()">
          ${prioOpts}
        </select>
      </div>
    </div>

    <div class="td-sec">
      <label class="sec-lbl" for="td-desc">DESCRIPTION</label>
      <textarea class="td-textarea" id="td-desc" oninput="_S.task.desc=this.value"
        placeholder="Add a description…">${esc(t.desc||'')}</textarea>
    </div>

    <div class="td-sec">
      <div class="sec-hd">
        <div class="sec-lbl">ASSIGNEE</div>
        <button type="button" class="link-btn" onclick="pickAssignee('td')">Change</button>
      </div>
      <div class="assignee-row" id="td-av-row" onclick="pickAssignee('td')" role="button" tabindex="0"
           onkeydown="if(event.key==='Enter')pickAssignee('td')">
        ${avEl(u, 40)}
        <div class="av-info">
          <div class="av-name">${esc(u.name)}</div>
          <div class="av-role">${esc(u.role)}</div>
        </div>
        ${ico('expand_more','color:#c1c6d6;margin-left:auto')}
      </div>
    </div>

    <div class="td-sec">
      <div class="sec-lbl">DUE DATE</div>
      <button type="button" class="date-pill" onclick="pickDate('td')">
        ${ico('calendar_today','color:#0b55cf;font-size:20px')}
        <span id="td-date">${esc(formatDate(t.dueDate)||'—')}</span>
      </button>
    </div>

    <div class="td-sec">
      <div class="sec-hd">
        <div class="sec-lbl" id="ck-lbl">CHECKLIST</div>
        <span class="ck-badge" id="ck-badge" aria-live="polite">${dn}/${ck.length} Done</span>
      </div>
      <div class="ck-card" id="td-ck" aria-labelledby="ck-lbl">
        ${ckHtml}
        <button type="button" class="ck-add-btn" onclick="addCheckItem()">
          ${ico('add','font-size:18px')} Add Item
        </button>
      </div>
    </div>

    <div class="td-sec">
      <div class="sec-lbl" style="margin-bottom:12px" id="disc-lbl">DISCUSSION</div>
      <div id="comm-list" aria-labelledby="disc-lbl">${commHtml}</div>
      <div class="comm-input-row">
        <input id="comm-input" class="comm-input" type="text" placeholder="Write a comment…"
               aria-label="Write a comment"
               onkeydown="if(event.key==='Enter')submitComment()"/>
        <button type="button" class="send-btn" onclick="submitComment()" aria-label="Send comment">
          ${ico('send')}
        </button>
      </div>
    </div>
    <div style="height:8px"></div>`;

  syncPrioColor();
  } catch(e) {
    console.error('renderTask failed:', e);
    showToast('Fehler beim Laden der Task');
  }
}

window.syncPrioColor = () => {
  const sel = $('td-prio');
  if (!sel) return;
  sel.style.color = {urgent:'#93000a',medium:'#586579',low:'#414754'}[sel.value]||'#191c1e';
};

window.toggleCheck = i => {
  if (!_S.task?.checklist?.[i]) return;
  _S.task.checklist[i].d = !_S.task.checklist[i].d;
  const row = $('td-ck')?.querySelector(`[data-ck-index="${i}"]`);
  if (row) {
    const icon = row.querySelector('.ck-icon');
    const text = row.querySelector('.ck-text');
    const done = _S.task.checklist[i].d;
    if (icon) {
      const use = icon.querySelector('use');
      if (use) use.setAttribute('href', done ? '#i-check_circle' : '#i-radio_button_unchecked');
      icon.className = `ico ck-icon${done?' filled':''}`;
    }
    if (text) text.className = `ck-text${done?' t-done':''}`;
  }
  const dn = _S.task.checklist.filter(c=>c.d).length;
  const badge = $('ck-badge');
  if (badge) badge.textContent = `${dn}/${_S.task.checklist.length} Done`;
  if (_S.prefs.autosave) saveTask(true);
};

window.addCheckItem = () => {
  modal(`<h3 class="m-title">Add Checklist Item</h3>
    <label for="m-ck" class="sr-only">Subtask text</label>
    <input id="m-ck" class="m-input" type="text" placeholder="Subtask text…" autocomplete="off"
           onkeydown="if(event.key==='Enter')confirmAddCheck()"/>
    <div class="m-actions">
      <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn-primary" onclick="confirmAddCheck()">Add</button>
    </div>`);
  setTimeout(() => $('m-ck')?.focus(), 280);
};

window.confirmAddCheck = async () => {
  const text = $('m-ck')?.value?.trim();
  if (!text) return;
  (_S.task.checklist = _S.task.checklist||[]).push({t:text, d:false});
  closeModal();
  renderTask();
  if (_S.prefs.autosave) saveTask(true);
};

window.editCheckItem = i => {
  const item = _S.task?.checklist?.[i];
  if (!item) return;
  modal(`<h3 class="m-title">Subtask bearbeiten</h3>
    <label for="m-ck-edit" class="sr-only">Subtask text</label>
    <input id="m-ck-edit" class="m-input" type="text" value="${esc(item.t)}"
           onkeydown="if(event.key==='Enter')_confirmEditCheck(${i})"/>
    <div class="m-actions">
      <button type="button" class="btn-ghost" onclick="closeModal()">Abbrechen</button>
      <button type="button" class="btn-primary" onclick="_confirmEditCheck(${i})">Speichern</button>
    </div>`);
  setTimeout(() => { const i=$('m-ck-edit'); if(i){i.focus();i.select();} }, 280);
};

window._confirmEditCheck = i => {
  const v = $('m-ck-edit')?.value?.trim();
  if (!v || !_S.task?.checklist?.[i]) return;
  _S.task.checklist[i].t = v;
  closeModal();
  renderTask();
  if (_S.prefs.autosave) saveTask(true);
};

window.deleteCheckItem = i => {
  if (!_S.task?.checklist) return;
  _S.task.checklist.splice(i, 1);
  renderTask();
  if (_S.prefs.autosave) saveTask(true);
};

window.editTitle = () => {
  modal(`<h3 class="m-title">Edit Title</h3>
    <label for="m-title" class="sr-only">Task title</label>
    <input id="m-title" class="m-input" type="text" value="${esc(_S.task?.title||'')}"
           onkeydown="if(event.key==='Enter')confirmTitle()"/>
    <div class="m-actions">
      <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn-primary" onclick="confirmTitle()">Save</button>
    </div>`);
  setTimeout(() => { const i=$('m-title'); if(i){i.focus();i.select();} }, 280);
};

window.confirmTitle = () => {
  const v = $('m-title')?.value?.trim();
  if (!v) return;
  _S.task.title = v;
  const el = $('td-title-el');
  if (el) el.textContent = v;
  closeModal();
  if (_S.prefs.autosave) saveTask(true);
};

window.submitComment = async () => {
  const inp  = $('comm-input');
  const text = inp?.value?.trim();
  if (!text) return;
  try {
  await DB.put('comments', {id:uid(), taskId:_S.taskId, authorId:_S.currentUserId, text, createdAt:Date.now()});
  inp.value = '';
  const u  = getUser(_S.currentUserId);
  const ts = new Date().toLocaleTimeString('en', {hour:'numeric',minute:'2-digit'});
  const div = document.createElement('div');
  div.className = 'comm';
  div.innerHTML = `${avEl(u,32)}
    <div class="comm-body"><div class="comm-bubble">
      <div class="comm-meta"><span class="comm-name">${esc(u.name)}</span><span class="comm-time">${ts}</span></div>
      <p class="comm-text">${esc(text)}</p>
    </div></div>`;
  $('comm-list')?.appendChild(div);
  div.scrollIntoView({behavior:'smooth',block:'nearest'});
  showToast('Comment sent');
  } catch(e) { console.error('submitComment:', e); showToast('Kommentar konnte nicht gespeichert werden'); }
};

let _saveTouchTimer = null;
window.saveTask = async (silent=false) => {
  if (!_S.task) return;
  try {
    const desc   = $('td-desc')?.value;
    const status = $('td-status')?.value;
    const prio   = $('td-prio')?.value;
    const due    = $('td-date')?.textContent;
    if (desc   !== undefined) _S.task.desc     = desc;
    if (status)               _S.task.column   = status;
    if (prio)                 _S.task.priority = prio;
    // dueDate kept in sync via _calPick / _calClear
    _S.task.updatedAt = Date.now();
    await DB.put('tasks', _S.task);
    if (silent) {
      clearTimeout(_saveTouchTimer);
      _saveTouchTimer = setTimeout(() => touchBoard(_S.task.boardId), 2000);
    } else {
      clearTimeout(_saveTouchTimer);
      await touchBoard(_S.task.boardId);
      showToast('✓ Änderungen gespeichert');
      setTimeout(() => goBack(), 200);
    }
  } catch(e) {
    console.error('saveTask failed:', e);
    if (!silent) showToast('Fehler beim Speichern — bitte erneut versuchen');
  }
};

window.deleteTask = () => modal(`
  <h3 class="m-title">Delete Task?</h3>
  <p class="m-text">This action cannot be undone.</p>
  <div class="m-actions">
    <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn-danger" onclick="confirmDeleteTask()">Delete</button>
  </div>`);

window.confirmDeleteTask = async () => {
  try {
    const taskSnap = JSON.parse(JSON.stringify(_S.task));
    const taskId   = _S.taskId;
    const comms    = await DB.idx('comments','taskId', taskId);
    await DB.del('tasks', taskId);
    await Promise.all(comms.map(c => DB.del('comments', c.id)));
    closeModal();
    goBack();
    renderBoard();
    // Show undo toast for 5s
    const t = $('toast');
    if (t) {
      t.innerHTML = 'Task gelöscht &nbsp;<button type="button" onclick="_undoDelete()" style="background:none;border:none;color:#7dd3fc;font-weight:700;cursor:pointer;font-size:inherit;padding:0;text-decoration:underline">Rückgängig</button>';
      t.classList.add('show');
      window._deletedTask  = taskSnap;
      window._deletedComms = comms;
      window._undoTimer = setTimeout(() => { t?.classList.remove('show'); window._deletedTask = null; }, 5000);
    }
  } catch(e) {
    console.error('confirmDeleteTask failed:', e);
    closeModal();
    showToast('Fehler beim Löschen');
  }
};

window._undoDelete = async () => {
  clearTimeout(window._undoTimer);
  // Restore comments if they were saved (quickDeleteTask path)
  if (window._deletedComments?.length) {
    await Promise.all(window._deletedComments.map(c => DB.put('comments', c)));
    window._deletedComments = null;
  }
  $('toast')?.classList.remove('show');
  if (!window._deletedTask) return;
  try {
    await DB.put('tasks', window._deletedTask);
    await Promise.all((window._deletedComms||[]).map(c => DB.put('comments', c)));
    window._deletedTask = null;
    showToast('✓ Task wiederhergestellt');
    renderBoard();
  } catch(e) { showToast('Wiederherstellen fehlgeschlagen'); }
};

/* ═══════════════════════════════════════════════════════════════
   CREATE TASK
═══════════════════════════════════════════════════════════════ */
async function renderCreate() {
  try {
  const boards = await DB.all('boards');
  const sel = $('ct-board');
  if (sel) sel.innerHTML = boards.filter(b=>!b.archived)
    .map(b=>`<option value="${escId(b.id)}"${b.id===_S.boardId?' selected':''}>${esc(b.name)}</option>`).join('');
  const t=$('ct-title'); if(t) t.value='';
  const d=$('ct-desc');  if(d) d.value='';
  _S.prio='medium'; _S.col='todo'; _S.assigneeId='u2';
  _S.dueDate = new Date().toISOString().slice(0,10);
  document.querySelectorAll('.prio-btn').forEach(b => b.classList.toggle('prio-active', b.dataset.p==='medium'));
  document.querySelectorAll('.col-chip').forEach(b => b.classList.toggle('active', b.dataset.col==='todo'));
  updateCreateAv();
  const dl=$('ct-date'); if(dl) dl.textContent=formatDate(_S.dueDate);
  } catch(e) { console.error('renderCreate failed:', e); }
}

function updateCreateAv() {
  const u=getUser(_S.assigneeId), av=$('ct-av'), nm=$('ct-aname');
  if(av){av.textContent=u.initials;av.style.background=escColor(u.bg);av.style.color=u.fg;}
  if(nm) nm.textContent=u.name;
}

window.selectPrio = (p,btn) => {
  _S.prio=p;
  document.querySelectorAll('.prio-btn').forEach(b=>b.classList.remove('prio-active'));
  btn.classList.add('prio-active');
};
window.selectCol = (c,btn) => {
  _S.col=c;
  document.querySelectorAll('.col-chip').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
};

window.createTask = async () => {
  const title = $('ct-title')?.value?.trim();
  if (!title) { $('ct-title')?.focus(); showToast('Bitte einen Titel eingeben'); return; }
  const boardId = $('ct-board')?.value || _S.boardId;
  const btn = document.querySelector('.create-footer .btn-primary');
  if (btn) { btn.disabled = true; btn.textContent = 'Wird erstellt…'; }
  try {
    await DB.put('tasks', {
      id:uid(), boardId, title,
      desc:$('ct-desc')?.value?.trim()||'',
      priority:_S.prio, column:_S.col,
      assigneeId:_S.assigneeId, dueDate:_S.dueDate,
      checklist:[], createdAt:Date.now(), updatedAt:Date.now(),
    });
    await touchBoard(boardId);
    _S.boardId = boardId;
    showToast('✓ Task erstellt!');
    showView('board');
  } catch(e) {
    console.error('createTask failed:', e);
    showToast('Fehler beim Erstellen der Task');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = 'Task erstellen <span class="ico" aria-hidden="true"><svg><use href="#i-bolt"/></svg></span>'; }
  }
};

window.quickAdd = col => { _S.col=col; _S.prevView='board'; showView('create'); };

/* ═══════════════════════════════════════════════════════════════
   SETTINGS
═══════════════════════════════════════════════════════════════ */
async function renderSettings() {
  try {
    const [tasks, boards] = await Promise.all([DB.all('tasks'), DB.all('boards')]);
    const se = $('settings-stats'); if(!se) return;
    const realTasks = tasks.filter(t=>t.boardId && !t.boardId.startsWith('__'));
    const dn = realTasks.filter(t=>t.column==='done').length;
    se.innerHTML = [
      {l:'Boards', v:boards.filter(b=>!b.archived && !b.id.startsWith('__')).length},
      {l:'Tasks',  v:realTasks.length},
      {l:'Done',   v:dn},
    ].map(s=>`<div class="stat-box"><div class="stat-box-n">${s.v}</div><div class="stat-box-l">${s.l}</div></div>`).join('');
    document.querySelectorAll('.settings-row[onclick*="togglePref"]').forEach(row => {
      const match = row.getAttribute('onclick')?.match(/togglePref\('([^']+)'/);
      if (!match) return;
      const key = match[1];
      const sw  = row.querySelector('.toggle-sw');
      if (!sw) return;
      sw.classList.toggle('on', !!_S.prefs[key]);
      sw.setAttribute('aria-checked', _S.prefs[key] ? 'true' : 'false');
    });
    // Sync dark mode toggle
    const dmSw = document.getElementById('dark-mode-sw');
    const dmRow = document.getElementById('dark-mode-row');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (dmSw) { dmSw.classList.toggle('on', isDark); dmSw.setAttribute('aria-checked', isDark ? 'true' : 'false'); }
    if (dmRow) dmRow.setAttribute('aria-checked', isDark ? 'true' : 'false');
  } catch(e) { console.error('renderSettings failed:', e); }
}

window.toggleDarkMode = async (row) => {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const next = !isDark;
  document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  const sw = document.getElementById('dark-mode-sw');
  if (sw) { sw.classList.toggle('on', next); sw.setAttribute('aria-checked', next ? 'true' : 'false'); }
  if (row) row.setAttribute('aria-checked', next ? 'true' : 'false');
  // Persist
  try { await DB.put('boards', { id:'__prefs__', data:{ ..._S.prefs, darkMode: next } }); } catch(e) {}
  _S.prefs.darkMode = next;
  showToast(next ? '🌙 Dark Mode aktiviert' : '☀️ Light Mode aktiviert');
};

window.togglePref = async (key,row) => {
  _S.prefs[key]=!_S.prefs[key];
  const sw=row.querySelector('.toggle-sw');
  sw?.classList.toggle('on',_S.prefs[key]);
  sw?.setAttribute('aria-checked', _S.prefs[key] ? 'true' : 'false');
  // Apply compact mode immediately
  if (key === 'compact') {
    document.getElementById('shell')?.classList.toggle('compact-mode', _S.prefs.compact);
  }
  if (key === 'notifications' && _S.prefs.notifications) {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(p => {
        if (p !== 'granted') {
          _S.prefs.notifications = false;
          row.querySelector('.toggle-sw')?.classList.remove('on');
          showToast('Benachrichtigungen wurden abgelehnt');
        }
      });
    }
  }
  try { await DB.put('boards', { id:'__prefs__', data:{ ..._S.prefs } }); } catch(e) {}
  const labels = {compact:'Compact mode', autosave:'Auto-save', notifications:'Notifications', autoexport:'Auto-export'};
  showToast((_S.prefs[key] ? '✓ ' : '') + (labels[key]||key) + (_S.prefs[key] ? ' enabled' : ' disabled'));
};

/* ═══════════════════════════════════════════════════════════════
   IMPORT / EXPORT
═══════════════════════════════════════════════════════════════ */

/* ── Export ── */
window.exportData = async (silent=false) => {
  try {
    const [boards, tasks, comments] = await Promise.all([
      DB.all('boards'), DB.all('tasks'), DB.all('comments'),
    ]);
    const cleanBoards = boards.filter(b => !b.id.startsWith('__'));
    const payload = {
      version:    '5.1',
      exportedAt: new Date().toISOString(),
      boards:     cleanBoards,
      tasks,
      comments,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `kurdaboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    if (!silent) showToast(`\u2713 Exported ${cleanBoards.length} boards, ${tasks.length} tasks`);
    return true;
  } catch(e) {
    console.error('Export failed:', e);
    if (!silent) showToast('Export failed');
    return false;
  }
};

/* ── Import: open file picker ── */
window.importData = () => {
  let inp = document.getElementById('import-file-input');
  // Fallback: create input dynamically if somehow missing from DOM
  if (!inp) {
    inp = document.createElement('input');
    inp.type = 'file';
    inp.id = 'import-file-input';
    inp.accept = '.json,application/json';
    inp.style.display = 'none';
    inp.onchange = window.handleImportFile;
    document.body.appendChild(inp);
  }
  inp.value = '';
  inp.click();
};

/* ── Import: drop on settings zone ── */
window.handleSettingsDrop = ev => {
  const file = ev.dataTransfer?.files?.[0];
  if (!file) return;
  if (!file.name.endsWith('.json') && file.type !== 'application/json') {
    showToast('Bitte eine .json Backup-Datei ablegen');
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const raw = JSON.parse(e.target.result);
      _showImportPreview(raw);
    } catch {
      modal(`
        <h3 class="m-title" style="color:var(--err)">Ungültige Datei</h3>
        <p class="m-text">Die Datei konnte nicht gelesen werden. Bitte eine gültige KurdaBoard-Backup-Datei (.json) verwenden.</p>
        <div class="m-actions"><button type="button" class="btn-primary" onclick="closeModal()">OK</button></div>`);
    }
  };
  reader.readAsText(file);
};

/* ── Import: file selected ── */
window.handleImportFile = ev => {
  const file = ev.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const raw = JSON.parse(e.target.result);
      _showImportPreview(raw);
    } catch(err) {
      modal(`
        <h3 class="m-title" style="color:var(--err)">Invalid File</h3>
        <p class="m-text">Could not read this file. Make sure you are importing a KurdaBoard backup (.json).</p>
        <div class="m-actions"><button type="button" class="btn-primary" onclick="closeModal()">OK</button></div>`);
    }
  };
  reader.readAsText(file);
};

/* ── Import: validate + preview modal ── */
function _showImportPreview(data) {
  const boards   = Array.isArray(data.boards)   ? data.boards   : [];
  const tasks    = Array.isArray(data.tasks)     ? data.tasks    : [];
  const comments = Array.isArray(data.comments)  ? data.comments : [];

  const errs = [];
  if (!boards.length && !tasks.length) errs.push('No boards or tasks found in this file.');
  const sb = boards[0];
  if (sb && (!sb.id || !sb.name)) errs.push('Board entries are missing required fields (id, name).');
  const st = tasks[0];
  if (st && (!st.id || !st.boardId || !st.title)) errs.push('Task entries are missing required fields (id, boardId, title).');

  if (errs.length) {
    modal(`
      <h3 class="m-title" style="color:var(--err)">Invalid Backup</h3>
      <p class="m-text">This file is not a valid KurdaBoard backup:</p>
      <ul style="margin:0 0 14px;padding-left:18px;font-size:.875rem;color:var(--on-v);line-height:1.9">
        ${errs.map(e => `<li>${esc(e)}</li>`).join('')}
      </ul>
      <div class="m-actions"><button type="button" class="btn-primary" onclick="closeModal()">OK</button></div>`);
    return;
  }

  window._importPayload = { boards, tasks, comments };
  window._importMode    = 'merge';

  const exportedAt = data.exportedAt
    ? new Date(data.exportedAt).toLocaleString('de', {
        day:'2-digit', month:'2-digit', year:'numeric',
        hour:'2-digit', minute:'2-digit'
      })
    : 'Unknown date';

  modal(`
    <h3 class="m-title">Import Backup</h3>

    <div style="background:var(--surf-lo);border-radius:var(--r-m);padding:12px 14px;margin-bottom:18px">
      <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--out);margin-bottom:10px">File Contents</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center">
        <div><div style="font-size:1.4rem;font-weight:900;color:var(--pri)">${boards.length}</div><div style="font-size:10px;color:var(--out);text-transform:uppercase;font-weight:700;margin-top:2px">Boards</div></div>
        <div><div style="font-size:1.4rem;font-weight:900;color:var(--pri)">${tasks.length}</div><div style="font-size:10px;color:var(--out);text-transform:uppercase;font-weight:700;margin-top:2px">Tasks</div></div>
        <div><div style="font-size:1.4rem;font-weight:900;color:var(--pri)">${comments.length}</div><div style="font-size:10px;color:var(--out);text-transform:uppercase;font-weight:700;margin-top:2px">Comments</div></div>
      </div>
      <div style="font-size:11px;color:var(--out);text-align:center;margin-top:10px;border-top:1px solid var(--surf-hi);padding-top:8px">
        Saved: ${esc(exportedAt)}
      </div>
    </div>

    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--out);margin-bottom:8px">Import Mode</div>
    <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:18px">
      <button type="button" id="im-merge" class="import-mode-btn import-mode-active" onclick="_setImportMode('merge')">
        <span class="ico" style="font-size:20px;color:var(--pri);flex-shrink:0"><svg><use href="#i-swap_horiz"/></svg></span>
        <div style="text-align:left">
          <div style="font-weight:700;font-size:.875rem">Merge with existing data</div>
          <div style="font-size:11px;color:var(--out);font-weight:400;margin-top:2px">Adds imported boards and tasks. Existing items with the same ID will be updated.</div>
        </div>
      </button>
      <button type="button" id="im-replace" class="import-mode-btn" onclick="_setImportMode('replace')">
        <span class="ico" style="font-size:20px;color:var(--err);flex-shrink:0"><svg><use href="#i-delete_sweep"/></svg></span>
        <div style="text-align:left">
          <div style="font-weight:700;font-size:.875rem">Replace everything</div>
          <div style="font-size:11px;color:var(--out);font-weight:400;margin-top:2px">Deletes all current data first, then loads this backup. Cannot be undone.</div>
        </div>
      </button>
    </div>

    <div class="m-actions">
      <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="button" id="import-go-btn" class="btn-primary" onclick="_executeImport()">\u2713 Merge &amp; Import</button>
    </div>`);
}

window._setImportMode = mode => {
  window._importMode = mode;
  document.querySelectorAll('.import-mode-btn').forEach(b => b.classList.remove('import-mode-active'));
  document.getElementById(`im-${mode}`)?.classList.add('import-mode-active');
  const btn = document.getElementById('import-go-btn');
  if (btn) {
    btn.textContent = mode === 'replace' ? '⚠ Replace & Import' : '✓ Merge & Import';
    btn.style.background = mode === 'replace' ? 'var(--err)' : '';
  }
};

window._executeImport = async () => {
  const { boards, tasks, comments } = window._importPayload || {};
  if (!boards) { closeModal(); return; }

  const mode = window._importMode || 'merge';
  closeModal();
  showToast('Importiere…');

  try {
    if (mode === 'replace') {
      // Profile und Prefs vor dem Löschen sichern
      const [profile, prefs] = await Promise.all([
        DB.get('boards', '__profile__').catch(() => null),
        DB.get('boards', '__prefs__').catch(() => null),
      ]);
      await Promise.all(['boards','tasks','comments'].map(_idbClear));
      const metaRestore = [profile, prefs].filter(Boolean);
      if (metaRestore.length) await Promise.all(metaRestore.map(m => DB.put('boards', m)));
    }

    // Boards einzeln schreiben mit Fehlerbehandlung
    let boardsOk = 0, tasksOk = 0, commentsOk = 0;
    const validBoards   = boards.filter(b => b.id && b.name && !b.id.startsWith('__'));
    const validTasks    = tasks.filter(t => t.id && t.boardId && t.title);
    const validComments = comments.filter(c => c.id && c.taskId);

    for (const b of validBoards) {
      try { await DB.put('boards', b); boardsOk++; } catch(e) { console.warn('Board skip:', b.id, e); }
    }
    for (const t of validTasks) {
      try { await DB.put('tasks', t); tasksOk++; } catch(e) { console.warn('Task skip:', t.id, e); }
    }
    for (const c of validComments) {
      try { await DB.put('comments', c); commentsOk++; } catch(e) { console.warn('Comment skip:', c.id, e); }
    }

    window._importPayload = null;
    window._importMode    = 'merge';

    const label = mode === 'replace' ? 'Ersetzt mit' : 'Zusammengeführt';
    const skipped = (boards.length - boardsOk) + (tasks.length - tasksOk);
    const skipNote = skipped > 0 ? ` (${skipped} übersprungen)` : '';
    showToast(`✓ ${label}: ${boardsOk} Boards, ${tasksOk} Aufgaben${skipNote}`);

    // Vollständiger UI-Refresh
    setTimeout(async () => {
      _S.boardId = (await DB.all('boards')).filter(b => !b.id.startsWith('__'))[0]?.id || 'b1';
      showView('dashboard');
    }, 400);

  } catch(e) {
    console.error('Import fehlgeschlagen:', e);
    showToast('Import fehlgeschlagen — Details in der Konsole');
  }
};

/* ── Auto-Export on close / tab hidden ── */
// visibilitychange fires reliably on mobile and desktop when tab is closed/switched
let _exportedOnHide = false;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && _S.prefs.autoexport) {
    _exportedOnHide = true;
    exportData(true);   // silent — no toast
  }
  if (document.visibilityState === 'visible') _exportedOnHide = false;
});
// beforeunload as secondary trigger for desktop browsers (skip if already exported)
window.addEventListener('beforeunload', () => {
  if (_S.prefs.autoexport && !_exportedOnHide) exportData(true);
});

window.resetData = () => modal(`
  <h3 class="m-title" style="color:#ba1a1a">Reset All Data?</h3>
  <p class="m-text">All boards, tasks, and comments will be permanently deleted and restored to defaults.</p>
  <div class="m-actions">
    <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn-danger" onclick="confirmReset()">Reset</button>
  </div>`);

window.confirmReset = async () => {
  await Promise.all(['boards','tasks','comments'].map(_idbClear));
  await seedIfEmpty();
  // Reset in-memory state to avoid stale references
  _S.taskId = null;
  _S.task   = null;
  _S.search = '';
  _S.filter = 'all';
  // Reset boardId to first seeded board
  try {
    const boards = await DB.all('boards');
    const first = boards.find(b => !b.id.startsWith('__'));
    if (first) _S.boardId = first.id;
  } catch(e) {}
  closeModal();
  showToast('✓ Reset to defaults');
  setTimeout(()=>showView('dashboard'),400);
};

/* ═══════════════════════════════════════════════════════════════
   BOARD MANAGEMENT
═══════════════════════════════════════════════════════════════ */
window.boardMenu = async id => {
  const board=await DB.get('boards',id); if(!board) return;
  const sid=escId(id);
  const archiveBtn = board.archived
    ? `<button type="button" class="m-item" onclick="unarchiveBoard('${sid}')">${ico('archive')}Wiederherstellen</button>`
    : `<button type="button" class="m-item" onclick="archiveBoard('${sid}')">${ico('archive')}Archivieren</button>`;
  const featuredBtn = `<button type="button" class="m-item" onclick="toggleFeatured('${sid}')">${ico('star')}${board.featured?'Von Startseite entfernen':'Als Featured anzeigen'}</button>`;
  modal(`<h3 class="m-title">${esc(board.name)}</h3>
    <div class="m-menu">
      <button type="button" class="m-item" onclick="closeModal();openBoard('${sid}')">${ico('open_in_new')}Board öffnen</button>
      <button type="button" class="m-item" onclick="renameBoard('${sid}')">${ico('edit')}Umbenennen</button>
      <button type="button" class="m-item" onclick="editBoardMeta('${sid}')">${ico('palette')}Icon & Farbe ändern</button>
      ${featuredBtn}
      ${archiveBtn}
      <button type="button" class="m-item danger" onclick="deleteBoardModal('${sid}')">${ico('delete')}Board löschen</button>
    </div>`);
};
window.openBoardMenu = id => boardMenu(id||_S.boardId);

window.renameBoard = async id => {
  const b=await DB.get('boards',id); if(!b) return;
  const sid=escId(id);
  modal(`<h3 class="m-title">Rename Board</h3>
    <label for="m-rename" class="sr-only">Board name</label>
    <input id="m-rename" class="m-input" type="text" value="${esc(b.name)}"
           onkeydown="if(event.key==='Enter')confirmRename('${sid}')"/>
    <div class="m-actions">
      <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn-primary" onclick="confirmRename('${sid}')">Save</button>
    </div>`);
  setTimeout(()=>{const i=$('m-rename');if(i){i.focus();i.select();}},280);
};

window.confirmRename = async id => {
  try {
    const v=$('m-rename')?.value?.trim(); if(!v) return;
    const b=await DB.get('boards',id); if(!b) return;
    b.name=v; b.updatedAt=Date.now();
    await DB.put('boards',b);
    closeModal();
    showToast('Board umbenannt');
    const bt=$('board-title'); if(bt&&_S.boardId===id) bt.textContent=v;
    renderDashboard();
  } catch(e) {
    console.error('confirmRename failed:', e);
    closeModal();
    showToast('Fehler beim Umbenennen');
  }
};

window.archiveBoard = async id => {
  try {
    const b=await DB.get('boards',id); if(!b) return;
    b.archived=true; b.updatedAt=Date.now();
    b.tags=(b.tags||[]).filter(t=>t!=='active');
    await DB.put('boards',b);
    closeModal();
    showToast('Board archiviert');
    renderDashboard();
  } catch(e) {
    console.error('archiveBoard failed:', e);
    closeModal();
    showToast('Fehler beim Archivieren');
  }
};

window.unarchiveBoard = async id => {
  try {
    const b=await DB.get('boards',id); if(!b) return;
    b.archived=false; b.updatedAt=Date.now();
    b.tags=[...(b.tags||[]).filter(t=>t!=='active'),'active'];
    await DB.put('boards',b);
    closeModal(); showToast('Board wiederhergestellt'); renderDashboard();
  } catch(e) { closeModal(); showToast('Fehler'); }
};

window.toggleFeatured = async id => {
  try {
    const boards = await DB.all('boards');
    // Only one board can be featured at a time
    await Promise.all(boards
      .filter(b => !b.id.startsWith('__') && b.featured && b.id !== id)
      .map(b => { b.featured=false; return DB.put('boards',b); }));
    const b=await DB.get('boards',id); if(!b) return;
    b.featured=!b.featured; b.updatedAt=Date.now();
    await DB.put('boards',b);
    closeModal();
    showToast(b.featured ? '⭐ Als Featured gesetzt' : 'Featured entfernt');
    renderDashboard();
  } catch(e) { closeModal(); showToast('Fehler'); }
};

window.editBoardMeta = async id => {
  const b=await DB.get('boards',id); if(!b) return;
  const sid=escId(id);
  let _e=b.emoji||'📋', _c=b.color||'#0b55cf';
  const emojis=['📱','📢','⚡','🎯','🚀','💡','🔬','📊','🛒','🎨','🗂️','🔧','📋','🏆','🔑','💎'];
  const colors=['#0b55cf','#006c47','#3870ea','#ba1a1a','#525f73','#7b5ea7','#b45309','#0f766e'];
  window._emBoardId=sid;
  window._pickEmB=(e,btn)=>{ _e=e; document.querySelectorAll('.emoji-btn').forEach(b=>b.classList.remove('sel')); btn.classList.add('sel'); };
  window._pickColB=(c,btn)=>{ _c=c; document.querySelectorAll('.color-dot').forEach(b=>b.classList.remove('sel')); btn.classList.add('sel'); };
  window._saveMetaBoard=async()=>{
    const board=await DB.get('boards',sid); if(!board) return;
    board.emoji=_e; board.color=escColor(_c); board.updatedAt=Date.now();
    await DB.put('boards',board);
    closeModal(); showToast('Board aktualisiert'); renderDashboard();
  };
  modal(`<h3 class="m-title">Icon & Farbe</h3>
    <label class="m-lbl">Icon</label>
    <div class="emoji-grid">${emojis.map(e=>`<button type="button" class="emoji-btn${e===_e?' sel':''}" onclick="_pickEmB('${esc(e)}',this)">${esc(e)}</button>`).join('')}</div>
    <label class="m-lbl">Farbe</label>
    <div class="color-row">${colors.map(c=>`<button type="button" class="color-dot${c===_c?' sel':''}" style="background:${escColor(c)}" onclick="_pickColB('${esc(c)}',this)"></button>`).join('')}</div>
    <div class="m-actions" style="margin-top:18px">
      <button type="button" class="btn-ghost" onclick="closeModal()">Abbrechen</button>
      <button type="button" class="btn-primary" onclick="_saveMetaBoard()">Speichern</button>
    </div>`);
};

window.deleteBoardModal = id => {
  const sid=escId(id);
  modal(`<h3 class="m-title" style="color:#ba1a1a">Delete Board?</h3>
    <p class="m-text">All tasks and comments in this board will be permanently deleted.</p>
    <div class="m-actions">
      <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn-danger" onclick="confirmDeleteBoard('${sid}')">Delete</button>
    </div>`);
};

window.confirmDeleteBoard = async id => {
  try {
    // Gather all IDs first, then delete in bulk for consistency
    const [tasks, allComments] = await Promise.all([
      DB.idx('tasks','boardId',id),
      DB.all('comments'),
    ]);
    const taskIds     = tasks.map(t => t.id);
    const commentIds  = allComments
      .filter(c => taskIds.includes(c.taskId))
      .map(c => c.id);
    // Delete all in parallel — if any fail, catch below
    await Promise.all([
      DB.del('boards', id),
      ...taskIds.map(tid => DB.del('tasks', tid)),
      ...commentIds.map(cid => DB.del('comments', cid)),
    ]);
    closeModal();
    showToast('Board gelöscht');
    if(_S.view==='board' && _S.boardId===id) showView('dashboard');
    else renderDashboard();
  } catch(e) {
    console.error('Board delete failed:', e);
    showToast('Fehler beim Löschen — Bitte erneut versuchen');
    closeModal();
  }
};

window.newBoardModal = () => {
  let _e='📋', _c='#0b55cf';
  const emojis=['📱','📢','⚡','🎯','🚀','💡','🔬','📊','🛒','🎨','🗂️','🔧'];
  const colors=['#0b55cf','#006c47','#3870ea','#ba1a1a','#525f73','#7b5ea7','#b45309'];

  window._pickEmoji=(e,btn)=>{ _e=e; document.querySelectorAll('.emoji-btn').forEach(b=>b.classList.remove('sel')); btn.classList.add('sel'); };
  window._pickColor=(c,btn)=>{ _c=c; document.querySelectorAll('.color-dot').forEach(b=>b.classList.remove('sel')); btn.classList.add('sel'); };
  window._confirmNewBoard=async()=>{
    const name=$('m-bname')?.value?.trim(); if(!name) return;
    await DB.put('boards',{id:uid(),name,emoji:_e,color:escColor(_c),tags:['active'],updatedAt:Date.now()});
    closeModal(); showToast(`"${name}" created`); renderDashboard();
  };

  modal(`<h3 class="m-title">New Board</h3>
    <label class="m-lbl" for="m-bname">Name</label>
    <input id="m-bname" class="m-input" type="text" placeholder="Board name…" autocomplete="off"
           onkeydown="if(event.key==='Enter')_confirmNewBoard()"/>
    <label class="m-lbl">Icon</label>
    <div class="emoji-grid">${emojis.map(e=>`<button type="button" class="emoji-btn" onclick="_pickEmoji('${esc(e)}',this)">${esc(e)}</button>`).join('')}</div>
    <label class="m-lbl">Color</label>
    <div class="color-row">${colors.map(c=>`<button type="button" class="color-dot" style="background:${escColor(c)}" onclick="_pickColor('${esc(c)}',this)"></button>`).join('')}</div>
    <div class="m-actions" style="margin-top:18px">
      <button type="button" class="btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn-primary" onclick="_confirmNewBoard()">Create Board</button>
    </div>`);
  setTimeout(()=>$('m-bname')?.focus(),280);
};

/* Task context menu */
window.taskMenu = id => {
  const sid=escId(id);
  modal(`<h3 class="m-title">Task Options</h3>
    <div class="m-menu">
      <button type="button" class="m-item" onclick="closeModal();openTask('${sid}')">${ico('open_in_new')}Open Task</button>
      <button type="button" class="m-item" onclick="moveTask('${sid}','todo')">${ico('arrow_back')}Move to To Do</button>
      <button type="button" class="m-item" onclick="moveTask('${sid}','inprogress')">${ico('arrow_forward')}Move to In Progress</button>
      <button type="button" class="m-item" onclick="moveTask('${sid}','done')">${ico('check_circle')}Mark as Done</button>
      <button type="button" class="m-item danger" onclick="quickDeleteTask('${sid}')">${ico('delete')}Delete Task</button>
    </div>`);
};

window.moveTask = async (id,col) => {
  try {
    const t=await DB.get('tasks',id); if(!t) return;
    t.column=col; t.updatedAt=Date.now();
    await DB.put('tasks',t); await touchBoard(t.boardId);
    closeModal();
    showToast(`→ ${COL_LABEL[col]||col}`);
    renderBoard();
  } catch(e) {
    console.error('moveTask failed:', e);
    closeModal();
    showToast('Fehler beim Verschieben');
  }
};

window.quickDeleteTask = async id => {
  try {
    const task = await DB.get('tasks', id);
    if (!task) { closeModal(); return; }
    const comments = await DB.idx('comments','taskId',id);
    await DB.del('tasks', id);
    await Promise.all(comments.map(c => DB.del('comments',c.id)));
    // Store for undo (reuse same mechanism as deleteTask)
    window._deletedTask = task;
    window._deletedComments = comments;
    clearTimeout(window._undoTimer);
    closeModal();
    renderBoard();
    const t = document.getElementById('toast');
    if (t) {
      t.innerHTML = 'Task gelöscht &nbsp;<button type="button" onclick="_undoDelete()" style="background:none;border:none;color:#7dd3fc;font-weight:700;cursor:pointer;font-size:inherit;padding:0;text-decoration:underline">Rückgängig</button>';
      t.classList.add('show');
      window._undoTimer = setTimeout(() => { t?.classList.remove('show'); window._deletedTask = null; window._deletedComments = null; }, 5000);
    }
  } catch(e) { closeModal(); showToast('Fehler beim Löschen'); }
};

/* Assignee Picker */
window.pickAssignee = ctx => {
  const cur=ctx==='td'?_S.task?.assigneeId:_S.assigneeId;
  modal(`<h3 class="m-title">Select Assignee</h3>
    <div class="av-list">
      ${TEAM.map(u=>`
        <button type="button" class="av-item${u.id===cur?' av-active':''}" onclick="pickAssigneeDone('${escId(u.id)}','${esc(ctx)}')">
          ${avEl(u,40)}
          <div class="av-info"><div class="av-name">${esc(u.name)}</div><div class="av-role">${esc(u.role)}</div></div>
          ${u.id===cur?`<span style="margin-left:auto;color:#0b55cf">${ico('check')}</span>`:''}
        </button>`).join('')}
    </div>`);
};

window.pickAssigneeDone = (id,ctx) => {
  const u=getUser(id);
  if(ctx==='td') {
    _S.task.assigneeId=id;
    const row=$('td-av-row');
    if(row) {
      const av=row.querySelector('.av');
      if(av){av.textContent=u.initials;av.style.background=escColor(u.bg);av.style.color=u.fg;}
      const nm=row.querySelector('.av-name'); if(nm) nm.textContent=u.name;
      const rl=row.querySelector('.av-role'); if(rl) rl.textContent=u.role;
      if(_S.prefs.autosave) saveTask(true);
    }
  } else { _S.assigneeId=id; updateCreateAv(); }
  closeModal(); showToast(`${u.name} selected`);
};

/* Date Picker */
/* ─── Calendar Date Picker ─────────────────────────────────────────────────
   Full month grid inside the modal. Dates stored as ISO (YYYY-MM-DD).
   _calCtx tracks whether we're editing a task-detail ('td') or create ('ct').
──────────────────────────────────────────────────────────────────────────── */
let _calCtx = 'td', _calYear = 0, _calMonth = 0;

function _calRender() {
  const today    = new Date();
  const todayISO = today.toISOString().slice(0,10);
  const curISO   = _calCtx === 'td' ? (_S.task?.dueDate || '') : (_S.dueDate || '');

  const y = _calYear, m = _calMonth;
  const firstDay    = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m+1, 0).getDate();
  const monthName   = new Date(y, m, 1).toLocaleDateString('de', {month:'long', year:'numeric'});

  const DAY_LABELS = ['So','Mo','Di','Mi','Do','Fr','Sa'];
  let cells = '';
  for (let i = 0; i < firstDay; i++) cells += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isToday    = iso === todayISO;
    const isSelected = iso === curISO;
    const isPast     = iso < todayISO;
    let cls = 'cal-day';
    if (isSelected)            cls += ' cal-sel';
    else if (isToday)          cls += ' cal-today';
    if (isPast && !isSelected) cls += ' cal-past';
    cells += `<button type="button" class="${cls}" onclick="_calPick('${iso}')" aria-label="${d}. ${monthName}">${d}</button>`;
  }

  const lbl  = $('cal-month-label');
  const prev = $('cal-prev');
  const body = $('cal-body');
  if (!lbl || !body) return;

  lbl.textContent  = monthName;
  if (prev) prev.disabled = (y < today.getFullYear() || (y === today.getFullYear() && m <= today.getMonth()));
  body.innerHTML   = DAY_LABELS.map(l => `<div class="cal-dh">${l}</div>`).join('') + cells;
}

window.pickDate = ctx => {
  _calCtx = ctx;
  const existing = ctx === 'td' ? (_S.task?.dueDate || '') : (_S.dueDate || '');
  if (existing && /^\d{4}-\d{2}-\d{2}$/.test(existing)) {
    const d = new Date(existing + 'T00:00:00');
    _calYear  = d.getFullYear();
    _calMonth = d.getMonth();
  } else {
    const t  = new Date();
    _calYear  = t.getFullYear();
    _calMonth = t.getMonth();
  }
  modal(`
    <h3 class="m-title">Fälligkeitsdatum</h3>
    <div class="cal-nav">
      <button type="button" id="cal-prev" class="icon-btn" onclick="_calNav(-1)" aria-label="Vorheriger Monat">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
      </button>
      <span id="cal-month-label" class="cal-month-lbl"></span>
      <button type="button" id="cal-next" class="icon-btn" onclick="_calNav(1)" aria-label="Nächster Monat">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
      </button>
    </div>
    <div id="cal-body" class="cal-grid"></div>
    <div class="cal-footer">
      <button type="button" class="btn-ghost" onclick="_calClear()">Kein Datum</button>
      <button type="button" class="btn-ghost" onclick="closeModal()">Abbrechen</button>
    </div>`);
  _calRender();
};

window._calNav = delta => {
  _calMonth += delta;
  if (_calMonth > 11) { _calMonth = 0; _calYear++; }
  if (_calMonth < 0)  { _calMonth = 11; _calYear--; }
  _calRender();
};

window._calPick = iso => {
  if (_calCtx === 'td') {
    _S.task.dueDate = iso;
    const el = $('td-date'); if (el) el.textContent = formatDate(iso);
    if (_S.prefs.autosave) saveTask(true);
  } else {
    _S.dueDate = iso;
    const el = $('ct-date'); if (el) el.textContent = formatDate(iso);
  }
  closeModal();
  showToast(`Fällig: ${formatDate(iso)}`);
};

window._calClear = () => {
  if (_calCtx === 'td') {
    _S.task.dueDate = '';
    const el = $('td-date'); if (el) el.textContent = '—';
    if (_S.prefs.autosave) saveTask(true);
  } else {
    _S.dueDate = '';
    const el = $('ct-date'); if (el) el.textContent = '—';
  }
  closeModal();
  showToast('Datum entfernt');
};
/* ═══════════════════════════════════════════════════════════════
   MODAL SYSTEM — Accessible, focus-trapped
═══════════════════════════════════════════════════════════════ */
let _focusOrigin=null;

const modal = html => {
  const body=$('modal-body'), overlay=$('modal-overlay');
  if(!body||!overlay) return;
  body.innerHTML=html;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden','false');
  _focusOrigin=document.activeElement;
  requestAnimationFrame(()=>{
    overlay.querySelector('input,button,select,textarea,[tabindex]:not([tabindex="-1"])')?.focus();
  });
};
window.openModal=modal;
window.closeModal=()=>{
  const overlay=$('modal-overlay'); if(!overlay) return;
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden','true');
  if(_focusOrigin?.focus) { _focusOrigin.focus(); _focusOrigin=null; }
};

/* Focus trap */
document.addEventListener('keydown', e=>{
  const overlay=$('modal-overlay');
  if(!overlay?.classList.contains('open')) return;
  if(e.key==='Escape'){closeModal();return;}
  if(e.key!=='Tab') return;
  const focusable=Array.from(overlay.querySelectorAll(
    'input,button:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'
  ));
  if(!focusable.length) return;
  const first=focusable[0], last=focusable[focusable.length-1];
  if(e.shiftKey){if(document.activeElement===first){e.preventDefault();last.focus();}}
  else{if(document.activeElement===last){e.preventDefault();first.focus();}}
});

/* ─── Keyboard Shortcuts ── */
document.addEventListener('keydown', e => {
  // Don't fire shortcuts when typing in an input/textarea
  if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) return;
  // Don't fire when modal is open
  if ($('modal-overlay')?.classList.contains('open')) return;

  switch(e.key) {
    case 'n': case 'N':
      if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); showView('create'); }
      break;
    case 'Escape':
      if (_S.view !== 'dashboard') { e.preventDefault(); goBack(); }
      break;
    case 'd': case 'D':
      if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); showView('dashboard'); }
      break;
    case 'b': case 'B':
      if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); showView('board'); }
      break;
    case 's': case 'S':
      if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); showView('settings'); }
      break;
    case 'p': case 'P':
      if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); showView('profile'); }
      break;
  }
});

/* ═══════════════════════════════════════════════════════════════
   PROFILE PAGE
═══════════════════════════════════════════════════════════════ */
const PROFILE_DEFAULTS = {
  firstname: 'John', lastname: 'Doe', role: 'Manager', dept: 'Product',
  email: 'john.doe@company.com', phone: '', location: 'Berlin, Germany',
  avatarBg: '#3870ea', avatarFg: '#ffffff',
};
let _profile = { ...PROFILE_DEFAULTS };

async function loadProfile() {
  try {
    const stored = await DB.get('boards', '__profile__');
    if (stored?.data) _profile = { ...PROFILE_DEFAULTS, ...stored.data };
  } catch(e) { /* use defaults */ }
}

async function persistProfile() {
  try { await DB.put('boards', { id:'__profile__', data:{ ..._profile } }); }
  catch(e) { console.warn('Profile save failed', e); }
}

function applyProfileToUI() {
  const initials = (_profile.firstname[0]||'J') + (_profile.lastname[0]||'D');
  const name     = _profile.firstname + ' ' + _profile.lastname;
  const bg       = escColor(_profile.avatarBg);
  const fg       = _profile.avatarFg;
  // Header avatar
  const hav = $('header-av');
  if (hav) { hav.textContent = initials; hav.style.background = bg; hav.style.color = fg; }
  // Sidebar profile pill
  const sav = $('sb-profile-av');
  if (sav) { sav.textContent = initials; sav.style.background = bg; sav.style.color = fg; }
  const snm = $('sb-profile-name');
  if (snm) snm.textContent = name;
  // Settings page card
  const stav = $('settings-av');
  if (stav) { stav.textContent = initials; stav.style.background = bg; stav.style.color = fg; }
  const stnm = $('settings-profile-name');
  if (stnm) stnm.textContent = name;
  const stem = $('settings-profile-email');
  if (stem) stem.textContent = _profile.email;
  // Also update sidebar role
  const srole = document.querySelector('.pp-role');
  if (srole) srole.textContent = `Pro · ${_profile.role || 'Member'}`;
}

async function renderProfile() {
  try {
  // FIX 7: always exit edit mode when entering profile view
  if (_editingProfile) {
    _editingProfile = false;
    document.querySelectorAll('.profile-field-input').forEach(i => {
      i.readOnly = true; i.style.borderColor = 'transparent';
    });
    $('profile-save-area')?.classList.add('hidden');
    const lbl = $('profile-edit-label'); if (lbl) lbl.textContent = 'Edit Profile';
    const btn = $('profile-edit-toggle'); if (btn) btn.style.color = '';
  }
  await loadProfile();
  const initials    = (_profile.firstname[0]||'J') + (_profile.lastname[0]||'D');
  const displayName = `${_profile.firstname} ${_profile.lastname}`;

  applyProfileToUI();

  // Page hero gradient
  const heroBg = document.querySelector('#profile-hero .profile-hero-bg');
  if (heroBg) heroBg.style.background = `linear-gradient(135deg,${escColor(_profile.avatarBg)},${escColor(_profile.avatarBg)}bb 60%,${escColor(_profile.avatarBg)}88)`;

  // Big avatar
  const av = $('profile-av');
  if (av) av.style.background = escColor(_profile.avatarBg);
  const avText = $('profile-av-text');
  if (avText) { avText.textContent = initials; avText.style.color = _profile.avatarFg; }

  // Display text
  const dn = $('profile-display-name'); if(dn) dn.textContent = displayName;
  const dh = $('profile-display-handle');
  if(dh) dh.textContent = `@${_profile.firstname.toLowerCase()}.${_profile.lastname.toLowerCase()} · ${_profile.email}`;
  const dr = $('profile-display-role'); if(dr) dr.textContent = _profile.role;

  // Form fields
  [['pf-firstname',_profile.firstname],['pf-lastname',_profile.lastname],
   ['pf-role',_profile.role],['pf-dept',_profile.dept],
   ['pf-email',_profile.email],['pf-phone',_profile.phone||''],
   ['pf-location',_profile.location]].forEach(([id,v]) => {
    const el=$(id); if(el) el.value=v;
  });

  // Team list
  const teamList = $('profile-team-list');
  if (teamList) {
    teamList.innerHTML = TEAM.filter(u => u.id !== _S.currentUserId).map(u => `
      <div class="team-row">
        <span class="av" style="width:38px;height:38px;font-size:13px;background:${escColor(u.bg)};color:${escColor(u.fg)};border:none;flex-shrink:0">${esc(u.initials)}</span>
        <div class="team-info">
          <div class="team-name">${esc(u.name)}</div>
          <div class="team-role">${esc(u.role)}</div>
        </div>
        <span class="team-status">Active</span>
      </div>`).join('');
  }

  } catch(e) { console.error("renderProfile:", e); showToast("Profil konnte nicht geladen werden"); }

let _editingProfile = false;

window.toggleProfileEdit = () => {
}
  _editingProfile = !_editingProfile;
  const inputs   = document.querySelectorAll('.profile-field-input');
  const saveArea = $('profile-save-area');
  const label    = $('profile-edit-label');
  const editBtn  = $('profile-edit-toggle');

  inputs.forEach(inp => {
    if (inp.id === 'pf-email') return; // keep email readonly always
    inp.readOnly = !_editingProfile;
    inp.style.borderColor = _editingProfile ? '' : 'transparent';
  });
  saveArea?.classList.toggle('hidden', !_editingProfile);
  if (label)   label.textContent    = _editingProfile ? 'Editing…' : 'Edit Profile';
  if (editBtn) editBtn.style.color  = _editingProfile ? 'var(--pri)' : '';
  if (_editingProfile) $('pf-firstname')?.focus();
};

window.saveProfile = async () => {
  _profile.firstname = $('pf-firstname')?.value?.trim() || _profile.firstname;
  _profile.lastname  = $('pf-lastname')?.value?.trim()  || _profile.lastname;
  _profile.role      = $('pf-role')?.value?.trim()      || _profile.role;
  _profile.dept      = $('pf-dept')?.value?.trim()      || _profile.dept;
  _profile.phone     = $('pf-phone')?.value?.trim()     || '';
  _profile.location  = $('pf-location')?.value?.trim()  || _profile.location;
  await persistProfile();
  _editingProfile = false;
  await renderProfile();
  // Reset edit UI
  document.querySelectorAll('.profile-field-input').forEach(i => { i.readOnly=true; i.style.borderColor='transparent'; });
  $('profile-save-area')?.classList.add('hidden');
  const lbl=$('profile-edit-label'); if(lbl) lbl.textContent='Edit Profile';
  const btn=$('profile-edit-toggle'); if(btn) btn.style.color='';
  showToast('✓ Profile saved');
};

window.cancelProfileEdit = () => {
  _editingProfile = false;
  document.querySelectorAll('.profile-field-input').forEach(i => { i.readOnly=true; i.style.borderColor='transparent'; });
  $('profile-save-area')?.classList.add('hidden');
  const lbl=$('profile-edit-label'); if(lbl) lbl.textContent='Edit Profile';
  const btn=$('profile-edit-toggle'); if(btn) btn.style.color='';
  renderProfile(); // restore original values
};

const AVATAR_COLORS = [
  {bg:'#3870ea',fg:'#ffffff'},{bg:'#0b55cf',fg:'#ffffff'},{bg:'#006c47',fg:'#ffffff'},
  {bg:'#ba1a1a',fg:'#ffffff'},{bg:'#525f73',fg:'#ffffff'},{bg:'#7b5ea7',fg:'#ffffff'},
  {bg:'#b45309',fg:'#ffffff'},{bg:'#191c1e',fg:'#ffffff'},{bg:'#dae2ff',fg:'#0040a2'},
  {bg:'#8df7c1',fg:'#005235'},{bg:'#ffdad6',fg:'#93000a'},{bg:'#d6e3fb',fg:'#3b485a'},
];

window.openAvatarPicker = () => {
  modal(`
    <h3 class="m-title">Choose Avatar Color</h3>
    <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:8px 0 18px">
      ${AVATAR_COLORS.map(c => `
        <button type="button"
          onclick="pickAvatarColor('${esc(c.bg)}','${esc(c.fg)}')"
          style="width:40px;height:40px;border-radius:50%;background:${escColor(c.bg)};border:${c.bg===_profile.avatarBg?'3px solid var(--pri)':'3px solid transparent'};cursor:pointer;transition:transform .15s;display:flex;align-items:center;justify-content:center"
          onmouseover="this.style.transform='scale(1.15)'" onmouseout="this.style.transform=''"
          aria-label="Color ${esc(c.bg)}">
          ${c.bg===_profile.avatarBg ? `<span class="ico" style="color:${c.fg};font-size:18px"><svg><use href="#i-check"/></svg></span>` : ''}
        </button>`).join('')}
    </div>
    <button type="button" class="btn-ghost" style="width:100%" onclick="closeModal()">Close</button>`);
};

window.pickAvatarColor = async (bg, fg) => {
  _profile.avatarBg = bg;
  _profile.avatarFg = fg;
  await persistProfile();
  closeModal();
  await renderProfile();
  showToast('Avatar updated');
};

window.confirmLogout = () => modal(`
  <h3 class="m-title">Abmelden?</h3>
  <p class="m-text">Alle lokalen Daten werden gelöscht und die App neu geladen. Exportiere vorher deine Daten, wenn du sie behalten möchtest.</p>
  <div class="m-actions">
    <button type="button" class="btn-ghost" onclick="closeModal()">Abbrechen</button>
    <button type="button" class="btn-danger" onclick="_doLogout()">Abmelden & Zurücksetzen</button>
  </div>`);

window._doLogout = async () => {
  closeModal();
  showToast('Wird zurückgesetzt…');
  try {
    await Promise.all(['boards','tasks','comments'].map(_idbClear));
  } catch(e) {}
  // Unregister service worker so old cache doesn't serve stale data
  if ('serviceWorker' in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map(r => r.unregister()));
  }
  setTimeout(() => location.reload(), 600);
};

/* Keep backward compat */
window.openProfile = () => showView('profile');

/* ═══════════════════════════════════════════════════════════════
   BOOT
═══════════════════════════════════════════════════════════════ */
async function loadPrefs() {
  try {
    const stored = await DB.get('boards', '__prefs__');
    if (stored?.data) Object.assign(_S.prefs, stored.data);
  } catch(e) { /* use defaults */ }
  // Apply persisted compact mode
  if (_S.prefs.compact) {
    document.getElementById('shell')?.classList.add('compact-mode');
  }
  // Apply persisted dark mode
  if (_S.prefs.darkMode) {
    document.documentElement.setAttribute('data-theme', 'dark');
    const sw = document.getElementById('dark-mode-sw');
    if (sw) { sw.classList.add('on'); sw.setAttribute('aria-checked', 'true'); }
  }
}

/* ── Mobile nav badge — show active task count ── */
async function updateMobBadge() {
  try {
    const tasks = await DB.idx('tasks', 'boardId', _S.boardId);
    const active = tasks.filter(t => t.column !== 'done').length;
    const badge  = $('mob-board-badge');
    if (badge) {
      badge.textContent  = active > 0 ? active : '';
      badge.style.display = active > 0 ? 'flex' : 'none';
    }
  } catch(e) {}
}

async function boot() {
  try {
    if (localStorage.getItem('kb-sidebar-collapsed') === '1') {
      document.getElementById('shell')?.classList.add('sidebar-collapsed');
      const btn = document.getElementById('mob-menu-btn');
      if (btn) btn.setAttribute('aria-label', 'Sidebar einblenden');
    }
  } catch(e) {}
  showLoading(true);
  try {
    await openDB();
    await seedIfEmpty();
    await Promise.all([loadProfile(), loadPrefs()]);
    applyProfileToUI();
  } catch(e) {
    console.error('DB init failed:', e);
    showToast('Storage unavailable — data may not persist');
  }
  showLoading(false);
  // Set initial boardId to first real board
  try {
    const boards = await DB.all('boards');
    const first = boards.find(b => !b.id.startsWith('__') && !b.archived);
    if (first) _S.boardId = first.id;
  } catch(e) {}
  showView('dashboard');
}

// Register Service Worker for offline support + update detection
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      console.info('SW registered:', reg.scope);
      // Detect new SW waiting to activate
      reg.addEventListener('updatefound', () => {
        const newSW = reg.installing;
        if (!newSW) return;
        newSW.addEventListener('statechange', () => {
          if (newSW.state === 'installed' && navigator.serviceWorker.controller) {
            // New version available — show update prompt
            const toast = document.getElementById('toast');
            if (toast) {
              toast.innerHTML = 'Neue Version verfügbar! &nbsp;<button type="button" onclick="location.reload()" style="background:none;border:none;color:#7dd3fc;font-weight:700;cursor:pointer;font-size:inherit;padding:0;text-decoration:underline">Aktualisieren</button>';
              toast.classList.add('show');
              // Don't auto-hide update toast
            }
          }
        });
      });
    }).catch(e => {
      console.warn('SW registration failed:', e);
    });
  });
}

boot();

/* ═══════════════════════════════════════════════════════════════
   DRAG & DROP IMPORT — JSON-Datei direkt ins Fenster ziehen
═══════════════════════════════════════════════════════════════ */
(function setupDragDrop() {
  let _dragCounter = 0;
  const overlay = () => document.getElementById('dd-overlay');

  // Inject drop overlay element once DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('dd-overlay')) return;
    const el = document.createElement('div');
    el.id = 'dd-overlay';
    el.innerHTML = `
      <div id="dd-inner">
        <span class="ico" style="font-size:48px;display:block;margin-bottom:12px"><svg><use href="#i-upload"/></svg></span>
        <div style="font-weight:800;font-size:1.1rem;margin-bottom:4px">JSON-Backup importieren</div>
        <div style="font-size:.85rem;opacity:.7">Datei hier loslassen</div>
      </div>`;
    document.body.appendChild(el);
  });

  document.addEventListener('dragenter', e => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    _dragCounter++;
    if (_dragCounter === 1) overlay()?.classList.add('dd-active');
  });

  document.addEventListener('dragleave', e => {
    _dragCounter--;
    if (_dragCounter <= 0) { _dragCounter = 0; overlay()?.classList.remove('dd-active'); }
  });

  document.addEventListener('dragover', e => {
    if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
  });

  document.addEventListener('drop', e => {
    e.preventDefault();
    _dragCounter = 0;
    overlay()?.classList.remove('dd-active');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json') && file.type !== 'application/json') {
      showToast('Bitte eine .json Backup-Datei ablegen');
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const raw = JSON.parse(ev.target.result);
        _showImportPreview(raw);
      } catch {
        showToast('Ungültige JSON-Datei');
      }
    };
    reader.readAsText(file);
  });
})();
