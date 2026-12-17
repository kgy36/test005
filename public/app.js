const $ = (s) => document.querySelector(s);
const COLORS = ['#4f7cff', '#2fb67c', '#f2994a', '#e04848', '#9b51e0', '#6b7280'];
const MAX_PER_CELL = 3;

let authMode = 'login';
let current = new Date(); current.setDate(1);
let events = [];
let editingId = null;
let selectedColor = COLORS[0];

// ---------- Supabase ----------
const cfg = window.APP_CONFIG || {};
const configured = /^https:\/\/.+\.supabase\.co$/.test(cfg.SUPABASE_URL || '') && !/YOUR-/.test(cfg.SUPABASE_ANON_KEY || '');
const sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

const AUTH_MESSAGES = {
  'Invalid login credentials': '이메일 또는 비밀번호가 올바르지 않습니다.',
  'User already registered': '이미 가입된 이메일입니다.',
  'Email not confirmed': '이메일 인증을 먼저 완료해 주세요. 받은편지함을 확인하세요.',
};
function check({ data, error }) {
  if (error) {
    const err = new Error(AUTH_MESSAGES[error.message] || error.message || '요청에 실패했습니다.');
    err.status = error.status;
    throw err;
  }
  return data;
}
const toHHMM = (t) => (t ? t.slice(0, 5) : '');
const normalize = (e) => ({ ...e, start_time: toHHMM(e.start_time), end_time: toHHMM(e.end_time) });

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ---------- 화면 전환 ----------
function showAuth() {
  $('#cal-view').classList.add('hidden');
  $('#auth-view').classList.remove('hidden');
  $('#auth-form').reset();
  $('#auth-error').textContent = '';
  $('#auth-info').textContent = '';
  if (!configured) {
    $('#auth-error').textContent = 'public/config.js 에 Supabase URL과 anon 키를 먼저 입력하세요.';
  }
}
async function showCalendar(username) {
  $('#auth-view').classList.add('hidden');
  $('#cal-view').classList.remove('hidden');
  $('#username').textContent = `${username} 님`;
  await loadAndRender();
}

// ---------- 로그인 / 회원가입 ----------
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    authMode = btn.dataset.mode;
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    $('#auth-submit').textContent = authMode === 'login' ? '로그인' : '회원가입';
    $('#auth-form').password.autocomplete = authMode === 'login' ? 'current-password' : 'new-password';
    $('#auth-error').textContent = '';
  });
});

$('#auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!sb) return;
  const f = e.target;
  const creds = { email: f.email.value.trim(), password: f.password.value };
  $('#auth-error').textContent = '';
  $('#auth-info').textContent = '';
  try {
    if (authMode === 'login') {
      const { user } = check(await sb.auth.signInWithPassword(creds));
      await showCalendar(user.email);
    } else {
      const { user, session } = check(await sb.auth.signUp({
        ...creds,
        options: { emailRedirectTo: location.origin },
      }));
      if (session) await showCalendar(user.email);
      else $('#auth-info').textContent = '인증 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인하세요.';
    }
  } catch (err) {
    $('#auth-error').textContent = err.message;
  }
});

$('#logout').addEventListener('click', async () => {
  await sb.auth.signOut().catch(() => {});
  events = [];
  showAuth();
});

// ---------- 달력 ----------
function gridRange() {
  const start = new Date(current);
  start.setDate(1 - start.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 41); // 6주
  return { start, end };
}

async function loadAndRender() {
  const { start, end } = gridRange();
  try {
    const rows = check(await sb.from('events')
      .select('id, title, date, start_time, end_time, memo, color')
      .gte('date', fmt(start)).lte('date', fmt(end))
      .order('date').order('start_time', { nullsFirst: true }).order('id'));
    events = rows.map(normalize);
  } catch (err) {
    if (err.status === 401) return showAuth();
    alert(err.message);
  }
  render();
}

function render() {
  $('#month-label').textContent = `${current.getFullYear()}년 ${current.getMonth() + 1}월`;
  const grid = $('#grid');
  grid.innerHTML = '';
  const { start } = gridRange();
  const todayStr = fmt(new Date());

  const byDate = {};
  for (const ev of events) (byDate[ev.date] ||= []).push(ev);

  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const ds = fmt(d);
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (d.getMonth() !== current.getMonth()) cell.classList.add('other');
    if (ds === todayStr) cell.classList.add('today');

    const day = document.createElement('div');
    day.className = 'day';
    if (d.getDay() === 0) day.classList.add('sun');
    if (d.getDay() === 6) day.classList.add('sat');
    day.textContent = d.getDate();
    cell.appendChild(day);

    const list = byDate[ds] || [];
    list.slice(0, MAX_PER_CELL).forEach((ev) => {
      const el = document.createElement('div');
      el.className = 'event';
      el.style.background = ev.color;
      el.textContent = (ev.start_time ? ev.start_time + ' ' : '') + ev.title;
      el.title = [ev.title, ev.start_time && `${ev.start_time}${ev.end_time ? ' ~ ' + ev.end_time : ''}`, ev.memo]
        .filter(Boolean).join('\n');
      el.addEventListener('click', (e) => { e.stopPropagation(); openDialog(ev); });
      cell.appendChild(el);
    });
    if (list.length > MAX_PER_CELL) {
      const more = document.createElement('div');
      more.className = 'more';
      more.textContent = `+${list.length - MAX_PER_CELL}개 더`;
      more.title = list.slice(MAX_PER_CELL).map((e) => e.title).join('\n');
      cell.appendChild(more);
    }

    cell.addEventListener('click', () => openDialog(null, ds));
    grid.appendChild(cell);
  }
}

$('#prev').addEventListener('click', () => { current.setMonth(current.getMonth() - 1); loadAndRender(); });
$('#next').addEventListener('click', () => { current.setMonth(current.getMonth() + 1); loadAndRender(); });
$('#today').addEventListener('click', () => { current = new Date(); current.setDate(1); loadAndRender(); });
$('#add-btn').addEventListener('click', () => openDialog(null, fmt(new Date())));

// ---------- 일정 모달 ----------
const modal = $('#event-dialog');
const form = $('#event-form');
const dialog = {
  showModal: () => modal.classList.remove('hidden'),
  close: () => modal.classList.add('hidden'),
};
// 바깥 영역 클릭 또는 Esc 로 닫기
modal.addEventListener('mousedown', (e) => { if (e.target === modal) dialog.close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') dialog.close(); });

function renderColors() {
  const box = $('#colors');
  box.innerHTML = '';
  COLORS.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch' + (c === selectedColor ? ' selected' : '');
    b.style.background = c;
    b.setAttribute('aria-label', `색상 ${c}`);
    b.addEventListener('click', () => { selectedColor = c; renderColors(); });
    box.appendChild(b);
  });
}

function openDialog(ev, date) {
  form.reset();
  $('#event-error').textContent = '';
  editingId = ev ? ev.id : null;
  $('#dialog-title').textContent = ev ? '일정 수정' : '일정 추가';
  $('#delete-btn').classList.toggle('hidden', !ev);
  form.title.value = ev?.title || '';
  form.date.value = ev?.date || date;
  form.start_time.value = ev?.start_time || '';
  form.end_time.value = ev?.end_time || '';
  form.memo.value = ev?.memo || '';
  selectedColor = ev?.color || COLORS[0];
  renderColors();
  dialog.showModal();
  form.title.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    title: form.title.value.trim(),
    date: form.date.value,
    start_time: form.start_time.value || null,
    end_time: form.end_time.value || null,
    memo: form.memo.value,
    color: selectedColor,
  };
  if (!body.title) { $('#event-error').textContent = '제목을 입력하세요.'; return; }
  if (body.start_time && body.end_time && body.end_time < body.start_time) {
    $('#event-error').textContent = '종료 시간이 시작 시간보다 빠릅니다.'; return;
  }
  try {
    if (editingId) check(await sb.from('events').update(body).eq('id', editingId));
    else check(await sb.from('events').insert(body));
    dialog.close();
    await loadAndRender();
  } catch (err) {
    if (err.status === 401) { dialog.close(); return showAuth(); }
    $('#event-error').textContent = err.message;
  }
});

$('#delete-btn').addEventListener('click', async () => {
  if (!editingId || !confirm('이 일정을 삭제할까요?')) return;
  try {
    check(await sb.from('events').delete().eq('id', editingId));
    dialog.close();
    await loadAndRender();
  } catch (err) {
    $('#event-error').textContent = err.message;
  }
});
$('#cancel-btn').addEventListener('click', () => dialog.close());

// ---------- 시작 ----------
(async () => {
  if (!sb) return showAuth();
  const { data: { session } } = await sb.auth.getSession();
  if (session) showCalendar(session.user.email);
  else showAuth();
  // 세션 만료·다른 탭 로그아웃 시 로그인 화면으로
  sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') { events = []; showAuth(); }
  });
})();
