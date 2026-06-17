/* =================================================================
 *  几何白 · 电子名片  ·  app.js  (简化版：纯 localStorage)
 *  ----------------------------------------------------------------
 *  - 数据全部存在浏览器 localStorage
 *  - 公开卡片始终呈现「访客视角」
 *  - 主人点 footer「编辑」→ 统一编辑弹窗（5 Tab），改动自动保存
 *  - 螺旋时间轴完整保留
 * ================================================================= */

/* ============= 0. 配置 ============= */
/* 如果想在卡片中显示真实照片而非几何 SVG，把头像图片放到与 index.html 同级
   目录，命名为 avatar.jpg/png/webp；否则保持几何风格。
   也可以通过编辑弹窗上传。                                    */

/* ============= 1. 心情映射 ============= */
const MOOD_COLORS = {
  '开心': '#D4C4A8',
  '平静': '#B5C0C8',
  '思考': '#B8C5B2',
  '低落': '#C4BCC8',
  '能量': '#D9C2A6',
};
const MOOD_EMOJI = {
  '开心': '😊', '平静': '🌊', '思考': '💭', '低落': '🌧', '能量': '⚡',
};

const STORAGE_KEY = 'geometric-white-data-v2';   // v2：去除云端字段
const STORAGE_KEY_OLD = 'geometric-white-data-v1'; // 旧版本数据，自动迁移
const STYLE_KEY = 'geometric-white-style';        // 选中的风格 key

/* 风格元数据（顺序很重要：决定下拉显示顺序） */
const THEMES = [
  { id: 'geometric', name: '几何白',  dot: '#C5B5A0' },
  { id: 'dark',      name: '暗夜极客', dot: '#00FF9C' },
  { id: 'japanese',  name: '日系和纸', dot: '#B5483D' },
  { id: 'editorial', name: '杂志卡片', dot: '#C8102E' },
  { id: 'polaroid',  name: '拍立得',   dot: '#C4895A' },
];
let currentStyle = 'geometric';  // 当前主题 ID

/* ============= 2. 默认数据 ============= */
const DEFAULT_DATA = {
  profile: {
    name: '你的名字',
    tagline: '一个简短的头衔',
    bio: '这里是一句话简介。点右下角「编辑」开始定制你的名片。',
    avatar: '', // base64 头像；空 = 使用几何 SVG
  },
  doings: [
    { id: 'd1', content: '设计这张名片', sort_order: 0, visible: true },
    { id: 'd2', content: '每天写一句感悟', sort_order: 1, visible: true },
  ],
  journals: [],
  contacts: [
    { id: 'c1', label: '邮箱', value: 'hi@example.com', icon: 'mail', visible: true },
    { id: 'c2', label: '微信', value: 'wechat_id', icon: 'wechat', visible: true },
  ],
};

/* ============= 3. 状态 ============= */
const state = {
  data: structuredClone(DEFAULT_DATA),
};

/* ============= 4. 工具函数 ============= */
function escapeHTML(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function uid(prefix = '') {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function formatDate(s) {
  if (!s) return '';
  return s.replace(/-/g, ' · ');
}

/* ============= 5. 持久化 ============= */
function loadLocal() {
  try {
    // 尝试迁移旧版数据
    const oldRaw = localStorage.getItem(STORAGE_KEY_OLD);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.data = mergeDefaults(parsed);
        return;
      }
    }
    if (oldRaw) {
      const parsed = JSON.parse(oldRaw);
      if (parsed && typeof parsed === 'object') {
        state.data = mergeDefaults(parsed);
        // 写到新 key
        saveLocal();
        return;
      }
    }
  } catch (e) {
    console.warn('读取本地数据失败', e);
  }
}
function mergeDefaults(parsed) {
  return {
    profile: { ...DEFAULT_DATA.profile, ...(parsed.profile || {}) },
    doings: Array.isArray(parsed.doings) ? parsed.doings : DEFAULT_DATA.doings,
    journals: Array.isArray(parsed.journals) ? parsed.journals : [],
    contacts: Array.isArray(parsed.contacts) ? parsed.contacts : DEFAULT_DATA.contacts,
  };
}
function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  } catch (e) {
    console.warn('写入本地数据失败', e);
  }
}
function clearLocal() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_KEY_OLD);
}

/* ============= 6. Toast ============= */
function toast(message, type = '') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ============= 7. 弹窗控制 ============= */
function openModal(id) { document.getElementById(id).hidden = false; }
function closeModal(id) { document.getElementById(id).hidden = true; }

/* ============= 8. 头像处理 ============= */
function renderAvatar() {
  const svg = document.querySelector('.avatar-svg');
  const img = document.getElementById('avatar-img');
  if (state.data.profile.avatar) {
    img.src = state.data.profile.avatar;
    img.hidden = false;
    svg.style.opacity = '0';
  } else {
    img.hidden = true;
    img.removeAttribute('src');
    svg.style.opacity = '1';
  }
}
function renderAvatarPreview() {
  const preview = document.getElementById('avatar-preview');
  if (!preview) return;
  if (state.data.profile.avatar) {
    preview.innerHTML = `<img src="${escapeHTML(state.data.profile.avatar)}" alt="头像">`;
  } else {
    preview.innerHTML = `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="48" fill="none" stroke="#C5B5A0" stroke-width="2"/>
        <circle cx="50" cy="50" r="5" fill="#A5967C"/>
      </svg>
    `;
  }
}
/** 把 File 压缩到 200×200 的 base64 dataURL */
async function compressImageToDataURL(file, maxSize = 200, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = e => { img.src = e.target.result; };
    reader.onerror = reject;
    img.onload = () => {
      const size = Math.min(maxSize, img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      // 居中裁剪
      const ratio = Math.max(size / img.width, size / img.height);
      const w = img.width * ratio, h = img.height * ratio;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ============= 9. 渲染：公开卡片 ============= */
function renderProfile() {
  document.getElementById('field-name').textContent = state.data.profile.name || '你的名字';
  document.getElementById('field-tagline').textContent = state.data.profile.tagline || '';
  document.getElementById('field-bio').textContent = state.data.profile.bio || '';
  // 同步 OG 标签（分享预览）
  const ogT = document.getElementById('og-title');
  const ogD = document.getElementById('og-description');
  if (ogT) ogT.setAttribute('content', `${state.data.profile.name} · 几何白`);
  if (ogD) ogD.setAttribute('content', state.data.profile.tagline || state.data.profile.bio || '');
  renderAvatar();
}

function renderDoings() {
  const list = document.getElementById('doings-list');
  const empty = document.getElementById('doings-empty');
  list.innerHTML = '';
  if (!state.data.doings.length) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  const sorted = [...state.data.doings].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  sorted.forEach(d => {
    const li = document.createElement('li');
    li.className = 'tag';
    li.textContent = d.content;
    list.appendChild(li);
  });
}

function renderLatestJournal() {
  const wrap = document.getElementById('latest-journal');
  const publics = (state.data.journals || []).filter(j => j.is_public);
  const j = publics[0]; // 最新一条 public（journals 已按 unshift 排序）
  if (!j) {
    wrap.innerHTML = '<p class="empty-hint">这里将留下你的时间痕迹。</p>';
    return;
  }
  const color = MOOD_COLORS[j.mood] || '#C5B5A0';
  wrap.innerHTML = `
    <div class="lj-meta">
      <span class="lj-mood" style="background:${color}"></span>
      <span>${escapeHTML(formatDate(j.date))}</span>
      <span>· ${escapeHTML(j.mood || '')}</span>
    </div>
    <div class="lj-content">${escapeHTML(j.content || '')}</div>
  `;
}

function renderContacts() {
  const grid = document.getElementById('contact-grid');
  const empty = document.getElementById('contacts-empty');
  grid.innerHTML = '';
  const items = state.data.contacts.filter(c => c.visible);
  if (!items.length) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  items.forEach(c => {
    const a = document.createElement('a');
    a.className = 'contact-item';
    a.href = buildContactHref(c);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.dataset.id = c.id;
    a.innerHTML = `
      <span class="ci-icon">${contactIconSVG(c.icon || guessIcon(c.label))}</span>
      <div class="ci-text">
        <div class="ci-label">${escapeHTML(c.label || '')}</div>
        <div class="ci-value">${escapeHTML(c.value || '')}</div>
      </div>
    `;
    grid.appendChild(a);
  });
}

function renderAll() {
  renderProfile();
  renderDoings();
  renderLatestJournal();
  renderContacts();
}

/* ============= 10. 联系方式辅助 ============= */
function guessIcon(label = '') {
  const l = label.toLowerCase();
  if (l.includes('mail') || l.includes('邮箱') || l.includes('email')) return 'mail';
  if (l.includes('wechat') || l.includes('微信')) return 'wechat';
  if (l.includes('github')) return 'github';
  if (l.includes('twitter') || l.includes('x')) return 'twitter';
  if (l.includes('instagram') || l.includes('ins')) return 'instagram';
  if (l.includes('telegram') || l.includes('tg')) return 'telegram';
  if (l.includes('phone') || l.includes('手机') || l.includes('tel')) return 'phone';
  if (l.includes('网站') || l.includes('site') || l.includes('web')) return 'globe';
  return 'link';
}
function contactIconSVG(kind) {
  const common = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  const icons = {
    mail: `<svg ${common}><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 7l9 6 9-6"/></svg>`,
    wechat: `<svg ${common}><path d="M8 10a4 4 0 1 1 4 4"/><path d="M16 14a3 3 0 1 0-3-3"/><path d="M4 19l1.5-2"/><path d="M18 19l-1.5-2"/></svg>`,
    github: `<svg ${common}><path d="M9 19c-4 1-4-2-6-2"/><path d="M15 22v-3a3 3 0 0 0-1-2c3 0 6-2 6-5a4 4 0 0 0-1-3 4 4 0 0 0 0-3s-1 0-3 1a10 10 0 0 0-5 0C8 3 7 3 7 3a4 4 0 0 0 0 3 4 4 0 0 0-1 3c0 3 3 5 6 5a3 3 0 0 0-1 2v3"/></svg>`,
    twitter: `<svg ${common}><path d="M4 4l7 9 7-9"/><path d="M4 20l7-9 7 9"/></svg>`,
    instagram: `<svg ${common}><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.5" fill="currentColor"/></svg>`,
    telegram: `<svg ${common}><path d="M3 12l18-7-3 16-7-4-3 3v-5L21 5"/></svg>`,
    phone: `<svg ${common}><path d="M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>`,
    globe: `<svg ${common}><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/></svg>`,
    link: `<svg ${common}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11 7"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7L13 17"/></svg>`,
  };
  return icons[kind] || icons.link;
}
function buildContactHref(c) {
  const v = c.value || '';
  const l = (c.label || '').toLowerCase();
  if (l.includes('mail') || l.includes('邮箱') || l.includes('email')) return `mailto:${v}`;
  if (l.includes('phone') || l.includes('手机') || l.includes('tel')) return `tel:${v}`;
  if (/^https?:\/\//.test(v)) return v;
  if (l.includes('github') && !v.startsWith('http')) return `https://github.com/${v}`;
  if (l.includes('twitter') && !v.startsWith('http')) return `https://x.com/${v.replace(/^@/, '')}`;
  return `https://${v}`;
}

/* ============= 11. 编辑弹窗 ============= */
function openEditor(tab = 'profile') {
  // 填入当前值
  document.getElementById('edit-name').value = state.data.profile.name || '';
  document.getElementById('edit-tagline').value = state.data.profile.tagline || '';
  document.getElementById('edit-bio').value = state.data.profile.bio || '';
  document.getElementById('edit-new-doing').value = '';
  document.getElementById('edit-new-contact-label').value = '';
  document.getElementById('edit-new-contact-value').value = '';

  renderAvatarPreview();
  renderEditDoings();
  renderEditJournals();
  renderEditContacts();
  switchTab(tab);
  openModal('edit-modal');
}
function closeEditor() { closeModal('edit-modal'); }

function switchTab(tab) {
  document.querySelectorAll('.edit-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.edit-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === tab));
}

/* ---------- 11.1 基础 Tab：字段自动保存（blur）---------- */
function bindProfileAutoSave() {
  document.getElementById('edit-name').addEventListener('input', e => {
    state.data.profile.name = e.target.value;
    saveLocal(); renderProfile();
  });
  document.getElementById('edit-tagline').addEventListener('input', e => {
    state.data.profile.tagline = e.target.value;
    saveLocal(); renderProfile();
  });
  document.getElementById('edit-bio').addEventListener('input', e => {
    state.data.profile.bio = e.target.value;
    saveLocal(); renderProfile();
  });
  // 头像上传
  document.getElementById('avatar-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast('图片太大（>5MB）', 'error');
    try {
      const dataURL = await compressImageToDataURL(file);
      state.data.profile.avatar = dataURL;
      saveLocal(); renderAvatar(); renderAvatarPreview();
      toast('头像已更新', 'success');
    } catch (err) {
      toast('图片处理失败', 'error');
    }
  });
  document.getElementById('avatar-reset').addEventListener('click', () => {
    state.data.profile.avatar = '';
    saveLocal(); renderAvatar(); renderAvatarPreview();
  });
}

/* ---------- 11.2 正在做 Tab ---------- */
function renderEditDoings() {
  const list = document.getElementById('edit-doings');
  list.innerHTML = '';
  if (!state.data.doings.length) {
    list.innerHTML = '<p class="form-hint" style="text-align:center; padding: 12px 0;">还没有内容，在下方添加第一项。</p>';
    return;
  }
  const sorted = [...state.data.doings].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  sorted.forEach(d => {
    const li = document.createElement('li');
    li.className = 'edit-list-item';
    li.innerHTML = `
      <span class="eli-grow eli-content-text">${escapeHTML(d.content)}</span>
      <button class="list-action-btn" data-act="up" data-id="${escapeHTML(d.id)}" title="上移">↑</button>
      <button class="list-action-btn" data-act="down" data-id="${escapeHTML(d.id)}" title="下移">↓</button>
      <button class="list-action-btn danger" data-act="del" data-id="${escapeHTML(d.id)}" title="删除">×</button>
    `;
    list.appendChild(li);
  });
}
function bindDoingsEvents() {
  document.getElementById('edit-add-doing').addEventListener('click', () => {
    const v = document.getElementById('edit-new-doing').value.trim();
    if (!v) return toast('请输入内容', 'error');
    state.data.doings.push({ id: uid('d'), content: v, sort_order: state.data.doings.length, visible: true });
    saveLocal(); renderDoings(); renderEditDoings();
    document.getElementById('edit-new-doing').value = '';
    toast('已添加', 'success');
  });
  document.getElementById('edit-new-doing').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('edit-add-doing').click();
  });
  document.getElementById('edit-doings').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const sorted = [...state.data.doings].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const idx = sorted.findIndex(d => d.id === id);
    if (idx < 0) return;
    if (btn.dataset.act === 'del') {
      if (!confirm('删除这一项？')) return;
      state.data.doings = state.data.doings.filter(x => x.id !== id);
      // 重新归一化 sort_order
      state.data.doings.forEach((x, i) => x.sort_order = i);
    } else if (btn.dataset.act === 'up' && idx > 0) {
      [sorted[idx - 1], sorted[idx]] = [sorted[idx], sorted[idx - 1]];
      sorted.forEach((x, i) => x.sort_order = i);
    } else if (btn.dataset.act === 'down' && idx < sorted.length - 1) {
      [sorted[idx + 1], sorted[idx]] = [sorted[idx], sorted[idx + 1]];
      sorted.forEach((x, i) => x.sort_order = i);
    }
    saveLocal(); renderDoings(); renderEditDoings();
  });
}

/* ---------- 11.3 感悟 Tab ---------- */
function renderEditJournals() {
  const list = document.getElementById('edit-journals');
  list.innerHTML = '';
  if (!state.data.journals.length) {
    list.innerHTML = '<p class="form-hint" style="text-align:center; padding: 12px 0;">还没有感悟，点上方按钮写下第一篇。</p>';
    return;
  }
  // 按日期倒序
  const sorted = [...state.data.journals].sort((a, b) => (a.date < b.date ? 1 : -1));
  sorted.forEach(j => {
    const li = document.createElement('li');
    li.className = 'edit-list-item edit-list-item--journal';
    li.dataset.id = j.id;
    li.innerHTML = `
      <div class="eli-row">
        <input type="date" class="eli-date" value="${escapeHTML(j.date)}" />
        <div class="eli-mood-picker">
          ${Object.keys(MOOD_COLORS).map(m => `
            <button type="button" class="eli-mood-pick ${m === j.mood ? 'active' : ''}" data-mood="${escapeHTML(m)}" title="${escapeHTML(m)}"></button>
          `).join('')}
        </div>
        <label class="eli-checkbox-line">
          <input type="checkbox" class="eli-public" ${j.is_public ? 'checked' : ''} />
          <span>公开</span>
        </label>
        <div class="eli-actions">
          <button class="list-action-btn danger" data-act="del" title="删除">×</button>
        </div>
      </div>
      <textarea class="eli-content-input" rows="2" maxlength="500" placeholder="写下你的感悟…">${escapeHTML(j.content || '')}</textarea>
    `;
    list.appendChild(li);
  });
}
function bindJournalsEvents() {
  document.getElementById('edit-add-today').addEventListener('click', () => {
    const today = todayStr();
    // 如果今天已有，跳到那条并 focus
    const existing = state.data.journals.find(x => x.date === today);
    if (existing) {
      switchTab('journals');
      const el = document.querySelector(`#edit-journals .edit-list-item[data-id="${existing.id}"] textarea`);
      if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      toast('今天已写过，继续编辑吧');
      return;
    }
    state.data.journals.unshift({
      id: uid('j'),
      date: today,
      mood: '平静',
      content: '',
      is_public: true,
    });
    saveLocal(); renderLatestJournal(); renderEditJournals();
    setTimeout(() => {
      const ta = document.querySelector('#edit-journals .edit-list-item:first-child textarea');
      if (ta) ta.focus();
    }, 60);
  });
  // 列表内事件委托
  document.getElementById('edit-journals').addEventListener('input', e => {
    const li = e.target.closest('.edit-list-item');
    if (!li) return;
    const id = li.dataset.id;
    const j = state.data.journals.find(x => x.id === id);
    if (!j) return;
    if (e.target.matches('.eli-date')) j.date = e.target.value;
    if (e.target.matches('.eli-content-input')) j.content = e.target.value;
    saveLocal(); renderLatestJournal();
  });
  document.getElementById('edit-journals').addEventListener('change', e => {
    const li = e.target.closest('.edit-list-item');
    if (!li) return;
    const id = li.dataset.id;
    const j = state.data.journals.find(x => x.id === id);
    if (!j) return;
    if (e.target.matches('.eli-public')) j.is_public = e.target.checked;
    saveLocal(); renderLatestJournal();
  });
  document.getElementById('edit-journals').addEventListener('click', e => {
    const moodBtn = e.target.closest('.eli-mood-pick');
    if (moodBtn) {
      const li = moodBtn.closest('.edit-list-item');
      const id = li.dataset.id;
      const j = state.data.journals.find(x => x.id === id);
      if (j) {
        j.mood = moodBtn.dataset.mood;
        li.querySelectorAll('.eli-mood-pick').forEach(b => b.classList.toggle('active', b === moodBtn));
        saveLocal(); renderLatestJournal();
      }
      return;
    }
    const delBtn = e.target.closest('[data-act="del"]');
    if (delBtn) {
      const li = delBtn.closest('.edit-list-item');
      const id = li.dataset.id;
      if (!confirm('删除这条感悟？')) return;
      state.data.journals = state.data.journals.filter(x => x.id !== id);
      saveLocal(); renderLatestJournal(); renderEditJournals();
      toast('已删除');
    }
  });
}

/* ---------- 11.4 联系方式 Tab ---------- */
function renderEditContacts() {
  const list = document.getElementById('edit-contacts');
  list.innerHTML = '';
  if (!state.data.contacts.length) {
    list.innerHTML = '<p class="form-hint" style="text-align:center; padding: 12px 0;">还没有联系方式，在下方添加第一项。</p>';
    return;
  }
  state.data.contacts.forEach(c => {
    const li = document.createElement('li');
    li.className = 'edit-list-item';
    li.innerHTML = `
      <span class="ci-icon" style="color: var(--accent-3); width: 16px; height: 16px; flex-shrink: 0;">${contactIconSVG(c.icon || guessIcon(c.label))}</span>
      <div class="eli-grow">
        <input type="text" class="eli-contact-label" value="${escapeHTML(c.label)}" maxlength="20" placeholder="类型" />
      </div>
      <div class="eli-grow" style="flex: 2">
        <input type="text" class="eli-contact-value" value="${escapeHTML(c.value)}" maxlength="80" placeholder="值" />
      </div>
      <button class="list-action-btn ${c.visible ? '' : 'vis-off'}" data-act="vis" data-id="${escapeHTML(c.id)}" title="切换可见性">${c.visible ? '◉' : '○'}</button>
      <button class="list-action-btn danger" data-act="del" data-id="${escapeHTML(c.id)}" title="删除">×</button>
    `;
    list.appendChild(li);
  });
}
function bindContactsEvents() {
  document.getElementById('edit-add-contact').addEventListener('click', () => {
    const label = document.getElementById('edit-new-contact-label').value.trim();
    const value = document.getElementById('edit-new-contact-value').value.trim();
    if (!label || !value) return toast('请填写完整', 'error');
    state.data.contacts.push({
      id: uid('c'), label, value, icon: guessIcon(label), visible: true,
    });
    saveLocal(); renderContacts(); renderEditContacts();
    document.getElementById('edit-new-contact-label').value = '';
    document.getElementById('edit-new-contact-value').value = '';
    toast('已添加', 'success');
  });
  // 列表内编辑
  document.getElementById('edit-contacts').addEventListener('input', e => {
    const li = e.target.closest('.edit-list-item');
    if (!li) return;
    const inputs = li.querySelectorAll('input');
    const labelVal = li.querySelector('.eli-contact-label').value;
    const valueVal = li.querySelector('.eli-contact-value').value;
    // 找到对应 contact：通过列表位置
    const idx = [...li.parentNode.children].indexOf(li);
    if (state.data.contacts[idx]) {
      state.data.contacts[idx].label = labelVal.trim();
      state.data.contacts[idx].value = valueVal.trim();
      state.data.contacts[idx].icon = guessIcon(labelVal);
      saveLocal(); renderContacts();
    }
  });
  document.getElementById('edit-contacts').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const li = btn.closest('.edit-list-item');
    const idx = [...li.parentNode.children].indexOf(li);
    const c = state.data.contacts[idx];
    if (!c) return;
    if (btn.dataset.act === 'vis') {
      c.visible = !c.visible;
      saveLocal(); renderContacts(); renderEditContacts();
    } else if (btn.dataset.act === 'del') {
      if (!confirm('删除这条联系方式？')) return;
      state.data.contacts.splice(idx, 1);
      saveLocal(); renderContacts(); renderEditContacts();
    }
  });
}

/* ---------- 11.5 数据 Tab ---------- */
function bindDataEvents() {
  // 3 个导出按钮：PNG / JPG / JSON
  document.querySelectorAll('.data-export-row [data-fmt]').forEach(btn => {
    btn.addEventListener('click', () => handleExport(btn.dataset.fmt));
  });
  document.getElementById('edit-import-file').addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('导入会覆盖当前所有数据，确定继续？')) {
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') throw new Error('格式错误');
      state.data = mergeDefaults(parsed);
      saveLocal(); renderAll(); renderEditDoings(); renderEditJournals(); renderEditContacts(); renderAvatarPreview();
      toast('导入成功', 'success');
    } catch (err) {
      toast('导入失败：' + err.message, 'error');
    }
    e.target.value = '';
  });
  document.getElementById('edit-clear').addEventListener('click', () => {
    if (!confirm('确定要清空所有数据吗？此操作不可恢复。')) return;
    if (!confirm('真的要清空？建议先导出备份。')) return;
    clearLocal();
    state.data = structuredClone(DEFAULT_DATA);
    saveLocal(); renderAll(); renderEditDoings(); renderEditJournals(); renderEditContacts(); renderAvatarPreview();
    toast('已清空', 'success');
  });
}

/* ============= 12. 数据导出 ============= */
/** 统一调度：fmt ∈ 'png' | 'jpg' | 'json' */
function handleExport(fmt) {
  if (fmt === 'json') exportJSON();
  else exportImage(fmt);  // 'png' 或 'jpg'
  // 关闭 footer 的弹窗（如果在显示）
  const menu = document.getElementById('export-menu');
  if (menu) menu.hidden = true;
}

function exportJSON() {
  const payload = {
    exported_at: new Date().toISOString(),
    profile: state.data.profile,
    doings: state.data.doings,
    journals: state.data.journals,
    contacts: state.data.contacts,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `geometric-white-backup-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast('已导出 JSON 备份', 'success');
}

/* ============= 12.5 图片导出（Canvas 绘制完整卡片）=============
 * 核心思路：用 getBoundingClientRect 读取真实 DOM 的位置和尺寸，
 * 这样导出的图片和浏览器中看到的卡片完全一致（视觉比例、字体、间距）。
 * 画布用 2x DPR 输出，保证 Retina 清晰。
 * ================================================================= */
async function exportImage(format) {
  toast('正在生成图片…');
  await new Promise(r => requestAnimationFrame(r));

  try {
    // 1. 预加载头像（若有）
    let avatarImg = null;
    if (state.data.profile.avatar) {
      try { avatarImg = await loadImage(state.data.profile.avatar); }
      catch (e) { console.warn('头像加载失败', e); }
    }

    // 2. 读取真实卡片的尺寸（关键：用浏览器算好的宽高，比例与预览一致）
    const card = document.getElementById('card');
    const cardRect = card.getBoundingClientRect();
    const cardW = cardRect.width;
    const cardH = cardRect.height;
    console.log(`[导出] 卡片测量：${Math.round(cardW)}×${Math.round(cardH)}`);

    // 兜底：如果高度异常（≤ 宽度），强制按内容估计一个最小高度
    const safeH = Math.max(cardH, cardW * 1.3);

    // ★ 关键：导出图片的高度裁到「footer 顶部分割线」之前，footer 是主人的
    //   编辑入口（"几何白 · 编辑 · 导出 · 短线点"），导出给访客看的图不应包含。
    //   必须先于 canvas 创建时算好——因为改 canvas.height 会清空画布。
    const footerElEarly = card.querySelector('.footer');
    let exportH;
    if (footerElEarly) {
      const fr = footerElEarly.getBoundingClientRect();
      // footer 顶部往上留 8px 呼吸距离；最矮不少于卡片宽度的 0.6 倍防止极矮内容
      exportH = Math.max(fr.top - cardRect.top - 8, cardW * 0.6);
    } else {
      exportH = safeH;
    }
    console.log(`[导出] 导出高度：${Math.round(exportH)}（原卡片 ${Math.round(cardH)}，裁掉 footer ≈ ${Math.round(cardH - exportH)}px）`);

    // 3. 创建 2x 画布（高度用 exportH，从源头不画 footer）
    const dpr = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cardW * dpr);
    canvas.height = Math.round(exportH * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // 4. 工具：把一个元素的位置转成「相对卡片左上角」
    const rel = (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left - cardRect.left,
        y: r.top - cardRect.top,
        w: r.width,
        h: r.height,
        cx: r.left - cardRect.left + r.width / 2,
        cy: r.top - cardRect.top + r.height / 2,
      };
    };
    // 读元素的 computed font → 拼成 canvas font 字符串
    const fontOf = (el) => {
      const s = window.getComputedStyle(el);
      return `${s.fontStyle} ${s.fontWeight} ${s.fontSize}/${s.lineHeight} ${s.fontFamily}`;
    };
    // 读 color
    const colorOf = (el, prop = 'color') => window.getComputedStyle(el)[prop];

    // ★ 5. 读取当前主题色（用于硬编码背景/边框/分隔线）
    const TC = getThemeColors();

    // 5. 画背景（卡片外区域 = 主题 --bg）
    ctx.fillStyle = TC.bg;
    ctx.fillRect(0, 0, cardW, exportH);

    // 6. 画卡片本身（圆角 + 边框）
    drawRoundedRect(ctx, 0, 0, cardW, exportH, 12);
    ctx.fillStyle = TC.bgSoft;
    ctx.fill();
    ctx.strokeStyle = TC.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    // 7. 头像
    const avatarEl = document.getElementById('avatar');
    const avatarP = rel(avatarEl);
    const avatarR = Math.min(avatarP.w, avatarP.h) / 2;
    drawAvatar(ctx, avatarP.cx, avatarP.cy, avatarR, avatarImg);

    // 8. 姓名 / 头衔 / 简介（按真实位置）
    const drawCenteredText = (el, color) => {
      const p = rel(el);
      ctx.font = fontOf(el);
      ctx.fillStyle = color || colorOf(el);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.textContent.trim(), p.cx, p.cy);
    };
    drawCenteredText(document.getElementById('field-name'));
    drawCenteredText(document.getElementById('field-tagline'));
    // bio 是段落，可能多行；用 wrapText 居中绘制
    {
      const bioEl = document.getElementById('field-bio');
      if (bioEl.textContent.trim()) {
        const p = rel(bioEl);
        const maxW = p.w;
        ctx.font = fontOf(bioEl);
        ctx.fillStyle = colorOf(bioEl);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const lines = wrapText(ctx, bioEl.textContent, maxW);
        const lineH = parseFloat(getComputedStyle(bioEl).lineHeight) || 26;
        const totalH = lines.length * lineH;
        let y = p.y + (p.h - totalH) / 2;
        lines.forEach(line => { ctx.fillText(line, p.cx, y); y += lineH; });
      }
    }

    // 9. 各个 section（border-top + 标题 + 内容）
    const drawSection = (sectionEl) => {
      const sp = rel(sectionEl);
      // 顶部分割线
      ctx.strokeStyle = TC.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y + 0.5);
      ctx.lineTo(sp.x + sp.w, sp.y + 0.5);
      ctx.stroke();

      // 标题
      const titleEl = sectionEl.querySelector('.section-title');
      if (titleEl) {
        const tp = rel(titleEl);
        ctx.font = fontOf(titleEl);
        ctx.fillStyle = colorOf(titleEl);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const text = titleEl.textContent.trim();
        const textW = ctx.measureText(text).width;
        // 两侧小线（CSS 中是 ::before/::after）
        const lineW = 24, gap = 14;
        const lineY = tp.cy;
        ctx.beginPath();
        ctx.moveTo(tp.cx - textW / 2 - gap - lineW, lineY);
        ctx.lineTo(tp.cx - textW / 2 - gap, lineY);
        ctx.moveTo(tp.cx + textW / 2 + gap, lineY);
        ctx.lineTo(tp.cx + textW / 2 + gap + lineW, lineY);
        ctx.stroke();
        ctx.fillText(text, tp.cx, lineY);
      }

      // 标签（正在做）
      if (sectionEl.classList.contains('doings')) {
        const tags = sectionEl.querySelectorAll('.tag');
        tags.forEach(t => {
          const p = rel(t);
          const r = p.h / 2;
          drawRoundedRect(ctx, p.x, p.y, p.w, p.h, r);
          ctx.fillStyle = TC.bgTile;
          ctx.fill();
          ctx.strokeStyle = TC.border;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.font = fontOf(t);
          ctx.fillStyle = colorOf(t);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.textContent.trim(), p.cx, p.cy);
        });
      }

      // 每日感悟卡片
      if (sectionEl.classList.contains('journal')) {
        const ljEl = sectionEl.querySelector('.latest-journal');
        if (ljEl) {
          const lp = rel(ljEl);
          // 背景框
          drawRoundedRect(ctx, lp.x, lp.y, lp.w, lp.h, 8);
          ctx.fillStyle = TC.bgTile;
          ctx.fill();
          ctx.strokeStyle = TC.border;
          ctx.lineWidth = 1;
          ctx.stroke();
          // meta
          const metaEl = ljEl.querySelector('.lj-meta');
          const moodEl = ljEl.querySelector('.lj-mood');
          if (metaEl && moodEl) {
            const mp = rel(moodEl);
            ctx.fillStyle = moodEl.style.background || '#C5B5A0';
            ctx.beginPath();
            ctx.arc(mp.cx, mp.cy, Math.min(mp.w, mp.h) / 2, 0, Math.PI * 2);
            ctx.fill();
            // meta 文本（去掉第一个心情点之后的全部内容）
            ctx.font = fontOf(metaEl);
            ctx.fillStyle = colorOf(metaEl);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const metaText = (metaEl.textContent || '').trim();
            ctx.fillText(metaText, mp.x + mp.w + 8, mp.cy);
          }
          // content
          const contentEl = ljEl.querySelector('.lj-content');
          if (contentEl && contentEl.textContent.trim()) {
            const cp = rel(contentEl);
            ctx.font = fontOf(contentEl);
            ctx.fillStyle = colorOf(contentEl);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            const lines = wrapText(ctx, contentEl.textContent, cp.w);
            const lineH = parseFloat(getComputedStyle(contentEl).lineHeight) || 25;
            let y = cp.y;
            lines.forEach(line => { ctx.fillText(line, cp.x, y); y += lineH; });
          }
          // 空状态（这里将留下你的时间痕迹）
          const emptyEl = ljEl.querySelector('.empty-hint');
          if (emptyEl && !contentEl) {
            const ep = rel(emptyEl);
            ctx.font = fontOf(emptyEl);
            ctx.fillStyle = colorOf(emptyEl);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(emptyEl.textContent.trim(), ep.cx, ep.cy);
          }
        }
      }

      // 联系方式 grid
      if (sectionEl.classList.contains('contacts')) {
        const items = sectionEl.querySelectorAll('.contact-item');
        items.forEach(item => {
          const p = rel(item);
          drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 8);
          ctx.fillStyle = TC.bgTile;
          ctx.fill();
          ctx.strokeStyle = TC.border;
          ctx.lineWidth = 1;
          ctx.stroke();
          // 图标：直接画 SVG path（使用 contactIconSVG 的 path data）
          const iconEl = item.querySelector('.ci-icon');
          if (iconEl) {
            const ip = rel(iconEl);
            const iconColor = colorOf(iconEl, 'color') || '#A5967C';
            // 从 <a> 的 data-id 找到对应 contact → 拿到 icon kind
            // 简单做法：直接从 a 的内部 svg 提取 path/rect
            const svg = iconEl.querySelector('svg');
            const kind = item.dataset.iconKind || guessIcon(item.querySelector('.ci-label')?.textContent || '');
            drawContactIcon(ctx, kind, ip.x, ip.y, ip.w, ip.h, iconColor);
          }
          // 文字
          const labelEl = item.querySelector('.ci-label');
          const valueEl = item.querySelector('.ci-value');
          if (labelEl) {
            const lp = rel(labelEl);
            ctx.font = fontOf(labelEl);
            ctx.fillStyle = colorOf(labelEl);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(labelEl.textContent.trim(), lp.x, lp.y);
          }
          if (valueEl) {
            const vp = rel(valueEl);
            ctx.font = fontOf(valueEl);
            ctx.fillStyle = colorOf(valueEl);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            const text = valueEl.textContent.trim();
            // 截断 + 省略号
            const maxW = vp.w;
            let display = text;
            if (ctx.measureText(display).width > maxW) {
              while (display && ctx.measureText(display + '…').width > maxW) {
                display = display.slice(0, -1);
              }
              if (display !== text) display += '…';
            }
            ctx.fillText(display, vp.x, vp.y);
          }
        });
      }
    };

    document.querySelectorAll('main.card .section').forEach(drawSection);

    // 10. ★ 不再绘制 footer：导出图只保留访客应看到的公开内容
    //     （footer 顶部分割线在 exportH 之外，画布从源头就不含它）

    // 11. 触发下载（toBlob + Blob URL，比 toDataURL 稳）
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const quality = format === 'png' ? undefined : 0.92;
    const ext = format === 'png' ? 'png' : 'jpg';

    await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) { toast('图片生成失败（blob 为空）', 'error'); resolve(); return; }
        const sizeKB = Math.round(blob.size / 1024);
        console.log(`[导出 v2] 卡片图片 ${sizeKB}KB，画布 ${canvas.width}×${canvas.height}（card 测量 ${Math.round(cardW)}×${Math.round(cardH)}，exportH=${Math.round(exportH)}，不含 footer）`);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `card-${todayStr()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        // 同时打开新标签作为备份（用户右键也能保存）
        try { window.open(url, '_blank'); } catch (e) { /* 忽略 */ }
        toast(`已导出 ${format.toUpperCase()} · ${canvas.width}×${canvas.height}（${sizeKB}KB）`, 'success');
        resolve();
      }, mime, quality);
    });
  } catch (err) {
    console.error('图片导出失败', err);
    toast('图片导出失败：' + err.message, 'error');
  }
}

/* ---- Canvas 绘制辅助函数 ---- */
/** 在 (x, y, w, h) 区域里画一个联系方式图标（24x24 viewBox） */
function drawContactIcon(ctx, kind, x, y, w, h, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1, w / 16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 把 24x24 viewBox 缩放到目标区域
  const scale = w / 24;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  switch (kind) {
    case 'mail': {
      // <rect x="3" y="5" width="18" height="14" rx="1"/>
      ctx.rect(3, 5, 18, 14);
      // <path d="M3 7l9 6 9-6"/>
      ctx.moveTo(3, 7); ctx.lineTo(12, 13); ctx.lineTo(21, 7);
      ctx.stroke();
      break;
    }
    case 'wechat': {
      // 简化为两个交叠的圆 + 内部小点
      ctx.arc(8.5, 10, 4.5, 0, Math.PI * 2);
      ctx.moveTo(15.5, 14); ctx.arc(15.5, 14, 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(7, 9, 0.9, 0, Math.PI * 2);
      ctx.arc(10.5, 9, 0.9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'github': {
      // 简化的 GitHub 圆
      ctx.arc(12, 12, 9, 0, Math.PI * 2);
      ctx.stroke();
      // 内部小折线表示分支
      ctx.beginPath();
      ctx.moveTo(9, 18); ctx.lineTo(9, 21);
      ctx.moveTo(15, 18); ctx.lineTo(15, 21);
      ctx.stroke();
      break;
    }
    case 'twitter': {
      // X 形
      ctx.moveTo(4, 4); ctx.lineTo(20, 20);
      ctx.moveTo(20, 4); ctx.lineTo(4, 20);
      ctx.stroke();
      break;
    }
    case 'instagram': {
      // 圆角方 + 内圆
      ctx.rect(3, 3, 18, 18);
      ctx.stroke();
      ctx.arc(12, 12, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(17, 7, 0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'telegram': {
      // 纸飞机
      ctx.moveTo(3, 12); ctx.lineTo(21, 5);
      ctx.lineTo(11, 21); ctx.lineTo(11, 14);
      ctx.lineTo(3, 12);
      ctx.stroke();
      break;
    }
    case 'phone': {
      // 听筒
      ctx.moveTo(5, 4); ctx.lineTo(9, 4); ctx.lineTo(11, 9); ctx.lineTo(8, 11);
      ctx.quadraticCurveTo(10, 16, 14, 18); ctx.lineTo(16, 15); ctx.lineTo(21, 17);
      ctx.lineTo(21, 21); ctx.quadraticCurveTo(20, 22, 18, 21);
      ctx.quadraticCurveTo(3, 6, 4, 4);
      ctx.quadraticCurveTo(3, 3, 5, 4);
      ctx.stroke();
      break;
    }
    case 'globe': {
      ctx.arc(12, 12, 9, 0, Math.PI * 2);
      ctx.moveTo(3, 12); ctx.lineTo(21, 12);
      ctx.moveTo(12, 3); ctx.quadraticCurveTo(7, 12, 12, 21);
      ctx.moveTo(12, 3); ctx.quadraticCurveTo(17, 12, 12, 21);
      ctx.stroke();
      break;
    }
    case 'link':
    default: {
      // 链子（两个连环）
      ctx.moveTo(10, 14); ctx.arc(8, 16, 2.5, 0, Math.PI * 2);
      ctx.moveTo(14, 10); ctx.arc(16, 8, 2.5, 0, Math.PI * 2);
      ctx.moveTo(13, 11); ctx.lineTo(11, 13);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
function wrapText(ctx, text, maxWidth) {
  if (!text) return [];
  const lines = [];
  let current = '';
  for (const ch of text) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}
function drawDivider(ctx, y, W) {
  ctx.strokeStyle = 'rgba(180, 170, 150, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, y); ctx.lineTo(W - 60, y);
  ctx.stroke();
}
function drawSectionTitle(ctx, text, y, W) {
  ctx.save();
  ctx.fillStyle = '#8A857C';
  ctx.font = '400 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textW = ctx.measureText(text).width;
  const lineW = 24, gap = 14;
  const lineY = y + 6;
  ctx.strokeStyle = 'rgba(180, 170, 150, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - textW / 2 - gap - lineW, lineY);
  ctx.lineTo(W / 2 - textW / 2 - gap, lineY);
  ctx.moveTo(W / 2 + textW / 2 + gap, lineY);
  ctx.lineTo(W / 2 + textW / 2 + gap + lineW, lineY);
  ctx.stroke();
  ctx.fillText(text, W / 2, y + 4);
  ctx.restore();
}
function drawAvatar(ctx, cx, cy, r, img) {
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const ratio = Math.max(r * 2 / img.width, r * 2 / img.height);
    const w = img.width * ratio, h = img.height * ratio;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
  } else {
    // 几何抽象头像
    ctx.strokeStyle = '#C5B5A0';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#D6CDBE';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#A5967C';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.1, 0, Math.PI * 2); ctx.fill();
    const ll = r * 0.18;
    ctx.strokeStyle = '#C5B5A0';
    ctx.lineWidth = 0.8;
    [[cx - r - ll, cy, cx - r, cy], [cx + r, cy, cx + r + ll, cy],
     [cx, cy - r - ll, cx, cy - r], [cx, cy + r, cx, cy + r + ll]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });
  }
}
function drawTagPills(ctx, tags, y, maxW, centerX) {
  ctx.save();
  ctx.font = '300 13px "PingFang SC", "Microsoft YaHei", sans-serif';
  const padX = 14, gap = 10, h = 28;
  let row = [], rowW = 0, currentY = y;
  const drawRow = (items, rowY) => {
    const totalW = items.reduce((s, x) => s + x.w, 0) + gap * (items.length - 1);
    let x = centerX - totalW / 2;
    items.forEach(item => {
      drawRoundedRect(ctx, x, rowY, item.w, h, h / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 170, 150, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#5F5A53';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, x + item.w / 2, rowY + h / 2);
      x += item.w + gap;
    });
  };
  tags.forEach(tag => {
    const w = ctx.measureText(tag).width + padX * 2;
    if (rowW + w + (row.length > 0 ? gap : 0) > maxW && row.length > 0) {
      drawRow(row, currentY);
      currentY += h + gap;
      row = []; rowW = 0;
    }
    row.push({ text: tag, w });
    rowW += w + (row.length > 1 ? gap : 0);
  });
  if (row.length) { drawRow(row, currentY); currentY += h; }
  ctx.restore();
  return currentY;
}
function computeTagPillsHeight(ctx, tags, y, maxW) {
  const padX = 14, gap = 10, h = 28;
  let row = [], rowW = 0, currentY = y;
  tags.forEach(tag => {
    const w = ctx.measureText(tag).width + padX * 2;
    if (rowW + w + (row.length > 0 ? gap : 0) > maxW && row.length > 0) {
      currentY += h + gap;
      row = []; rowW = 0;
    }
    row.push({ text: tag, w });
    rowW += w + (row.length > 1 ? gap : 0);
  });
  if (row.length) currentY += h;
  return currentY;
}
function drawJournalCard(ctx, j, y, maxW, W) {
  ctx.save();
  const padX = 18, padY = 16;
  // 用逻辑宽度 W（不是像素宽度 ctx.canvas.width）做居中计算
  const cardX = (W / 2) - maxW / 2;
  const innerW = maxW - padX * 2;
  ctx.font = '300 14px "PingFang SC", "Microsoft YaHei", sans-serif';
  const contentLines = wrapText(ctx, j.content || '', innerW);
  const cardH = padY * 2 + 18 + contentLines.length * 26;
  // 背景
  drawRoundedRect(ctx, cardX, y, maxW, cardH, 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 170, 150, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // 心情点
  const color = MOOD_COLORS[j.mood] || '#C5B5A0';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cardX + padX + 4, y + padY + 9, 4, 0, Math.PI * 2);
  ctx.fill();
  // 元信息
  ctx.fillStyle = '#8A857C';
  ctx.font = '300 12px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const meta = `${(j.date || '').replace(/-/g, ' · ')} · ${j.mood || ''}`;
  ctx.fillText(meta, cardX + padX + 16, y + padY + 4);
  // 内容
  ctx.fillStyle = '#3E3A35';
  ctx.font = '300 14px "PingFang SC", "Microsoft YaHei", sans-serif';
  let cy = y + padY + 24;
  contentLines.forEach(line => { ctx.fillText(line, cardX + padX, cy); cy += 26; });
  ctx.restore();
  return y + cardH;
}
function drawContactsGrid(ctx, contacts, y, maxW, W) {
  ctx.save();
  const colGap = 10;
  const colW = (maxW - colGap) / 2;
  const itemH = 50;
  const itemPadX = 14;
  // 用逻辑宽度 W（不是像素宽度 ctx.canvas.width）做居中计算
  const startX = (W / 2) - maxW / 2;
  let currentY = y, col = 0;
  contacts.forEach(c => {
    const x = startX + col * (colW + colGap);
    drawRoundedRect(ctx, x, currentY, colW, itemH, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 170, 150, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#8A857C';
    ctx.font = '300 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.label || '', x + itemPadX, currentY + 8);
    ctx.fillStyle = '#3E3A35';
    ctx.font = '300 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    let val = c.value || '';
    const maxValW = colW - itemPadX * 2;
    while (val && ctx.measureText(val + '…').width > maxValW) val = val.slice(0, -1);
    if (val !== (c.value || '')) val += '…';
    ctx.fillText(val, x + itemPadX, currentY + 26);
    col++;
    if (col >= 2) { col = 0; currentY += itemH + colGap; }
  });
  if (col !== 0) currentY += itemH + colGap;
  ctx.restore();
  return currentY;
}

/** 预计算图片布局；只用量文本的 ctx，不真正画 */
function computeImageLayout() {
  const W = 800;
  const cardX = 40, cardY = 40, cardW = W - 80;
  const cardInnerW = cardW - 60;
  const dummy = document.createElement('canvas').getContext('2d');

  let y = cardY + 50;
  // 头像
  const afterAvatar = y + 100 + 30;
  y = afterAvatar;
  // 姓名
  y += 38;
  if (state.data.profile.tagline) y += 22;
  if (state.data.profile.bio) {
    y += 14;
    dummy.font = '300 14px "PingFang SC", "Microsoft YaHei", sans-serif';
    y += wrapText(dummy, state.data.profile.bio, 380).length * 26;
  }
  y += 28;
  if (state.data.doings.length) {
    y += 30 + 32;
    dummy.font = '300 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    y = computeTagPillsHeight(dummy, state.data.doings.map(d => d.content), y, cardInnerW);
    y += 18;
  }
  const publics = state.data.journals.filter(j => j.is_public);
  if (publics[0]) {
    y += 30 + 32;
    dummy.font = '300 14px "PingFang SC", "Microsoft YaHei", sans-serif';
    const lines = wrapText(dummy, publics[0].content || '', cardInnerW - 36);
    y += 16 * 2 + 18 + lines.length * 26;
    y += 18;
  }
  const visibleContacts = state.data.contacts.filter(c => c.visible);
  if (visibleContacts.length) {
    y += 30 + 32;
    const rows = Math.ceil(visibleContacts.length / 2);
    y += rows * 50 + (rows - 1) * 10;
    y += 18;
  }
  y += 6 + 18 + 20; // footer 文本 + 卡片底 padding

  return { cardX, cardY, cardW, cardInnerW, cardH: y - cardY, finalH: y + 40, finalY: y, afterAvatar };
}

/* ============= 12.6 导出菜单 ============= */
function showExportMenu() {
  const menu = document.getElementById('export-menu');
  const trigger = document.getElementById('export-trigger');
  if (!menu || !trigger) return;
  // 定位：在触发器上方居中
  const rect = trigger.getBoundingClientRect();
  menu.style.position = 'fixed';
  menu.style.left = (rect.left + rect.width / 2) + 'px';
  menu.style.top = (rect.top - 6) + 'px';
  menu.style.transform = 'translate(-50%, -100%)';
  menu.hidden = false;
}
function hideExportMenu() {
  const menu = document.getElementById('export-menu');
  if (menu) menu.hidden = true;
}
function bindExportMenu() {
  const trigger = document.getElementById('export-trigger');
  const menu = document.getElementById('export-menu');
  if (!trigger || !menu) return;
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu.hidden) showExportMenu();
    else hideExportMenu();
  });
  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fmt]');
    if (!btn) return;
    e.stopPropagation();
    handleExport(btn.dataset.fmt);
  });
  document.addEventListener('click', (e) => {
    if (menu.hidden) return;
    if (!e.target.closest('#export-menu') && !e.target.closest('#export-trigger')) {
      hideExportMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideExportMenu();
  });
  // 滚动/缩放时关闭
  window.addEventListener('resize', hideExportMenu);
  window.addEventListener('scroll', hideExportMenu, true);
}

/* ============= 13. 螺旋时间轴 Canvas（完整保留）============= */
const Spiral = (() => {
  let canvas, ctx, dpr;
  const view = { scale: 1, tx: 0, ty: 0, dragging: false, lx: 0, ly: 0 };
  const cache = { dots: [], W: 0, H: 0 };

  function resize() {
    if (!canvas) return;
    dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 阿基米德螺旋：r(θ) = a + b·θ；journals[0] 是最新一条（中心）
  function spiralPoint(i) {
    const step = 0.45;
    const b = 1.8;
    const a = 8;
    const theta = i * step;
    const r = a + b * theta;
    return { r, theta };
  }

  function draw(journals) {
    if (!canvas) return;
    resize();
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2 + view.tx;
    const cy = H / 2 + view.ty;
    const n = journals.length;
    const s = view.scale;

    // ---------- 画螺旋线 ----------
    const lineTurns = Math.max(n, 8);
    const totalTheta = lineTurns * 2 * Math.PI;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.strokeStyle = 'rgba(180, 160, 140, 0.4)';
    ctx.lineWidth = 1 / s;
    ctx.setLineDash([4 / s, 4 / s]);
    ctx.beginPath();
    let first = true;
    for (let t = 0; t <= totalTheta; t += 0.04) {
      const r = 8 + 1.8 * t;
      const x = r * Math.cos(t);
      const y = r * Math.sin(t);
      if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 生长提示（< 3 条时）
    if (n < 3) {
      ctx.strokeStyle = 'rgba(180, 160, 140, 0.22)';
      ctx.setLineDash([2 / s, 8 / s]);
      ctx.beginPath();
      const startT = n * 0.45;
      first = true;
      for (let t = startT; t <= totalTheta; t += 0.04) {
        const r = 8 + 1.8 * t;
        const x = r * Math.cos(t);
        const y = r * Math.sin(t);
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // ---------- 画数据点 ----------
    for (let i = 0; i < n; i++) {
      const j = journals[i];
      const { r, theta } = spiralPoint(i);
      const x = cx + r * s * Math.cos(theta);
      const y = cy + r * s * Math.sin(theta);
      const color = MOOD_COLORS[j.mood] || '#C5B5A0';

      if (i === 0) {
        // 最新一条：光晕 + 描边
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 14 * s);
        glow.addColorStop(0, color + 'AA');
        glow.addColorStop(1, color + '00');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 14 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 3.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 命中测试缓存
    cache.dots = journals.map((j, i) => {
      const { r, theta } = spiralPoint(i);
      return {
        id: j.id, x: cx + r * s * Math.cos(theta), y: cy + r * s * Math.sin(theta), r: 8 * s, j,
      };
    });
    cache.W = W; cache.H = H;
  }

  function findDot(mx, my) {
    for (let i = cache.dots.length - 1; i >= 0; i--) {
      const d = cache.dots[i];
      const dx = mx - d.x, dy = my - d.y;
      if (dx * dx + dy * dy <= d.r * d.r) return d;
    }
    return null;
  }

  function bindEvents() {
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (view.dragging) {
        view.tx += (e.clientX - view.lx);
        view.ty += (e.clientY - view.ly);
        view.lx = e.clientX; view.ly = e.clientY;
        draw(state.data.journals);
        return;
      }
      const hit = findDot(mx, my);
      const tip = document.getElementById('spiral-tooltip');
      if (hit) {
        const j = hit.j;
        tip.innerHTML = `
          <div class="tt-meta">
            <span class="tt-mood" style="background:${MOOD_COLORS[j.mood] || '#C5B5A0'}"></span>
            <span>${escapeHTML(formatDate(j.date))} · ${escapeHTML(j.mood || '')} ${MOOD_EMOJI[j.mood] || ''}</span>
          </div>
          <div class="tt-content">${escapeHTML(j.content || '')}</div>
        `;
        tip.hidden = false;
        const tipRect = tip.getBoundingClientRect();
        let tx = hit.x + 14;
        let ty = hit.y - tipRect.height / 2;
        if (tx + tipRect.width > cache.W - 8) tx = hit.x - tipRect.width - 14;
        if (ty < 8) ty = 8;
        if (ty + tipRect.height > cache.H - 8) ty = cache.H - tipRect.height - 8;
        tip.style.left = tx + 'px';
        tip.style.top = ty + 'px';
        canvas.style.cursor = 'pointer';
      } else {
        tip.hidden = true;
        canvas.style.cursor = view.dragging ? 'grabbing' : 'grab';
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      view.dragging = true;
      view.lx = e.clientX; view.ly = e.clientY;
    });
    window.addEventListener('mouseup', () => { view.dragging = false; });
    canvas.addEventListener('mouseleave', () => {
      document.getElementById('spiral-tooltip').hidden = true;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const newScale = Math.min(4, Math.max(0.4, view.scale * factor));
      const k = newScale / view.scale;
      view.tx = mx - (mx - view.tx) * k;
      view.ty = my - (my - view.ty) * k;
      view.scale = newScale;
      draw(state.data.journals);
    }, { passive: false });

    let pinch = null;
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        view.dragging = true;
        view.lx = e.touches[0].clientX;
        view.ly = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        pinch = { d: touchDist(e.touches), scale: view.scale };
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && view.dragging) {
        view.tx += (e.touches[0].clientX - view.lx);
        view.ty += (e.touches[0].clientY - view.ly);
        view.lx = e.touches[0].clientX;
        view.ly = e.touches[0].clientY;
        draw(state.data.journals);
      } else if (e.touches.length === 2 && pinch) {
        const d = touchDist(e.touches);
        view.scale = Math.min(4, Math.max(0.4, pinch.scale * (d / pinch.d)));
        draw(state.data.journals);
      }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { view.dragging = false; pinch = null; });
  }
  function touchDist(t) {
    return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  }

  function init() {
    canvas = document.getElementById('spiral-canvas');
    ctx = canvas.getContext('2d');
    bindEvents();
    window.addEventListener('resize', () => draw(state.data.journals));
  }
  function recenterToLatest() {
    view.scale = 1.2;
    view.tx = 0; view.ty = 0;
  }

  return { init, draw, recenterToLatest };
})();

function openSpiral() {
  openModal('spiral-modal');
  Spiral.recenterToLatest();
  Spiral.draw(state.data.journals);
}

/* ============= 14. 事件绑定 ============= */
function bindEvents() {
  // 公开卡片上的入口
  document.getElementById('open-editor').addEventListener('click', () => openEditor('profile'));
  document.getElementById('open-spiral').addEventListener('click', openSpiral);
  document.getElementById('close-spiral').addEventListener('click', () => closeModal('spiral-modal'));
  document.querySelector('#spiral-modal .modal-mask').addEventListener('click', () => closeModal('spiral-modal'));

  // 隐藏入口 1：底部细线连点 3 次
  const trigger = document.getElementById('edit-trigger');
  let clickTimes = [];
  trigger.addEventListener('click', () => {
    const now = Date.now();
    clickTimes = clickTimes.filter(t => now - t < 1200);
    clickTimes.push(now);
    if (clickTimes.length >= 3) {
      clickTimes = [];
      openEditor();
    }
  });

  // 隐藏入口 2：长按头像 2 秒
  const avatar = document.getElementById('avatar');
  let pressTimer = null;
  const startPress = () => { pressTimer = setTimeout(() => { pressTimer = null; openEditor(); }, 2000); };
  const cancelPress = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
  avatar.addEventListener('mousedown', startPress);
  avatar.addEventListener('touchstart', startPress, { passive: true });
  avatar.addEventListener('mouseup', cancelPress);
  avatar.addEventListener('mouseleave', cancelPress);
  avatar.addEventListener('touchend', cancelPress);

  // 编辑弹窗
  document.getElementById('edit-close').addEventListener('click', closeEditor);
  document.querySelectorAll('.edit-tab').forEach(b => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });

  // 弹窗遮罩关闭
  document.querySelectorAll('.modal .modal-mask').forEach(m => {
    m.addEventListener('click', () => m.closest('.modal').hidden = true);
  });

  // ESC 关闭
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal:not([hidden])').forEach(m => m.hidden = true);
    }
  });

  // 各 Tab 内部事件
  bindProfileAutoSave();
  bindDoingsEvents();
  bindJournalsEvents();
  bindContactsEvents();
  bindDataEvents();

  // 导出菜单（footer 触发）
  bindExportMenu();
}

/* ============= 15. 启动 ============= */
function bootstrap() {
  loadLocal();
  loadStyle();
  bindEvents();
  bindStyleSwitcher();
  Spiral.init();
  renderAll();
  // 拍立得主题用：把卡片 data-date 设为今天（CSS ::after 通过 attr() 读它）
  const card = document.getElementById('card');
  if (card) card.setAttribute('data-date', todayStr().replace(/-/g, ' . '));
}

document.addEventListener('DOMContentLoaded', bootstrap);

/* ============= 16. 风格切换器 ============= */
function loadStyle() {
  try {
    const saved = localStorage.getItem(STYLE_KEY);
    if (saved && THEMES.some(t => t.id === saved)) {
      currentStyle = saved;
    }
  } catch (e) { /* 忽略 */ }
  applyStyle(currentStyle, /*persist*/ false);
}

function saveStyle() {
  try { localStorage.setItem(STYLE_KEY, currentStyle); } catch (e) { /* 忽略 */ }
}

/**
 * 把主题应用到 <body> 的 class 上。
 * CSS 变量会自动级联到所有子元素。
 */
function applyStyle(styleId, persist = true) {
  const theme = THEMES.find(t => t.id === styleId) || THEMES[0];
  currentStyle = theme.id;

  // 移除所有 .theme-* class
  document.body.classList.remove(...THEMES.map(t => 'theme-' + t.id));
  // 应用新主题
  document.body.classList.add('theme-' + theme.id);

  // 更新切换器 UI
  const dot = document.getElementById('ss-dot');
  const name = document.getElementById('ss-name');
  if (dot) dot.style.background = theme.dot;
  if (name) name.textContent = theme.name;

  // 更新下拉选中态
  document.querySelectorAll('.ss-option').forEach(li => {
    li.classList.toggle('active', li.dataset.style === theme.id);
  });

  if (persist) {
    saveStyle();
    toast(`已切换到「${theme.name}」`, 'success');
  }
}

function bindStyleSwitcher() {
  const trigger = document.getElementById('ss-trigger');
  const menu = document.getElementById('ss-menu');
  if (!trigger || !menu) return;

  // 点击触发器：展开/收起
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !menu.hidden;
    menu.hidden = isOpen;
    trigger.setAttribute('aria-expanded', String(!isOpen));
  });

  // 点击选项：切换 + 收起
  menu.addEventListener('click', (e) => {
    const li = e.target.closest('.ss-option');
    if (!li) return;
    const id = li.dataset.style;
    if (id && id !== currentStyle) {
      applyStyle(id);
    }
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  });

  // 点击外部：收起
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !e.target.closest('.style-switcher')) {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
  });

  // Esc 键：收起
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
  });
}

/**
 * 读取当前主题色（用于 Canvas 导出图片）
 * 从 body 的 computedStyle 反查 CSS 变量，输出具体色值字符串。
 */
function getThemeColors() {
  const cs = getComputedStyle(document.body);
  const get = (varName, fallback) => (cs.getPropertyValue(varName).trim() || fallback);
  return {
    bg:         get('--bg', '#F9F6F0'),
    bgSoft:     get('--bg-soft', '#FBF8F2'),
    text:       get('--text', '#3E3A35'),
    textSoft:   get('--text-soft', '#5F5A53'),
    textFaint:  get('--text-faint', '#8A857C'),
    accent:     get('--accent', '#C5B5A0'),
    accent2:    get('--accent-2', '#D6CDBE'),
    accent3:    get('--accent-3', '#A5967C'),
    border:     get('--border', 'rgba(180, 170, 150, 0.3)'),
    bgTile:     get('--bg-tile', 'rgba(255, 255, 255, 0.5)'),
    fontDisplay: get('--font-display', 'sans-serif'),
  };
}
