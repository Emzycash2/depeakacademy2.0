const totalStudentsEl = document.getElementById('totalStudents');
const activeStudentsEl = document.getElementById('activeStudents');
const newThisMonthEl = document.getElementById('newThisMonth');
const classCountEl = document.getElementById('classCount');
const classBreakdownEl = document.getElementById('classBreakdown');
const genderBreakdownEl = document.getElementById('genderBreakdown');
const refreshBtn = document.getElementById('refreshDashboard');
const storageMode = location.protocol === 'file:' ? 'local' : 'remote';
const STORAGE_KEYS = {
  students: 'depeak_students'
};

function getApiBase() {
  if (window.location.port === '5501') {
    return 'http://127.0.0.1:3000/api';
  }
  const marker = '/admin/';
  const idx = window.location.pathname.indexOf(marker);
  const prefix = idx >= 0 ? window.location.pathname.slice(0, idx) : '';
  return `${prefix}/api`;
}

function apiUrl(path) {
  return `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`;
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function getLocalStudents() {
  return readStorage(STORAGE_KEYS.students, []);
}

function ensureNotice() {
  let notice = document.getElementById('storageNotice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'storageNotice';
    notice.className = 'notice warning';
    const statsGrid = document.querySelector('.stats-grid');
    if (statsGrid && statsGrid.parentNode) {
      statsGrid.parentNode.insertBefore(notice, statsGrid);
    }
  }
  return notice;
}

function showNotice(message) {
  const notice = ensureNotice();
  if (!notice) return;
  if (message) {
    notice.textContent = message;
    notice.style.display = 'block';
  } else {
    notice.style.display = 'none';
  }
}

function renderList(container, items, emptyMessage) {
  if (!items.length) {
    container.innerHTML = `<p style="color: var(--gray);">${emptyMessage}</p>`;
    return;
  }

  const html = items
    .map(
      (item) => `
        <div style="display: flex; justify-content: space-between; padding: 0.6rem 0; border-bottom: 1px solid var(--gray-light);">
          <span>${item.label}</span>
          <strong>${item.value}</strong>
        </div>
      `
    )
    .join('');

  container.innerHTML = html;
}

async function loadDashboard() {
  try {
    let data = null;

    if (storageMode === 'remote') {
      const res = await fetch(apiUrl('/dashboard'));
      if (!res.ok) {
        throw new Error('Failed to load dashboard');
      }
      data = await res.json();
      showNotice('');
    } else {
      data = buildDashboardFromStudents(getLocalStudents());
      showNotice('Offline mode: showing local browser data.');
    }

    totalStudentsEl.textContent = data.total || 0;
    activeStudentsEl.textContent = data.active || 0;
    newThisMonthEl.textContent = data.newThisMonth || 0;
    classCountEl.textContent = Object.keys(data.byClass || {}).length;

    const classItems = Object.entries(data.byClass || {}).map(([label, value]) => ({ label, value }));
    const genderItems = Object.entries(data.byGender || {}).map(([label, value]) => ({ label, value }));

    renderList(classBreakdownEl, classItems, 'No class data yet.');
    renderList(genderBreakdownEl, genderItems, 'No gender data yet.');
  } catch (error) {
    const fallback = buildDashboardFromStudents(getLocalStudents());
    if (fallback.total > 0) {
      totalStudentsEl.textContent = fallback.total || 0;
      activeStudentsEl.textContent = fallback.active || 0;
      newThisMonthEl.textContent = fallback.newThisMonth || 0;
      classCountEl.textContent = Object.keys(fallback.byClass || {}).length;

      const classItems = Object.entries(fallback.byClass || {}).map(([label, value]) => ({ label, value }));
      const genderItems = Object.entries(fallback.byGender || {}).map(([label, value]) => ({ label, value }));

      renderList(classBreakdownEl, classItems, 'No class data yet.');
      renderList(genderBreakdownEl, genderItems, 'No gender data yet.');
      showNotice('Server not reachable. Showing local browser data.');
      return;
    }

    classBreakdownEl.innerHTML = '<p style="color: var(--danger);">Unable to load dashboard data.</p>';
    genderBreakdownEl.innerHTML = '';
  }
}

refreshBtn.addEventListener('click', loadDashboard);

loadDashboard();

function buildDashboardFromStudents(students) {
  const total = students.length;
  const active = students.filter((s) => (s.status || 'Active') === 'Active').length;
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const newThisMonth = students.filter((s) => (s.registrationDate || '') >= monthStart).length;

  const byClass = {};
  const byGender = { Male: 0, Female: 0, Other: 0, Unknown: 0 };

  students.forEach((student) => {
    const cls = student.class || 'Unassigned';
    byClass[cls] = (byClass[cls] || 0) + 1;
    const genderKey = student.sex || 'Unknown';
    if (byGender[genderKey] === undefined) {
      byGender[genderKey] = 1;
    } else {
      byGender[genderKey] += 1;
    }
  });

  return { total, active, newThisMonth, byClass, byGender };
}
