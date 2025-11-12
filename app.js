// INSS Portal Redesign — Gestão de Documentos (CRUD) com IndexedDB
// PT-PT

(function () {
  'use strict';

  // ---------- Utilitários ----------
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const fmtBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024; const sizes = ['B', 'KB', 'MB', 'GB', 'TB']; const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };
  const fmtDate = (ts) => new Date(ts).toLocaleString('pt-PT');

  // ---------- IndexedDB ----------
  const DB_NAME = 'inssDocsDB';
  const STORE = 'docs';
  const DB_VERSION = 1;

  let dbPromise;

  function openDB() {
    if (!('indexedDB' in window)) {
      alert('O seu navegador não suporta IndexedDB. Tente em Chrome/Firefox/Edge.');
      throw new Error('IndexedDB not supported');
    }
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt');
          store.createIndex('name', 'name');
          store.createIndex('size', 'size');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function db() {
    if (!dbPromise) dbPromise = openDB();
    return dbPromise;
  }

  async function addDoc(doc) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).add(doc);
    });
  }

  async function getAllDocs() {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function updateDoc(doc) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).put(doc);
    });
  }

  async function deleteDoc(id) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).delete(id);
    });
  }

  // ---------- Estado e UI ----------
  const state = {
    docs: [],
    search: '',
    sort: 'createdAt_desc'
  };

  const tbody = $('#docsTbody');
  const searchInput = $('#searchInput');
  const sortSelect = $('#sortSelect');
  const uploadForm = $('#uploadForm');
  const fileInput = $('#fileInput');
  const fileTags = $('#fileTags');

  const editDialog = $('#editDialog');
  const editId = $('#editId');
  const editName = $('#editName');
  const editTags = $('#editTags');
  const editReplace = $('#editReplace');

  const previewDialog = $('#previewDialog');
  const previewBody = $('#previewBody');
  const previewTitle = $('#previewTitle');
  const closePreview = $('#closePreview');
  const downloadLink = $('#downloadLink');

  function computeTagsStr(tags) {
    return (tags || []).filter(Boolean).map(t => t.trim()).filter(Boolean).join(', ');
  }

  function filterAndSort(docs) {
    const s = state.search.toLowerCase().trim();
    let arr = docs.filter(d => {
      if (!s) return true;
      const inName = d.name.toLowerCase().includes(s);
      const inTags = (d.tags || []).some(tag => String(tag).toLowerCase().includes(s));
      return inName || inTags;
    });

    const [key, dir] = state.sort.split('_'); // e.g., size_desc
    const mult = dir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      let va = a[key], vb = b[key];
      if (key === 'name') {
        va = va.toLowerCase(); vb = vb.toLowerCase();
        if (va < vb) return -1 * mult;
        if (va > vb) return  1 * mult;
        return 0;
      }
      return (va - vb) * mult;
    });
    return arr;
  }

  function render() {
    tbody.setAttribute('aria-busy', 'true');
    tbody.innerHTML = '';

    const rows = filterAndSort(state.docs).map(d => {
      const tr = document.createElement('tr');
      const tagsStr = computeTagsStr(d.tags);

      tr.innerHTML = `
        <td>${escapeHtml(d.name)}</td>
        <td>${
          tagsStr ? tagsStr.split(',').map(t => `<span class="tag">${escapeHtml(t.trim())}</span>`).join(' ') : '<span class="muted">—</span>'
        }</td>
        <td>${d.type || '—'}</td>
        <td>${fmtBytes(d.size || 0)}</td>
        <td>${fmtDate(d.createdAt)}</td>
        <td>
          <div class="action-bar">
            <button class="btn-secondary" data-action="preview" data-id="${d.id}">Pré-visualizar</button>
            <button class="btn-secondary" data-action="edit" data-id="${d.id}">Editar</button>
            <button class="btn-secondary" data-action="download" data-id="${d.id}">Transferir</button>
            <button class="btn-secondary" data-action="delete" data-id="${d.id}" style="border-color: rgba(239,68,68,.5); color:#fecaca;">Apagar</button>
          </div>
        </td>
      `;
      return tr;
    });

    rows.forEach(r => tbody.appendChild(r));
    tbody.setAttribute('aria-busy', 'false');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
  }

  // ---------- Handlers ----------
  uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = fileInput.files[0];
    if (!file) return;

    const id = crypto.randomUUID();
    const tags = fileTags.value.split(',').map(t => t.trim()).filter(Boolean);

    const doc = {
      id,
      name: file.name,
      type: file.type,
      size: file.size,
      tags,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      blob: file
    };

    await addDoc(doc);
    state.docs.push(doc);
    fileInput.value = '';
    fileTags.value = '';
    render();
  });

  tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const action = btn.getAttribute('data-action');
    const doc = state.docs.find(d => d.id === id);
    if (!doc) return;

    if (action === 'delete') {
      const ok = confirm(`Tem a certeza que pretende apagar "${doc.name}"?`);
      if (!ok) return;
      await deleteDoc(id);
      state.docs = state.docs.filter(d => d.id !== id);
      render();
    }

    if (action === 'edit') {
      editId.value = doc.id;
      editName.value = doc.name;
      editTags.value = computeTagsStr(doc.tags);
      editReplace.value = '';
      editDialog.showModal();
    }

    if (action === 'preview') {
      showPreview(doc);
    }

    if (action === 'download') {
      const url = URL.createObjectURL(doc.blob);
      const a = document.createElement('a');
      a.href = url; a.download = doc.name;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      a.remove();
    }
  });

  editDialog.addEventListener('close', async () => {
    if (editDialog.returnValue !== 'confirm') return;
    const id = editId.value;
    const doc = state.docs.find(d => d.id === id);
    if (!doc) return;
    doc.name = editName.value.trim() || doc.name;
    doc.tags = editTags.value.split(',').map(t => t.trim()).filter(Boolean);
    if (editReplace.files[0]) {
      const f = editReplace.files[0];
      doc.blob = f;
      doc.type = f.type;
      doc.size = f.size;
      doc.updatedAt = Date.now();
    } else {
      doc.updatedAt = Date.now();
    }
    await updateDoc(doc);
    render();
  });

  searchInput.addEventListener('input', () => {
    state.search = searchInput.value || '';
    render();
  });

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    render();
  });

  closePreview.addEventListener('click', () => previewDialog.close());

  function showPreview(doc) {
    previewTitle.textContent = doc.name;
    previewBody.innerHTML = '';
    const url = URL.createObjectURL(doc.blob);
    downloadLink.href = url;
    downloadLink.download = doc.name;

    if (doc.type?.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = doc.name;
      previewBody.appendChild(img);
    } else {
      const iframe = document.createElement('iframe');
      iframe.src = url;
      previewBody.appendChild(iframe);
    }
    previewDialog.showModal();
  }

  // ---------- Boot ----------
  (async function init() {
    state.docs = await getAllDocs();
    render();
  })();

})();
