const studentIdParam = new URLSearchParams(window.location.search).get('studentId');
const storageMode = location.protocol === 'file:' ? 'local' : 'remote';

const STORAGE_KEYS = {
  students: 'depeak_students',
  results: 'depeak_results'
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

const studentSubTitle = document.getElementById('studentSubTitle');
const infoForm = document.getElementById('studentInfoForm');
const toggleEditStudentBtn = document.getElementById('toggleEditStudent');
const addResultBtn = document.getElementById('addResultBtn');
const resultsList = document.getElementById('resultsList');

const infoFields = {
  admissionNo: document.getElementById('infoAdmissionNo'),
  studentId: document.getElementById('infoStudentId'),
  firstName: document.getElementById('infoFirstName'),
  middleName: document.getElementById('infoMiddleName'),
  lastName: document.getElementById('infoLastName'),
  class: document.getElementById('infoClass'),
  sex: document.getElementById('infoSex'),
  dateOfBirth: document.getElementById('infoDob'),
  telNo: document.getElementById('infoPhone'),
  emailAddress: document.getElementById('infoEmail'),
  contactAddress: document.getElementById('infoAddress')
};

let currentStudent = null;
let currentResults = [];
let studentEditMode = false;

function computeAverage(subjects) {
  if (!subjects || !subjects.length) return '';
  const scores = subjects
    .map((sub) => Number(sub.score))
    .filter((value) => Number.isFinite(value));
  if (!scores.length) return '';
  const total = scores.reduce((sum, val) => sum + val, 0);
  return Number((total / scores.length).toFixed(2));
}

function computeRemark(average) {
  const avg = Number(average);
  if (!Number.isFinite(avg)) return '';
  if (avg >= 70) return 'Excellent';
  if (avg >= 60) return 'Very Good';
  if (avg >= 50) return 'Good';
  if (avg >= 40) return 'Pass';
  return 'Poor';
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

function fullName(student) {
  return `${student.firstName || ''} ${student.middleName || ''} ${student.lastName || ''}`.replace(/\s+/g, ' ').trim();
}

function setFormDisabled(disabled) {
  Object.entries(infoFields).forEach(([key, el]) => {
    if (!el) return;
    if (key === 'admissionNo' || key === 'studentId') {
      el.disabled = true;
      return;
    }
    el.disabled = disabled;
  });
}

function hydrateStudentForm(student) {
  infoFields.admissionNo.value = student.admissionNo || '';
  infoFields.studentId.value = student.studentId || '';
  infoFields.firstName.value = student.firstName || '';
  infoFields.middleName.value = student.middleName || '';
  infoFields.lastName.value = student.lastName || '';
  infoFields.class.value = student.class || '';
  infoFields.sex.value = student.sex || '';
  infoFields.dateOfBirth.value = student.dateOfBirth || '';
  infoFields.telNo.value = student.telNo || '';
  infoFields.emailAddress.value = student.emailAddress || '';
  infoFields.contactAddress.value = student.contactAddress || '';
}

async function loadStudent() {
  if (!studentIdParam) {
    studentSubTitle.textContent = 'Missing studentId in URL.';
    return;
  }

  try {
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl(`/students/${encodeURIComponent(studentIdParam)}`));
      if (!res.ok) throw new Error('Failed to load student');
      currentStudent = await res.json();
    } else {
      const students = readStorage(STORAGE_KEYS.students, []);
      currentStudent = students.find((s) => s.studentId === studentIdParam) || null;
    }

    if (!currentStudent) {
      studentSubTitle.textContent = 'Student not found.';
      return;
    }

    studentSubTitle.textContent = `${fullName(currentStudent)} (${currentStudent.admissionNo || currentStudent.studentId})`;
    hydrateStudentForm(currentStudent);
    setFormDisabled(true);
    await loadResults();
  } catch (error) {
    studentSubTitle.textContent = 'Unable to load student info.';
  }
}

function collectStudentPayload() {
  return {
    firstName: infoFields.firstName.value.trim(),
    middleName: infoFields.middleName.value.trim(),
    lastName: infoFields.lastName.value.trim(),
    class: infoFields.class.value.trim(),
    sex: infoFields.sex.value.trim(),
    dateOfBirth: infoFields.dateOfBirth.value,
    telNo: infoFields.telNo.value.trim(),
    emailAddress: infoFields.emailAddress.value.trim(),
    contactAddress: infoFields.contactAddress.value.trim()
  };
}

async function saveStudentChanges() {
  if (!currentStudent) return;
  const payload = collectStudentPayload();

  try {
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl(`/students/${encodeURIComponent(currentStudent.studentId)}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save');
      currentStudent = await res.json();
    } else {
      const students = readStorage(STORAGE_KEYS.students, []);
      currentStudent = { ...currentStudent, ...payload };
      const next = students.map((s) => (s.studentId === currentStudent.studentId ? currentStudent : s));
      writeStorage(STORAGE_KEYS.students, next);
    }
    hydrateStudentForm(currentStudent);
    studentSubTitle.textContent = `${fullName(currentStudent)} (${currentStudent.admissionNo || currentStudent.studentId})`;
  } catch (error) {
    alert('Unable to save student changes.');
  }
}

function resultTemplate(result, index) {
  const subjects = Array.isArray(result.subjects) ? result.subjects : [];
  const computedAverage = computeAverage(subjects);
  const computedRemark = computeRemark(computedAverage);
  const subjectRows = subjects.length
    ? subjects
        .map(
          (sub, i) => `
            <tr>
              <td><input type="text" data-role="subject-name" data-index="${i}" value="${sub.name || ''}" disabled></td>
              <td><input type="number" data-role="subject-score" data-index="${i}" value="${sub.score ?? ''}" disabled></td>
              <td class="subject-actions">
                <button class="btn btn-danger" data-action="remove-subject" data-index="${i}" type="button" disabled>
                  <i class="fas fa-xmark"></i>
                </button>
              </td>
            </tr>
          `
        )
        .join('')
    : `
        <tr class="empty-row">
          <td colspan="3">No subjects yet.</td>
        </tr>
      `;

  return `
    <div class="result-item" data-result-index="${index}">
      <div class="result-header">
        <div>
          <strong>${result.session || 'New Session'}</strong> • ${result.term || 'Term'}
        </div>
        <button class="btn btn-primary" data-action="toggle-result-edit" type="button">
          <i class="fas fa-pen"></i> Edit
        </button>
      </div>
      <div class="result-body">
        <div class="info-grid compact">
          <div class="form-group">
            <label>Session</label>
            <input type="text" data-field="session" class="form-control" value="${result.session || ''}" disabled>
          </div>
          <div class="form-group">
            <label>Term</label>
            <input type="text" data-field="term" class="form-control" value="${result.term || ''}" disabled>
          </div>
          <div class="form-group">
            <label>Class</label>
            <input type="text" data-field="class" class="form-control" value="${result.class || ''}" disabled>
          </div>
          <div class="form-group">
            <label>Position</label>
            <input type="text" data-field="position" class="form-control" value="${result.position || ''}" disabled>
          </div>
          <div class="form-group">
            <label>Average</label>
            <input type="number" data-field="average" data-readonly="true" class="form-control" value="${computedAverage}" disabled>
          </div>
          <div class="form-group">
            <label>Remark</label>
            <input type="text" data-field="remark" data-readonly="true" class="form-control" value="${computedRemark}" disabled>
          </div>
        </div>

        <div class="subjects-table">
          <div class="table-header">
            <h4>Subjects</h4>
            <button class="btn btn-secondary" data-action="add-subject" type="button" disabled>
              <i class="fas fa-plus"></i> Add Subject
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Score</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${subjectRows}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderResults() {
  if (!currentResults.length) {
    resultsList.innerHTML = '<div class="empty-state">No results yet.</div>';
    return;
  }
  resultsList.innerHTML = currentResults.map((result, index) => resultTemplate(result, index)).join('');
}

async function loadResults() {
  if (!currentStudent) return;
  try {
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl(`/results?admissionNo=${encodeURIComponent(currentStudent.admissionNo || '')}`));
      if (!res.ok) throw new Error('Failed to load results');
      currentResults = await res.json();
    } else {
      const results = readStorage(STORAGE_KEYS.results, []);
      currentResults = results.filter((r) => r.admissionNo === currentStudent.admissionNo);
    }
  } catch (error) {
    currentResults = [];
  }
  renderResults();
}

function setResultEditMode(container, enabled) {
  container.querySelectorAll('input').forEach((input) => {
    if (input.getAttribute('data-readonly') === 'true') {
      input.disabled = true;
      return;
    }
    input.disabled = !enabled;
  });
  container.querySelectorAll('button[data-action="add-subject"]').forEach((btn) => {
    btn.disabled = !enabled;
  });
  container.querySelectorAll('button[data-action="remove-subject"]').forEach((btn) => {
    btn.disabled = !enabled;
  });
  const toggleBtn = container.querySelector('button[data-action="toggle-result-edit"]');
  if (toggleBtn) {
    toggleBtn.innerHTML = enabled ? '<i class="fas fa-check"></i> Done' : '<i class="fas fa-pen"></i> Edit';
  }
}

function collectResultPayload(container) {
  const fields = {};
  container.querySelectorAll('[data-field]').forEach((input) => {
    fields[input.getAttribute('data-field')] = input.value.trim();
  });
  const subjects = [];
  container.querySelectorAll('tbody tr').forEach((row) => {
    const nameInput = row.querySelector('[data-role="subject-name"]');
    const scoreInput = row.querySelector('[data-role="subject-score"]');
    if (!nameInput || !scoreInput) return;
    const name = nameInput.value.trim();
    const scoreValue = scoreInput.value;
    if (!name && !scoreValue) return;
    subjects.push({ name, score: scoreValue === '' ? '' : Number(scoreValue) });
  });
  return {
    admissionNo: currentStudent.admissionNo || '',
    name: fullName(currentStudent),
    class: fields.class || currentStudent.class || '',
    session: fields.session,
    term: fields.term,
    position: fields.position || '',
    subjects
  };
}

async function saveResult(container, index) {
  const payload = collectResultPayload(container);
  if (!payload.session || !payload.term) {
    alert('Session and Term are required.');
    return false;
  }

  try {
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl('/results'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save result');
      const saved = await res.json();
      currentResults[index] = saved;
    } else {
      const results = readStorage(STORAGE_KEYS.results, []);
      const idx = results.findIndex(
        (r) =>
          r.admissionNo === payload.admissionNo &&
          r.session === payload.session &&
          r.term === payload.term
      );
      if (idx === -1) {
        results.push(payload);
      } else {
        results[idx] = { ...results[idx], ...payload };
      }
      writeStorage(STORAGE_KEYS.results, results);
      currentResults[index] = payload;
    }
    return true;
  } catch (error) {
    alert('Unable to save result.');
    return false;
  }
}

function addEmptyResult() {
  if (!currentStudent) return;
  const blank = {
    admissionNo: currentStudent.admissionNo || '',
    name: fullName(currentStudent),
    class: currentStudent.class || '',
    term: '',
    session: '',
    position: '',
    subjects: [{ name: '', score: '' }],
    average: '',
    remark: ''
  };
  currentResults = [blank, ...currentResults];
  renderResults();
  const firstItem = resultsList.querySelector('.result-item');
  if (firstItem) {
    setResultEditMode(firstItem, true);
  }
}

toggleEditStudentBtn.addEventListener('click', async () => {
  if (!currentStudent) return;
  studentEditMode = !studentEditMode;
  if (studentEditMode) {
    setFormDisabled(false);
    toggleEditStudentBtn.innerHTML = '<i class="fas fa-check"></i> Done';
  } else {
    await saveStudentChanges();
    setFormDisabled(true);
    toggleEditStudentBtn.innerHTML = '<i class="fas fa-pen"></i> Edit';
  }
});

addResultBtn.addEventListener('click', addEmptyResult);

resultsList.addEventListener('click', async (event) => {
  const action = event.target.closest('button')?.getAttribute('data-action');
  if (!action) return;
  const resultItem = event.target.closest('.result-item');
  if (!resultItem) return;
  const index = Number(resultItem.getAttribute('data-result-index'));

  if (action === 'toggle-result-edit') {
    const isEditing = !resultItem.classList.contains('editing');
    if (isEditing) {
      resultItem.classList.add('editing');
      setResultEditMode(resultItem, true);
    } else {
      const saved = await saveResult(resultItem, index);
      if (saved) {
        resultItem.classList.remove('editing');
        setResultEditMode(resultItem, false);
      }
    }
  }

  if (action === 'add-subject') {
    const tbody = resultItem.querySelector('tbody');
    if (!tbody) return;
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><input type="text" data-role="subject-name" value=""></td>
      <td><input type="number" data-role="subject-score" value=""></td>
      <td class="subject-actions">
        <button class="btn btn-danger" data-action="remove-subject" type="button">
          <i class="fas fa-xmark"></i>
        </button>
      </td>
    `;
    tbody.appendChild(row);
  }

  if (action === 'remove-subject') {
    const row = event.target.closest('tr');
    if (row) {
      row.remove();
    }
  }
});

loadStudent();
