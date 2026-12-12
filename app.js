/* AM Store — app logic (vanilla, offline-first) */
(function () {
  'use strict';

  var STORE_KEY = 'amstore.products.v1';
  var WA_NUMBER = '212706682004';
  var state = { products: [], admin: false, currentId: null, size: null, editingId: null, photo: '' };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- storage ---------- */
  function clone(a) { return JSON.parse(JSON.stringify(a)); }

  function loadProducts() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (Array.isArray(p)) return p;
      }
    } catch (e) { /* storage blocked: fall back to defaults */ }
    return clone(DEFAULT_PRODUCTS);
  }

  function saveProducts() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state.products));
      return true;
    } catch (e) {
      toast('ما قدرناش نخزنو: الصور واقيلا كبار بزاف. جرب صورة أصغر.');
      return false;
    }
  }

  function isDirty() {
    try { return !!localStorage.getItem(STORE_KEY); } catch (e) { return false; }
  }

  /* ---------- helpers ---------- */
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function priceText(p) {
    return p.price ? '<b>' + esc(p.price) + '</b> د.م.' : 'الثمن لاحقاً';
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ---------- render grid ---------- */
  function render() {
    var grid = $('grid');
    var empty = $('emptyMsg');
    grid.innerHTML = '';

    if (!state.products.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    state.products.forEach(function (p) {
      var card = document.createElement('div');
      card.className = 'am-card';

      var main = document.createElement('button');
      main.type = 'button';
      main.className = 'am-card-main';
      main.style.cssText = 'all:unset;display:flex;flex-direction:column;cursor:pointer';
      main.setAttribute('aria-label', p.name);

      var thumb = '<div class="am-thumb">' +
        (p.photo ? '<img src="' + p.photo + '" alt="' + esc(p.name) + '" loading="lazy">'
                 : '<span class="am-thumb-empty">صورة</span>') +
        '<span class="am-badges">' +
          (p.placeholder ? '<span class="am-badge">نموذج</span>' : '') +
          (p.available === false ? '<span class="am-badge am-badge-off">ما كاينش</span>' : '') +
        '</span></div>';

      var body = '<div class="am-card-body">' +
        '<span class="am-card-name">' + esc(p.name) + '</span>' +
        '<span class="am-card-price">' + priceText(p) + '</span>' +
        '</div>';

      main.innerHTML = thumb + body;
      main.addEventListener('click', function () { openSheet(p.id); });
      card.appendChild(main);

      if (state.admin) {
        var edit = document.createElement('div');
        edit.className = 'am-card-edit';
        var b1 = document.createElement('button');
        b1.type = 'button'; b1.className = 'am-mini'; b1.textContent = 'بدّل';
        b1.addEventListener('click', function (e) { e.stopPropagation(); openEditor(p.id); });
        var b2 = document.createElement('button');
        b2.type = 'button'; b2.className = 'am-mini am-mini-del'; b2.textContent = 'حيد';
        b2.addEventListener('click', function (e) { e.stopPropagation(); removeProduct(p.id); });
        edit.appendChild(b1); edit.appendChild(b2);
        card.appendChild(edit);
      }

      grid.appendChild(card);
    });
  }

  function productById(id) {
    for (var i = 0; i < state.products.length; i++) if (state.products[i].id === id) return state.products[i];
    return null;
  }

  /* ---------- product sheet ---------- */
  function openSheet(id) {
    var p = productById(id);
    if (!p) return;
    state.currentId = id;
    state.size = (p.sizes && p.sizes.length) ? p.sizes[0] : null;

    $('sheetName').textContent = p.name;
    $('sheetPrice').innerHTML = priceText(p);
    $('sheetPhoto').innerHTML = p.photo
      ? '<img src="' + p.photo + '" alt="' + esc(p.name) + '">'
      : '<span class="am-thumb-empty">صورة المنتج</span>';

    var noteBits = [];
    if (p.note) noteBits.push(esc(p.note));
    if (p.placeholder) noteBits.push('هاد منتج نموذجي، ماشي منتج حقيقي.');
    if (p.available === false) noteBits.push('ما كاينش دابا فالمخزن.');
    $('sheetNote').innerHTML = noteBits.join(' · ');
    $('sheetNote').hidden = noteBits.length === 0;

    renderSizes(p);
    updateOrderLink(p);
    $('sheetWrap').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function renderSizes(p) {
    var wrap = $('sheetSizes');
    var box = $('sheetSizesWrap');
    wrap.innerHTML = '';
    if (!p.sizes || !p.sizes.length) { box.hidden = true; return; }
    box.hidden = false;
    p.sizes.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'am-size' + (s === state.size ? ' on' : '');
      b.textContent = s;
      b.addEventListener('click', function () {
        state.size = s;
        renderSizes(p);
        updateOrderLink(p);
      });
      wrap.appendChild(b);
    });
  }

  function updateOrderLink(p) {
    var lines = ['سلام، بغيت نطلب من AM Store:', '• ' + p.name];
    if (state.size) lines.push('القياس: ' + state.size);
    if (p.price) lines.push('الثمن: ' + p.price + ' د.م.');
    var url = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(lines.join('\n'));
    $('sheetOrder').href = url;
  }

  function closeSheet() {
    $('sheetWrap').hidden = true;
    document.body.style.overflow = '';
    state.currentId = null;
  }

  /* ---------- admin ---------- */
  function setAdmin(on) {
    state.admin = on;
    document.body.classList.toggle('admin', on);
    $('adminBar').hidden = !on;
    render();
    if (on) toast('وضع التعديل خدام: زيد ولا بدل المنتجات.');
  }

  function removeProduct(id) {
    var p = productById(id);
    if (!p) return;
    if (!confirm('تحيد "' + p.name + '" من الستور؟')) return;
    state.products = state.products.filter(function (x) { return x.id !== id; });
    saveProducts();
    render();
    toast('تحيد.');
  }

  function openEditor(id) {
    state.editingId = id || null;
    var p = id ? productById(id) : null;
    $('editorTitle').textContent = p ? 'بدّل المنتج' : 'منتج جديد';
    $('fName').value = p ? p.name : '';
    $('fPrice').value = p ? p.price : '';
    $('fSizes').value = p && p.sizes ? p.sizes.join(', ') : 'S, M, L, XL';
    $('fNote').value = p ? (p.note || '') : '';
    $('fAvailable').checked = p ? p.available !== false : true;
    state.photo = p ? (p.photo || '') : '';
    $('fPhoto').value = '';
    $('editorErr').hidden = true;
    showPhotoPreview(state.photo);
    $('editorWrap').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function showPhotoPreview(src) {
    var box = $('photoPreview');
    if (!src) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<img src="' + src + '" alt="صورة المنتج">';
  }

  function closeEditor() {
    $('editorWrap').hidden = true;
    document.body.style.overflow = '';
    state.editingId = null;
    state.photo = '';
  }

  function readPhoto(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 900;
        var w = img.width, h = img.height;
        if (w > max || h > max) {
          var r = Math.min(max / w, max / h);
          w = Math.round(w * r); h = Math.round(h * r);
        }
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { toast('ما قدرناش نقراو الصورة.'); };
      img.src = reader.result;
    };
    reader.onerror = function () { toast('ما قدرناش نقراو الصورة.'); };
    reader.readAsDataURL(file);
  }

  function saveEditor(e) {
    if (e) e.preventDefault();
    var name = $('fName').value.trim();
    var price = $('fPrice').value.trim();
    var sizes = $('fSizes').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var note = $('fNote').value.trim();
    var available = $('fAvailable').checked;

    if (!name) {
      $('editorErr').textContent = 'كتب سميّة المنتج.';
      $('editorErr').hidden = false;
      return;
    }
    $('editorErr').hidden = true;

    if (state.editingId) {
      var p = productById(state.editingId);
      if (p) {
        p.name = name; p.price = price; p.sizes = sizes; p.note = note;
        p.available = available; p.photo = state.photo;
        p.placeholder = false;
      }
    } else {
      state.products.unshift({
        id: uid(), name: name, price: price, sizes: sizes, note: note,
        photo: state.photo, available: available, placeholder: false
      });
    }

    if (saveProducts()) {
      render();
      closeEditor();
      toast('تسجل.');
      checkDraftNotice();
    }
  }

  function checkDraftNotice() {
    var notice = $('draftNotice');
    var stillPlaceholder = state.products.some(function (p) { return p.placeholder; });
    notice.hidden = !stillPlaceholder;
  }

  /* ---------- install prompt ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var btn = $('installBtn');
    if (btn) btn.hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    var btn = $('installBtn');
    if (btn) btn.hidden = true;
  });

  /* ---------- init ---------- */
  function init() {
    state.products = loadProducts();
    render();
    checkDraftNotice();

    $('adminToggle').addEventListener('click', function () { setAdmin(!state.admin); });
    $('exitAdmin').addEventListener('click', function () { setAdmin(false); });
    $('addBtn').addEventListener('click', function () { openEditor(null); });
    $('resetBtn').addEventListener('click', function () {
      if (!confirm('ترجع المنتجات النموذجية؟ كلشي زدتيه غايتحيد.')) return;
      try { localStorage.removeItem(STORE_KEY); } catch (e) {}
      state.products = clone(DEFAULT_PRODUCTS);
      render();
      checkDraftNotice();
      toast('رجعنا النموذج.');
    });

    $('sheetBackdrop').addEventListener('click', closeSheet);
    $('sheetClose').addEventListener('click', closeSheet);

    $('editorBackdrop').addEventListener('click', closeEditor);
    $('editorCancel').addEventListener('click', closeEditor);
    $('editorForm').addEventListener('submit', saveEditor);

    $('fPhoto').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      readPhoto(f, function (dataUrl) {
        state.photo = dataUrl;
        showPhotoPreview(dataUrl);
      });
    });

    $('installBtn').addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('editorWrap').hidden) closeEditor();
      else if (!$('sheetWrap').hidden) closeSheet();
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
