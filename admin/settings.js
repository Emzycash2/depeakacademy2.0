const settingsForm = document.getElementById('settingsForm');
const saveBtn = document.getElementById('saveSettings');
const storageMode = location.protocol === 'file:' ? 'local' : 'remote';
const STORAGE_KEY = 'depeak_settings';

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

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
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

const fields = {
  schoolName: document.getElementById('schoolName'),
  shortName: document.getElementById('shortName'),
  phone: document.getElementById('phone'),
  email: document.getElementById('email'),
  website: document.getElementById('website'),
  address: document.getElementById('address'),
  academicYear: document.getElementById('academicYear'),
  term: document.getElementById('term'),
  currency: document.getElementById('currency'),
  admissionFee: document.getElementById('admissionFee'),
  idPrefix: document.getElementById('idPrefix'),
  idPadding: document.getElementById('idPadding'),
  allowRegistrations: document.getElementById('allowRegistrations'),
  enableEmail: document.getElementById('enableEmail'),
  enableSms: document.getElementById('enableSms'),
  notes: document.getElementById('notes')
};

async function loadSettings() {
  try {
    let data = {};
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl('/settings'));
      if (!res.ok) throw new Error('Failed to load settings');
      data = await res.json();
      showNotice('');
    } else {
      data = readStorage(STORAGE_KEY, {});
      showNotice('Offline mode: settings are stored in this browser only.');
    }

    Object.entries(fields).forEach(([key, input]) => {
      if (data[key] === undefined) return;
      if (input.tagName === 'SELECT') {
        input.value = String(data[key]);
      } else {
        input.value = data[key];
      }
    });
  } catch (error) {
    const data = readStorage(STORAGE_KEY, {});
    Object.entries(fields).forEach(([key, input]) => {
      if (data[key] === undefined) return;
      if (input.tagName === 'SELECT') {
        input.value = String(data[key]);
      } else {
        input.value = data[key];
      }
    });
    showNotice('Server not reachable. Using local browser storage.');
  }
}

async function saveSettings(event) {
  event.preventDefault();

  const payload = {
    schoolName: fields.schoolName.value.trim(),
    shortName: fields.shortName.value.trim(),
    phone: fields.phone.value.trim(),
    email: fields.email.value.trim(),
    website: fields.website.value.trim(),
    address: fields.address.value.trim(),
    academicYear: fields.academicYear.value.trim(),
    term: fields.term.value,
    currency: fields.currency.value.trim(),
    admissionFee: fields.admissionFee.value.trim(),
    idPrefix: fields.idPrefix.value.trim(),
    idPadding: Number(fields.idPadding.value || 4),
    allowRegistrations: fields.allowRegistrations.value === 'true',
    enableEmail: fields.enableEmail.value === 'true',
    enableSms: fields.enableSms.value === 'true',
    notes: fields.notes.value.trim()
  };

  try {
    if (storageMode === 'remote') {
      const res = await fetch(apiUrl('/settings'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save settings');
      showNotice('');
    } else {
      writeStorage(STORAGE_KEY, payload);
      showNotice('Offline mode: settings saved in this browser only.');
    }
    saveBtn.innerHTML = '<i class="fas fa-check"></i> Saved';
    setTimeout(() => {
      saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Settings';
    }, 1500);
  } catch (error) {
    writeStorage(STORAGE_KEY, payload);
    showNotice('Server not reachable. Saved settings locally.');
    saveBtn.innerHTML = '<i class="fas fa-check"></i> Saved';
    setTimeout(() => {
      saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Settings';
    }, 1500);
  }
}

saveBtn.addEventListener('click', saveSettings);
settingsForm.addEventListener('submit', saveSettings);

loadSettings();
