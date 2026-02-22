const studentsTableBody = document.getElementById('studentsTableBody');
const searchInput = document.getElementById('searchInput');
const classFilter = document.getElementById('classFilter');
const statusFilter = document.getElementById('statusFilter');
const refreshBtn = document.getElementById('refreshStudents');
const exportBtn = document.getElementById('exportStudents');

const editModal = document.getElementById('editModal');
const editForm = document.getElementById('editStudentForm');
const closeEditModalBtn = document.getElementById('closeEditModal');

const editFields = {
  firstName: document.getElementById('editFirstName'),
  middleName: document.getElementById('editMiddleName'),
  lastName: document.getElementById('editLastName'),
  class: document.getElementById('editClass'),
  telNo: document.getElementById('editTelNo'),
  status: document.getElementById('editStatus'),
  contactAddress: document.getElementById('editAddress'),
  emailAddress: document.getElementById('editEmail')
};

let students = [];
let editingStudentId = null;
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

function adminPagePath(page) {
  return window.location.pathname.endsWith('.php') ? `${page}.php` : `${page}.html`;
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getLocalStudents() {
  return readStorage(STORAGE_KEYS.students, []);
}

function setLocalStudents(list) {
  writeStorage(STORAGE_KEYS.students, list);
}

function ensureNotice() {
  let notice = document.getElementById('storageNotice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'storageNotice';
    notice.className = 'notice warning';
    const panel = document.querySelector('.panel');
    if (panel && panel.parentNode) {
      panel.parentNode.insertBefore(notice, panel);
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

function fullName(student) {
  return `${student.firstName || ''} ${student.middleName || ''} ${student.lastName || ''}`.replace(/\s+/g, ' ').trim();
}

function matchesSearch(student, query) {
  if (!query) return true;
  const value = query.toLowerCase();
  const haystack = [
    student.admissionNo,
    student.studentId,
    fullName(student),
    student.telNo,
    student.emailAddress
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(value);
}

function buildClassFilter(data) {
  const classes = Array.from(new Set(data.map((item) => item.class).filter(Boolean))).sort();
  const current = classFilter.value;
  classFilter.innerHTML = '<option value="">All Classes</option>';
  classes.forEach((cls) => {
    const option = document.createElement('option');
    option.value = cls;
    option.textContent = cls;
    classFilter.appendChild(option);
  });
  classFilter.value = current || '';
}

function renderTable() {
  const query = searchInput.value.trim();
  const cls = classFilter.value;
  const status = statusFilter.value;

  const filtered = students.filter((student) => {
    if (cls && student.class !== cls) return false;
    if (status && student.status !== status) return false;
    return matchesSearch(student, query);
  });

  if (!filtered.length) {
    studentsTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 2rem; color: var(--gray);">
          <i class="fas fa-user-graduate" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
          No students found.
        </td>
      </tr>
    `;
    return;
  }

  studentsTableBody.innerHTML = filtered
    .map(
      (student) => `
        <tr>
          <td><strong>${student.admissionNo || student.studentId}</strong></td>
          <td>${fullName(student)}</td>
          <td>${student.class || ''}</td>
          <td>${student.telNo || ''}</td>
          <td><span class="status-badge status-${(student.status || 'active').toLowerCase()}">${student.status || 'Active'}</span></td>
          <td>
            <div class="action-btns">
              <button class="btn btn-secondary" data-action="view" data-id="${student.studentId}">
                <i class="fas fa-eye"></i>
              </button>
              <button class="btn btn-secondary" data-action="edit" data-id="${student.studentId}">
                <i class="fas fa-pen"></i>
              </button>
              <button class="btn btn-danger" data-action="delete" data-id="${student.studentId}">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `
    )
    .join('');
}

async function loadStudents() {
  studentsTableBody.innerHTML = `
    <tr>
      <td colspan="6" style="text-align: center; padding: 2rem; color: var(--gray);">
        <i class="fas fa-spinner fa-spin" style="font-size: 1.5rem; margin-bottom: 0.5rem; display: block;"></i>
        Loading students...
      </td>
    </tr>
  `;

  try {
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl('/students'));
      if (!res.ok) throw new Error('Failed to load students');
      students = await res.json();
      showNotice('');
    } else {
      students = getLocalStudents();
      showNotice('Offline mode: showing local browser data.');
    }
    buildClassFilter(students);
    renderTable();
  } catch (error) {
    students = getLocalStudents();
    if (students.length) {
      buildClassFilter(students);
      renderTable();
      showNotice('Server not reachable. Showing local browser data.');
      return;
    }
    studentsTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 2rem; color: var(--danger);">
          Unable to load students data.
        </td>
      </tr>
    `;
  }
}

function openEditModal(student) {
  editingStudentId = student.studentId;
  editFields.firstName.value = student.firstName || '';
  editFields.middleName.value = student.middleName || '';
  editFields.lastName.value = student.lastName || '';
  editFields.class.value = student.class || '';
  editFields.telNo.value = student.telNo || '';
  editFields.status.value = student.status || 'Active';
  editFields.contactAddress.value = student.contactAddress || '';
  editFields.emailAddress.value = student.emailAddress || '';
  editModal.classList.add('show');
}

function closeEditModal() {
  editModal.classList.remove('show');
  editingStudentId = null;
}

async function saveEdit(event) {
  event.preventDefault();
  if (!editingStudentId) return;

  const payload = {
    firstName: editFields.firstName.value.trim(),
    middleName: editFields.middleName.value.trim(),
    lastName: editFields.lastName.value.trim(),
    class: editFields.class.value.trim(),
    telNo: editFields.telNo.value.trim(),
    status: editFields.status.value,
    contactAddress: editFields.contactAddress.value.trim(),
    emailAddress: editFields.emailAddress.value.trim()
  };

  try {
    if (storageMode === 'local') {
      const updated = { ...students.find((s) => s.studentId === editingStudentId), ...payload };
      students = students.map((student) => (student.studentId === updated.studentId ? updated : student));
      setLocalStudents(students);
      renderTable();
      closeEditModal();
      return;
    }

    const res = await fetch(apiUrl(`/students/${editingStudentId}`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Failed to update student');

    const updated = await res.json();
    students = students.map((student) => (student.studentId === updated.studentId ? updated : student));
    renderTable();
    closeEditModal();
  } catch (error) {
    const existing = students.find((s) => s.studentId === editingStudentId);
    if (existing) {
      const updated = { ...existing, ...payload };
      students = students.map((student) => (student.studentId === updated.studentId ? updated : student));
      setLocalStudents(students);
      renderTable();
      closeEditModal();
      showNotice('Server not reachable. Saved changes locally.');
      return;
    }
    alert('Unable to update student. Please try again.');
  }
}

async function deleteStudent(studentId) {
  if (!confirm('Are you sure you want to delete this student?')) return;
  try {
    if (storageMode === 'local') {
      students = students.filter((student) => student.studentId !== studentId);
      setLocalStudents(students);
      renderTable();
      return;
    }
    const res = await fetch(apiUrl(`/students/${studentId}`), { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete student');
    students = students.filter((student) => student.studentId !== studentId);
    renderTable();
  } catch (error) {
    students = students.filter((student) => student.studentId !== studentId);
    setLocalStudents(students);
    renderTable();
    showNotice('Server not reachable. Deleted locally.');
  }
}

function exportCsv() {
  if (!students.length) {
    alert('No student data to export.');
    return;
  }

  const headers = [
    'studentId',
    'firstName',
    'middleName',
    'lastName',
    'class',
    'telNo',
    'emailAddress',
    'status',
    'registrationDate'
  ];

  const rows = students.map((student) =>
    headers.map((key) => `"${String(student[key] ?? '').replace(/"/g, '""')}"`).join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'students.csv';
  link.click();
  URL.revokeObjectURL(url);
}

studentsTableBody.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const action = button.getAttribute('data-action');
  const id = button.getAttribute('data-id');
  const student = students.find((item) => item.studentId === id);

  if (action === 'edit' && student) {
    openEditModal(student);
  }

  if (action === 'view' && id) {
    window.location.href = `${adminPagePath('student')}?studentId=${encodeURIComponent(id)}`;
  }

  if (action === 'delete' && id) {
    deleteStudent(id);
  }
});

searchInput.addEventListener('input', renderTable);
classFilter.addEventListener('change', renderTable);
statusFilter.addEventListener('change', renderTable);
refreshBtn.addEventListener('click', loadStudents);
exportBtn.addEventListener('click', exportCsv);
closeEditModalBtn.addEventListener('click', closeEditModal);
editForm.addEventListener('submit', saveEdit);

loadStudents();
