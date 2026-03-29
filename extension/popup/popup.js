// ── State ────────────────────────────────────────────────
let token = null;
let credentials = [];
let currentTab = null;

// ── Elements ─────────────────────────────────────────────
const screens = {
  auth: document.getElementById('screen-auth'),
  main: document.getElementById('screen-main'),
  form: document.getElementById('screen-form'),
};

// ── Init ─────────────────────────────────────────────────
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  currentTab = tab || null;
});

chrome.storage.local.get(['vaultkey_token'], ({ vaultkey_token }) => {
  if (vaultkey_token) {
    token = vaultkey_token;
    showScreen('main');
    loadCredentials();
  }
});

// ── Auth ──────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('form-login').classList.toggle('hidden', tab !== 'login');
    document.getElementById('form-register').classList.toggle('hidden', tab !== 'register');
  });
});

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const masterPassword = document.getElementById('login-password').value;
  const errorEl = document.getElementById('login-error');
  const submitBtn = document.getElementById('btn-login-submit');

  setButtonLoading(submitBtn, true, 'Entrando...');
  const res = await sendMessage('LOGIN', { username, masterPassword });
  setButtonLoading(submitBtn, false, 'Entrar');

  if (res.error) { showError(errorEl, res.error); return; }
  token = res.token;
  chrome.storage.local.set({ vaultkey_token: token });
  showScreen('main');
  loadCredentials();
});

document.getElementById('form-register').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('reg-username').value.trim();
  const masterPassword = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-password-confirm').value;
  const errorEl = document.getElementById('register-error');
  const submitBtn = document.getElementById('btn-register-submit');

  if (masterPassword !== confirm) { showError(errorEl, 'As senhas não coincidem'); return; }

  setButtonLoading(submitBtn, true, 'Cadastrando...');
  const res = await sendMessage('REGISTER', { username, masterPassword });
  if (res.error) {
    setButtonLoading(submitBtn, false, 'Cadastrar');
    showError(errorEl, res.error);
    return;
  }
  const loginRes = await sendMessage('LOGIN', { username, masterPassword });
  setButtonLoading(submitBtn, false, 'Cadastrar');

  if (loginRes.error) { showError(errorEl, 'Cadastrado! Faça login.'); return; }
  token = loginRes.token;
  chrome.storage.local.set({ vaultkey_token: token });
  showScreen('main');
  loadCredentials();
});

// ── Main screen ───────────────────────────────────────────
document.getElementById('btn-logout').addEventListener('click', () => {
  token = null;
  credentials = [];
  chrome.storage.local.remove('vaultkey_token');
  showScreen('auth');
});

document.getElementById('btn-add').addEventListener('click', () => openForm(null));
document.getElementById('search-input').addEventListener('input', (e) => {
  renderCredentials(e.target.value.toLowerCase());
});

// Export
document.getElementById('btn-export').addEventListener('click', async () => {
  const res = await sendMessage('EXPORT_CREDENTIALS', { token });
  if (res.error) { showOfflineToast(res.error); return; }
  const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'vaultkey-export.json';
  a.click();
  URL.revokeObjectURL(url);
});

// Import
document.getElementById('btn-import-trigger').addEventListener('click', () => {
  document.getElementById('import-file-input').click();
});
document.getElementById('import-file-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const items = JSON.parse(text);
    if (!Array.isArray(items)) throw new Error('Arquivo inválido');
    const res = await sendMessage('IMPORT_CREDENTIALS', { items, token });
    if (res.error) { showOfflineToast(res.error); return; }
    await loadCredentials();
    showOfflineToast(`Importado: ${res.created} criados, ${res.skipped} ignorados`, '#22c55e');
  } catch {
    showOfflineToast('Arquivo JSON inválido');
  }
  e.target.value = '';
});

async function loadCredentials() {
  const listEl = document.getElementById('credential-list');
  const loadingEl = document.getElementById('list-loading');

  listEl.classList.add('hidden');
  loadingEl.classList.remove('hidden');

  const res = await sendMessage('LIST_CREDENTIALS', { token });

  loadingEl.classList.add('hidden');
  listEl.classList.remove('hidden');

  if (res.error) {
    token = null;
    chrome.storage.local.remove('vaultkey_token');
    showScreen('auth');
    return;
  }
  credentials = Array.isArray(res) ? res : [];
  renderCredentials(document.getElementById('search-input').value.toLowerCase());
  updateAutofillBanner();
}

function renderCredentials(filter) {
  const list = document.getElementById('credential-list');
  const filtered = credentials.filter(
    (c) =>
      c.title.toLowerCase().includes(filter) ||
      c.username.toLowerCase().includes(filter) ||
      (c.url || '').toLowerCase().includes(filter)
  );

  if (filtered.length === 0) {
    list.innerHTML = '<li class="empty-state">Nenhuma credencial encontrada.</li>';
    return;
  }

  list.innerHTML = filtered
    .map(
      (c) => `
    <li class="credential-item" data-id="${c.id}">
      <div class="cred-info">
        <div class="cred-title">${escapeHtml(c.title)}</div>
        <div class="cred-username">${escapeHtml(c.username)}</div>
      </div>
      <div class="item-actions">
        <button class="btn-copy" data-password="${escapeAttr(c.password)}">Copiar</button>
      </div>
    </li>`
    )
    .join('');

  list.querySelectorAll('.credential-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.item-actions')) return;
      const id = Number(item.dataset.id);
      openForm(credentials.find((c) => c.id === id));
    });
  });

  list.querySelectorAll('.btn-copy').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(btn.dataset.password);
      btn.textContent = '✓';
      setTimeout(() => (btn.textContent = 'Copiar'), 1500);
    });
  });
}

// ── Autofill banner ───────────────────────────────────────
function updateAutofillBanner() {
  const banner = document.getElementById('autofill-banner');
  const select = document.getElementById('autofill-select');
  const siteEl = document.getElementById('autofill-site');

  if (!currentTab || !currentTab.url) { banner.classList.add('hidden'); return; }

  let tabHost = '';
  try { tabHost = new URL(currentTab.url).hostname; } catch { banner.classList.add('hidden'); return; }

  const matches = credentials.filter((c) => {
    if (!c.url) return false;
    try { return new URL(c.url).hostname === tabHost; } catch { return false; }
  });

  if (matches.length === 0) { banner.classList.add('hidden'); return; }

  siteEl.textContent = tabHost;
  select.innerHTML = matches.map((c) => `<option value="${c.id}">${escapeHtml(c.title)} — ${escapeHtml(c.username)}</option>`).join('');
  banner.classList.remove('hidden');
}

document.getElementById('btn-autofill').addEventListener('click', async () => {
  const id = Number(document.getElementById('autofill-select').value);
  const cred = credentials.find((c) => c.id === id);
  if (!cred || !currentTab) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: (username, password) => {
        const usernameSelectors = [
          'input[autocomplete="username"]',
          'input[autocomplete="email"]',
          'input[type="email"]',
          'input[name*="user" i]',
          'input[name*="email" i]',
          'input[name*="login" i]',
          'input[id*="user" i]',
          'input[id*="email" i]',
        ];
        const passwordSelectors = ['input[type="password"]'];

        function fill(selectors, value) {
          for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el) {
              el.focus();
              el.value = value;
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
              return true;
            }
          }
          return false;
        }

        const filledUser = fill(usernameSelectors, username);
        const filledPass = fill(passwordSelectors, password);
        return { filledUser, filledPass };
      },
      args: [cred.username, cred.password],
    });
  } catch (err) {
    showOfflineToast('Não foi possível preencher nesta página');
  }
});

// ── Form screen ───────────────────────────────────────────
document.getElementById('btn-back').addEventListener('click', () => showScreen('main'));

document.getElementById('btn-toggle-password').addEventListener('click', () => {
  const input = document.getElementById('cred-password');
  input.type = input.type === 'password' ? 'text' : 'password';
});

// Gerador de senhas
const generatorPanel = document.getElementById('generator-panel');
const genLengthInput = document.getElementById('gen-length');
const genLengthValue = document.getElementById('gen-length-value');
const genPreview = document.getElementById('gen-preview');

document.getElementById('btn-generate-password').addEventListener('click', () => {
  generatorPanel.classList.toggle('hidden');
  if (!generatorPanel.classList.contains('hidden')) generatePreview();
});

genLengthInput.addEventListener('input', () => {
  genLengthValue.textContent = genLengthInput.value;
  generatePreview();
});
document.getElementById('gen-upper').addEventListener('change', generatePreview);
document.getElementById('gen-numbers').addEventListener('change', generatePreview);
document.getElementById('gen-symbols').addEventListener('change', generatePreview);
document.getElementById('btn-regen').addEventListener('click', generatePreview);

document.getElementById('btn-use-generated').addEventListener('click', () => {
  const pwd = genPreview.textContent;
  if (!pwd) return;
  document.getElementById('cred-password').value = pwd;
  document.getElementById('cred-password').type = 'text';
  generatorPanel.classList.add('hidden');
});

function generatePreview() {
  genPreview.textContent = generatePassword(
    Number(genLengthInput.value),
    document.getElementById('gen-upper').checked,
    document.getElementById('gen-numbers').checked,
    document.getElementById('gen-symbols').checked,
  );
}

function generatePassword(length, upper, numbers, symbols) {
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const uppers = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const nums = '0123456789';
  const syms = '!@#$%^&*()-_=+[]{}|;:,.<>?';

  let charset = lower;
  const required = [lower[Math.floor(Math.random() * lower.length)]];

  if (upper) { charset += uppers; required.push(uppers[Math.floor(Math.random() * uppers.length)]); }
  if (numbers) { charset += nums; required.push(nums[Math.floor(Math.random() * nums.length)]); }
  if (symbols) { charset += syms; required.push(syms[Math.floor(Math.random() * syms.length)]); }

  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  const rest = Array.from(arr).slice(required.length).map((n) => charset[n % charset.length]);
  const all = [...required, ...rest];

  // Fisher-Yates shuffle
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.join('');
}

// Form submit
document.getElementById('credential-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('cred-id').value;
  const data = {
    title: document.getElementById('cred-title').value.trim(),
    url: document.getElementById('cred-url').value.trim(),
    username: document.getElementById('cred-username').value.trim(),
    password: document.getElementById('cred-password').value,
    notes: document.getElementById('cred-notes').value.trim(),
  };
  const errorEl = document.getElementById('form-error');
  const saveBtn = document.getElementById('btn-save');

  setButtonLoading(saveBtn, true, 'Salvando...');
  const res = id
    ? await sendMessage('UPDATE_CREDENTIAL', { id: Number(id), data, token })
    : await sendMessage('CREATE_CREDENTIAL', { data, token });
  setButtonLoading(saveBtn, false, 'Salvar');

  if (res.error) { showError(errorEl, res.error); return; }
  await loadCredentials();
  showScreen('main');
});

document.getElementById('btn-delete').addEventListener('click', async () => {
  const id = document.getElementById('cred-id').value;
  if (!id || !confirm('Excluir esta credencial?')) return;
  const res = await sendMessage('DELETE_CREDENTIAL', { id: Number(id), token });
  if (res && res.error) { showError(document.getElementById('form-error'), res.error); return; }
  await loadCredentials();
  showScreen('main');
});

function openForm(credential) {
  document.getElementById('form-title').textContent = credential ? 'Editar credencial' : 'Nova credencial';
  document.getElementById('cred-id').value = credential?.id ?? '';
  document.getElementById('cred-title').value = credential?.title ?? '';
  document.getElementById('cred-url').value = credential?.url ?? '';
  document.getElementById('cred-username').value = credential?.username ?? '';
  document.getElementById('cred-password').value = credential?.password ?? '';
  document.getElementById('cred-notes').value = credential?.notes ?? '';
  document.getElementById('cred-password').type = 'password';
  document.getElementById('btn-delete').classList.toggle('hidden', !credential);
  document.getElementById('form-error').classList.add('hidden');
  generatorPanel.classList.add('hidden');
  showScreen('form');
}

// ── Helpers ───────────────────────────────────────────────
function showScreen(name) {
  Object.values(screens).forEach((s) => s.classList.add('hidden'));
  screens[name].classList.remove('hidden');
}

function showError(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

function setButtonLoading(btn, loading, label) {
  btn.disabled = loading;
  btn.textContent = label;
}

function showOfflineToast(msg = 'Sem conexão com o servidor', color = '#ef4444') {
  const toast = document.getElementById('toast-offline');
  toast.textContent = msg;
  toast.style.background = color;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3000);
}

function sendMessage(type, payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, payload }, (response) => {
      if (chrome.runtime.lastError) { showOfflineToast(); resolve({ error: 'Sem conexão com o servidor' }); return; }
      if (!response) { showOfflineToast(); resolve({ error: 'Sem resposta do servidor' }); return; }
      if (response.error === 'Failed to fetch' || response.error === 'fetch failed') {
        showOfflineToast(); resolve({ error: 'Servidor indisponível' }); return;
      }
      resolve(response);
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;');
}
