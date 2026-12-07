(() => {
  'use strict';
  const CONFIG = window.TNAMECH_CONFIG || {};
  const BACKEND = window.TNAMECH_BACKEND || null;
  const cloudMode = Boolean(BACKEND && BACKEND.isConfigured());
  let stopAdminRealtime = null;
  const KEYS = {
    products: 'tnamech_demo_products_v3',
    orders: 'tnamech_demo_orders_v1',
    settings: 'tnamech_admin_settings_v1'
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  function withTimeout(promise, milliseconds, message) {
    let timer;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), milliseconds);
      })
    ]).finally(() => clearTimeout(timer));
  }
  const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const read = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  };
  const write = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
  };
  const seedProducts = Array.isArray(window.TNAMECH_DEFAULT_PRODUCTS) ? window.TNAMECH_DEFAULT_PRODUCTS : [];
  let products = read(KEYS.products, seedProducts);
  let orders = read(KEYS.orders, []);
  let settings = read(KEYS.settings, {});
  let activeTab = 'overview';
  let toastTimer;

  const statusLabels = {
    new: 'Новая', in_progress: 'В работе', confirmed: 'Подтверждена',
    completed: 'Выполнена', cancelled: 'Отменена'
  };
  const categoryLabels = {
    macarons: 'Macarons', babka: 'Babka', cookies: 'Cookies',
    cakes: 'Cakes & desserts', gifts: 'Gift boxes', granola: 'Granola'
  };

  function toast(message) {
    const el = $('#studioToast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function currency(value) {
    return value === null || value === '' || !Number.isFinite(Number(value))
      ? 'По запросу'
      : `${Number(value).toLocaleString('hy-AM')} ֏`;
  }

  function formatDate(value) {
    if (!value) return 'Дата не указана';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  }

  async function persistProducts() {
    if (cloudMode) {
      await BACKEND.saveProducts(products);
      toast('Каталог сохранён в общей облачной базе.');
    } else {
      write(KEYS.products, products);
      toast('Каталог сохранён в этом браузере.');
    }
    $('#navProductCount').textContent = products.length;
    renderDashboard();
    renderProductList();
  }

  function persistOrders() {
    write(KEYS.orders, orders);
    $('#navOrderCount').textContent = orders.length;
    renderDashboard();
    renderOrderList();
  }

  function renderDashboard() {
    const available = products.filter(product => product.available !== false).length;
    const pending = orders.filter(order => ['new', 'in_progress'].includes(order.status || 'new')).length;
    $('#statProducts').textContent = products.length;
    $('#statAvailable').textContent = available;
    $('#statOrders').textContent = orders.length;
    $('#statPending').textContent = pending;
    $('#navProductCount').textContent = products.length;
    $('#navOrderCount').textContent = orders.length;

    const now = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(now);
      day.setDate(now.getDate() - (6 - index));
      day.setHours(0, 0, 0, 0);
      return day;
    });
    const counts = days.map(day => orders.filter(order => {
      const date = new Date(order.createdAt || '');
      return !Number.isNaN(date.getTime()) && date.toDateString() === day.toDateString();
    }).length);
    const max = Math.max(1, ...counts);
    $('#ordersChart').innerHTML = days.map((day, index) => {
      const height = counts[index] ? Math.max(8, counts[index] / max * 100) : 3;
      const dayLabel = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(day).replace('.', '');
      return `<div class="chart-column"><div class="chart-bar-wrap"><div class="chart-bar" style="height:${height}%" title="${counts[index]} заявок"></div></div><span class="chart-day">${safe(dayLabel)}</span></div>`;
    }).join('');
    $('#chartTotal').textContent = `${orders.length} всего`;

    const recent = [...orders].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 5);
    $('#recentOrders').innerHTML = recent.length ? recent.map(order => `
      <div class="recent-row">
        <div><b>${safe(order.customer?.name || 'Без имени')} · ${safe(order.id || 'Без номера')}</b><small>${safe(formatDate(order.createdAt))} · ${order.type === 'corporate' ? 'Корпоративная' : 'Индивидуальная'}</small></div>
        <span class="status-chip ${safe(order.status || 'new')}">${statusLabels[order.status || 'new']}</span>
        <button class="studio-text-button" data-open-tab="orders">Открыть</button>
      </div>`).join('') : '<div class="recent-empty">Пока нет заявок. Новые обращения появятся здесь после подключения общей базы и отправки формы.</div>';
  }

  function renderProductList() {
    const term = ($('#productAdminSearch')?.value || '').trim().toLowerCase();
    const category = $('#productAdminCategory')?.value || 'all';
    const filtered = products.filter(product => {
      const text = [product.titleHy, product.titleEn, product.category, product.tag].join(' ').toLowerCase();
      return (!term || text.includes(term)) && (category === 'all' || product.category === category);
    });
    $('#productListCount').textContent = `${filtered.length} из ${products.length}`;
    $('#productAdminList').innerHTML = filtered.length ? filtered.map(product => `
      <article class="admin-product-card">
        <img src="${safe(product.image || product.legacyImage || 'assets/macarons.jpg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='assets/macarons.jpg'">
        <div class="admin-product-copy"><b>${safe(product.titleHy || product.titleEn || 'Без названия')}</b><small>${safe(product.titleEn || '')} · ${safe(categoryLabels[product.category] || product.category || 'Без категории')}</small></div>
        <div class="admin-product-meta">${safe(currency(product.price))}<small>${product.available === false ? 'Скрыт / нет в наличии' : 'Доступен'}</small></div>
        <div class="admin-actions"><button type="button" data-edit-product="${safe(product.id)}">Изменить</button><button type="button" class="danger" data-delete-product="${safe(product.id)}">Удалить</button></div>
      </article>`).join('') : '<div class="order-empty">Ничего не найдено. Измените фильтр или добавьте новый товар.</div>';
  }

  function orderSearchText(order) {
    const customer = order.customer || {};
    return [order.id, customer.name, customer.phone, customer.company, customer.email, customer.message]
      .filter(Boolean).join(' ').toLowerCase();
  }

  function renderOrderList() {
    const term = ($('#orderAdminSearch')?.value || '').trim().toLowerCase();
    const status = $('#orderAdminStatus')?.value || 'all';
    const type = $('#orderAdminType')?.value || 'all';
    const filtered = [...orders]
      .filter(order => (!term || orderSearchText(order).includes(term)))
      .filter(order => status === 'all' || (order.status || 'new') === status)
      .filter(order => type === 'all' || (order.type || 'individual') === type)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    $('#orderListCount').textContent = `${filtered.length} заявок`;
    $('#orderAdminList').innerHTML = filtered.length ? filtered.map(order => {
      const customer = order.customer || {};
      const items = (order.items || []).map(item => `${safe(item.name || item.id)} × ${Number(item.qty || 1)}`).join(' · ');
      const statusValue = order.status || 'new';
      return `<article class="order-admin-card" data-order-card="${safe(order.id)}">
        <div class="order-card-top"><div><b>${safe(order.id || 'Без номера')} · ${safe(customer.name || 'Без имени')}</b><small>${safe(formatDate(order.createdAt))} · ${order.type === 'corporate' ? 'Корпоративная заявка' : 'Индивидуальная заявка'}</small></div><span class="status-chip ${safe(statusValue)}">${statusLabels[statusValue] || statusLabels.new}</span></div>
        <div class="order-card-fields">
          <div><span>ТЕЛЕФОН</span><b>${safe(customer.phone || '—')}</b></div>
          <div><span>EMAIL</span><b>${safe(customer.email || '—')}</b></div>
          <div><span>КОМПАНИЯ</span><b>${safe(customer.company || '—')}</b></div>
          <div><span>ДАТА</span><b>${safe(customer.date || 'Не указана')}</b></div>
          <div><span>ПОВОД</span><b>${safe(customer.occasion || '—')}</b></div>
          <div><span>УВЕДОМЛЕНИЕ</span><b>${safe(({sent:'Email отправлен',failed:'Ошибка email',not_configured:'Только в панели',stored:'Сохранено'})[order.notificationStatus] || (cloudMode ? 'В базе' : 'Локально'))}</b></div>
          <div><span>ПОЗИЦИЙ</span><b>${(order.items || []).reduce((sum, item) => sum + Number(item.qty || 1), 0)}</b></div>
        </div>
        ${items ? `<p class="order-items">${items}</p>` : ''}
        ${customer.message ? `<p class="order-items">Комментарий: ${safe(customer.message)}</p>` : ''}
        <div class="order-card-bottom"><select data-order-status="${safe(order.id)}" aria-label="Статус заявки">${Object.entries(statusLabels).map(([value, label]) => `<option value="${value}" ${statusValue === value ? 'selected' : ''}>${label}</option>`).join('')}</select><button type="button" data-delete-order="${safe(order.id)}">Удалить заявку</button></div>
      </article>`;
    }).join('') : '<div class="order-empty">Заявок по этому фильтру нет.</div>';
  }

  function openTab(tab) {
    if (!['overview', 'products', 'orders', 'settings'].includes(tab)) return;
    activeTab = tab;
    $$('.studio-nav-item').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
    $$('.panel-view').forEach(view => view.classList.toggle('active', view.id === `panel-${tab}`));
    const titles = {
      overview: ['Добро пожаловать', 'Краткая картина каталога и заявок.'],
      products: ['Каталог продукции', 'Управление позициями, изображениями и ценами.'],
      orders: ['Заявки клиентов', cloudMode ? 'Общая очередь заказов с синхронизацией в реальном времени.' : 'Доступ откроется после подключения облачной базы.'],
      settings: ['Настройки сайта', 'Контактные ссылки и параметры публичной витрины.']
    };
    $('#pageTitle').textContent = titles[tab][0];
    $('#pageSubtitle').textContent = titles[tab][1];
    if (tab === 'products') renderProductList();
    if (tab === 'orders') renderOrderList();
    if (tab === 'overview') renderDashboard();
  }

  function openEditor(product = null) {
    const form = $('#productEditorForm');
    form.reset();
    form.elements.id.value = product?.id || '';
    form.elements.titleHy.value = product?.titleHy || '';
    form.elements.titleEn.value = product?.titleEn || '';
    form.elements.category.value = product?.category || 'macarons';
    form.elements.descHy.value = product?.descHy || '';
    form.elements.descEn.value = product?.descEn || '';
    form.elements.price.value = product?.price ?? '';
    form.elements.tag.value = product?.tag || '';
    form.elements.image.value = product?.image?.startsWith('data:') ? '' : (product?.image || product?.legacyImage || '');
    updateEditorImagePreview(product?.image || product?.legacyImage || 'assets/macarons.jpg');
    form.elements.photo.value = '';
    form.elements.available.checked = product?.available !== false;
    $('#editorTitle').textContent = product ? 'Редактировать товар' : 'Новый товар';
    $('#editorBackdrop').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function updateEditorImagePreview(source) {
    const preview = $('#editorImagePreviewImage');
    if (!preview) return;
    preview.src = source || 'assets/macarons.jpg';
    preview.onerror = () => { preview.onerror = null; preview.src = 'assets/macarons.jpg'; };
    $('#editorImagePreviewLabel').textContent = source && source.startsWith('data:') ? 'Новое загруженное изображение' : 'Предпросмотр изображения';
  }

  function closeEditor() {
    $('#editorBackdrop').classList.remove('open');
    document.body.style.overflow = '';
  }

  function slugify(value) {
    return String(value || 'product').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `product-${Date.now()}`;
  }

  function fileToOptimizedDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) return reject(new Error('Выберите файл изображения.'));
      if (file.size > 12 * 1024 * 1024) return reject(new Error('Изображение должно быть меньше 12 МБ.'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать изображение.'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('Файл изображения повреждён.'));
        image.onload = () => {
          const maxEdge = 1400;
          const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          try { resolve(canvas.toDataURL('image/jpeg', 0.8)); }
          catch (error) { reject(error); }
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function normalizeImageSource(value) {
    const source = String(value || '').trim();
    if (!source) return 'assets/macarons.jpg';
    if (/^data:image\/(jpeg|png|webp);base64,/i.test(source)) return source;
    if (/^https:\/\//i.test(source) || /^assets\/[a-z0-9_./-]+\.(?:png|jpe?g|webp|gif|svg)$/i.test(source)) return source;
    throw new Error('Для изображения укажите HTTPS-ссылку или файл из папки assets.');
  }

  async function saveProduct(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form).entries());
    const existingIndex = products.findIndex(product => product.id === fields.id);
    const existing = existingIndex >= 0 ? products[existingIndex] : null;
    const titleHy = String(fields.titleHy || '').trim();
    const titleEn = String(fields.titleEn || '').trim();
    const productId = existing?.id || (() => {
      const base = slugify(titleEn || titleHy);
      let candidate = base, suffix = 2;
      while (products.some(item => item.id === candidate)) candidate = `${base}-${suffix++}`;
      return candidate;
    })();
    let imagePath;
    try { imagePath = normalizeImageSource(fields.image || existing?.image || 'assets/macarons.jpg'); }
    catch (error) { toast(error.message); return; }
    const imageFile = form.elements.photo.files[0];
    let imageStoragePath = existing?.imagePath || '';
    if (imageFile) {
      try {
        const optimized = await fileToOptimizedDataUrl(imageFile);
        if (cloudMode) {
          const blob = await fetch(optimized).then(response => response.blob());
          const uploaded = await BACKEND.uploadProductImage(blob, productId);
          imagePath = uploaded.url;
          imageStoragePath = uploaded.path;
        } else {
          imagePath = optimized;
        }
      } catch (error) {
        toast(error.message || 'Не удалось загрузить изображение.');
        return;
      }
    }
    const product = {
      ...(existing || {}),
      id: productId,
      category: fields.category,
      titleHy,
      titleEn,
      descHy: String(fields.descHy || '').trim(),
      descEn: String(fields.descEn || '').trim(),
      image: imagePath,
      imagePath: imageStoragePath,
      remoteImage: imageFile ? '' : (existing?.remoteImage || ''),
      legacyImage: existing?.legacyImage || 'assets/macarons.jpg',
      price: fields.price === '' ? null : Number(fields.price),
      available: form.elements.available.checked,
      active: existing?.active !== false,
      tag: String(fields.tag || '').trim(),
      sortOrder: existing?.sortOrder ?? products.length
    };
    if (existingIndex >= 0) products[existingIndex] = product;
    else products.unshift(product);
    try {
      await persistProducts();
      closeEditor();
    } catch (error) {
      console.error('Product save failed:', error);
      toast(error.message || 'Не удалось сохранить товар. Проверьте подключение к базе данных.');
    }
  }

  async function deleteProduct(id) {
    const product = products.find(item => item.id === id);
    if (!product || !window.confirm(`Удалить товар «${product.titleHy || product.titleEn}»?`)) return;
    try {
      if (cloudMode) await BACKEND.deleteProduct(id);
      products = products.filter(item => item.id !== id);
      if (!cloudMode) await persistProducts();
      else { renderAll(); toast('Товар удалён из общей базы.'); }
    } catch (error) { toast(error.message || 'Не удалось удалить товар.'); }
  }

  async function deleteOrder(id) {
    const order = orders.find(item => item.id === id);
    if (!order || !window.confirm(`Удалить заявку ${id}?`)) return;
    try {
      if (cloudMode) await BACKEND.deleteOrder(order);
      orders = orders.filter(item => item.id !== id);
      if (!cloudMode) persistOrders();
      else renderAll();
      toast(cloudMode ? 'Заявка удалена из общей базы.' : 'Заявка удалена из локального списка.');
    } catch (error) { toast(error.message || 'Не удалось удалить заявку.'); }
  }

  function exportFile(filename, content, type = 'application/json;charset=utf-8') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsv() {
    const rows = [['ID', 'Created', 'Type', 'Status', 'Name', 'Company', 'Phone', 'Email', 'Date', 'Occasion', 'Items', 'Notes']];
    orders.forEach(order => {
      const customer = order.customer || {};
      const items = (order.items || []).map(item => `${item.name || item.id} x ${item.qty}`).join('; ');
      rows.push([order.id, order.createdAt, order.type, order.status || 'new', customer.name, customer.company, customer.phone, customer.email, customer.date, customer.occasion, items, customer.message]);
    });
    const csv = '\ufeff' + rows.map(row => row.map(value => {
      let text = String(value ?? '');
      if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    }).join(';')).join('\r\n');
    exportFile('tnamech-orders.csv', csv, 'text/csv;charset=utf-8');
  }

  function exportProducts() {
    exportFile('tnamech-catalog-backup.json', JSON.stringify(products, null, 2));
  }

  function exportBackup() {
    const backup = { exportedAt: new Date().toISOString(), products, orders, settings };
    exportFile('tnamech-avero-backup.json', JSON.stringify(backup, null, 2));
  }

  async function importProducts(file) {
    try {
      const data = JSON.parse(await file.text());
      const list = Array.isArray(data) ? data : data.products;
      if (!Array.isArray(list) || !list.every(item => item && item.id && item.category)) throw new Error('Файл не похож на резервную копию каталога.');
      if (!window.confirm(`Заменить текущий каталог ${list.length} позициями из файла?`)) return;
      products = list;
      await persistProducts();
      toast('Каталог импортирован.');
    } catch (error) { toast(error.message || 'Не удалось импортировать JSON.'); }
  }

  async function importBackup(file) {
    try {
      const backup = JSON.parse(await file.text());
      if (!Array.isArray(backup.products) || !Array.isArray(backup.orders)) throw new Error('Файл не является резервной копией TNAMECH.');
      if (!window.confirm('Восстановить каталог, заявки и настройки из резервной копии? Текущие данные будут заменены.')) return;
      products = backup.products;
      settings = backup.settings || {};
      if (cloudMode) {
        await persistProducts();
        write(KEYS.settings, settings);
        toast('Каталог восстановлен в облако. История заявок не перезаписывалась.');
      } else {
        orders = backup.orders;
        write(KEYS.products, products);
        write(KEYS.orders, orders);
        write(KEYS.settings, settings);
        renderAll();
        toast('Резервная копия восстановлена.');
      }
    } catch (error) { toast(error.message || 'Не удалось восстановить копию.'); }
  }

  function loadSettings() {
    settings = { ...CONFIG, ...read(KEYS.settings, {}) };
    const form = $('#settingsForm');
    form.elements.whatsappNumber.value = settings.whatsappNumber || '';
    form.elements.instagramUrl.value = settings.instagramUrl || '';
    form.elements.averoInstagramUrl.value = settings.averoInstagramUrl || '';
  }

  function saveSettings(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const whatsappNumber = form.elements.whatsappNumber.value.replace(/[^0-9]/g, '');
    const instagramUrl = form.elements.instagramUrl.value.trim();
    const averoInstagramUrl = form.elements.averoInstagramUrl.value.trim();
    const isInstagramUrl = value => {
      if (!value) return true;
      try { const parsed = new URL(value); return parsed.protocol === 'https:' && (parsed.hostname === 'instagram.com' || parsed.hostname.endsWith('.instagram.com')); }
      catch (_) { return false; }
    };
    if (whatsappNumber && (whatsappNumber.length < 8 || whatsappNumber.length > 16)) { toast('Проверьте международный номер WhatsApp.'); return; }
    if (!isInstagramUrl(instagramUrl) || !isInstagramUrl(averoInstagramUrl)) { toast('Укажите корректную HTTPS-ссылку на Instagram.'); return; }
    settings = { whatsappNumber, instagramUrl, averoInstagramUrl };
    write(KEYS.settings, settings);
    toast('Настройки сохранены в этом браузере. Обновите витрину.');
  }

  function renderAll() {
    renderDashboard();
    renderProductList();
    renderOrderList();
    loadSettings();
  }

  async function refreshCloudData(showMessage = false) {
    if (!cloudMode) return;
    const data = await BACKEND.loadAdminData();
    products = data.products;
    orders = data.orders;
    renderAll();
    if (showMessage) toast('Данные синхронизированы с общей базой.');
  }

  async function openApp(onProgress = () => {}) {
    $('#todayLabel').textContent = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' }).format(new Date());
    if (cloudMode) {
      $('#backendStatus').innerHTML = '<i></i> CLOUD / CONNECTED';
      $$('.local-warning').forEach(node => { node.querySelector('p').innerHTML = '<b>Облачный режим активен.</b> Каталог, изображения и заявки синхронизируются через Supabase. Доступ к заказам ограничен ролью администратора.'; });
      const orderStatNote = $('#statOrders')?.parentElement?.querySelector('small'); if (orderStatNote) orderStatNote.textContent = 'В общей базе';
      const chartNote = $('.chart-note'); if (chartNote) chartNote.textContent = 'Supabase · синхронизация';
      const securityCopy = $('.security-card > p'); if (securityCopy) securityCopy.textContent = 'Рабочая сборка использует Supabase Auth, Row Level Security, общую Postgres-базу, централизованное хранилище изображений и Edge Function для проверки и приёма заказов.';
      onProgress('Вход подтверждён. Загружаем каталог и заявки из общей базы…');
      try {
        await withTimeout(refreshCloudData(), 25000, 'Вход подтверждён, но база не ответила за 25 секунд. Проверьте RLS-политики таблиц products и orders.');
        if (stopAdminRealtime) stopAdminRealtime();
        stopAdminRealtime = await withTimeout(BACKEND.subscribeAdmin(() => refreshCloudData().catch(error => console.error('Realtime refresh:', error))), 15000, 'Данные загружены, но не удалось включить обновление в реальном времени. Проверьте Realtime для products и orders.');
      } catch (error) {
        throw new Error(`Авторизация прошла, но панель не смогла загрузить данные: ${error.message || 'неизвестная ошибка'}`);
      }
    } else {
      $('#backendStatus').innerHTML = '<i></i> DEMO / LOCAL DATA';
      renderAll();
    }
    $('#gateError').textContent = '';
    $('#gateScreen').hidden = true;
    $('#studioApp').hidden = false;
    return true;
  }

  async function lockApp() {
    sessionStorage.removeItem('tnamech-studio-preview-auth');
    if (stopAdminRealtime) { stopAdminRealtime(); stopAdminRealtime = null; }
    if (cloudMode) { try { await BACKEND.signOutAdmin(); } catch (_) {} }
    $('#studioApp').hidden = true;
    $('#gateScreen').hidden = false;
    $('#gatePass').value = '';
  }

  if (!cloudMode) {
    $('#gateEmailField').hidden = true;
    $('#gatePassLabel').hidden = true;
    $('#gatePass').disabled = true;
    $('#gatePass').required = false;
    $('#togglePass').hidden = true;
    const loginButton = $('#gateForm button[type="submit"]');
    if (loginButton) loginButton.disabled = true;
    $('#gateError').textContent = 'Панель пока закрыта. Подключите Supabase и создайте учётную запись администратора согласно SUPABASE-SETUP.md.';
    $('#gateDisclaimer').textContent = 'Защита панели основана на Supabase Auth и Row Level Security. Локальный пароль в публичном JavaScript не используется.';
  }

  if (cloudMode) {
    $('#gateEmailField').hidden = false;
    $('#gatePassLabel').textContent = 'Пароль администратора';
    $('#gatePass').placeholder = 'Пароль Supabase Auth';
    $('#gateDisclaimer').textContent = 'Защищённый вход через Supabase Auth. Доступ к данным проверяется ролью администратора на уровне базы данных (RLS).';
    $('#togglePass').hidden = false;
  }

  $('#gateForm').addEventListener('submit', async event => {
    event.preventDefault();
    const submit = event.currentTarget.querySelector('button[type="submit"]');
    const originalLabel = submit.innerHTML;
    const showProgress = message => {
      $('#gateError').style.color = '#8b6c68';
      $('#gateError').textContent = message;
    };
    submit.disabled = true;
    submit.textContent = 'Проверяем вход…';
    $('#gateError').textContent = '';
    try {
      if (!cloudMode) {
        throw new Error('Панель управления закрыта до подключения Supabase. Проверьте config.js.');
      }
      await BACKEND.signInAdmin($('#gateEmail').value.trim(), $('#gatePass').value, showProgress);
      await openApp(showProgress);
    } catch (error) {
      $('#studioApp').hidden = true;
      $('#gateScreen').hidden = false;
      $('#gateError').style.color = '#a34e54';
      $('#gateError').textContent = error.message || 'Не удалось выполнить вход.';
      $('#gatePass').value = '';
      console.error('[AVERO Control Room] Sign-in failed:', error);
    } finally {
      submit.disabled = false;
      submit.innerHTML = originalLabel;
    }
  });
  $('#togglePass').addEventListener('click', () => {
    const field = $('#gatePass');
    field.type = field.type === 'password' ? 'text' : 'password';
  });
  $('#logoutButton').addEventListener('click', lockApp);
  if (cloudMode) {
    BACKEND.currentAdmin().then(user => {
      if (user) openApp(message => { $('#gateError').style.color = '#8b6c68'; $('#gateError').textContent = message; })
        .catch(error => { $('#gateError').textContent = error.message || 'Не удалось восстановить вход.'; console.error('Admin session restore:', error); });
    }).catch(error => { $('#gateError').textContent = error.message || 'Не удалось восстановить вход.'; console.error('Admin session restore:', error); });
  } else {
    // Remove any legacy preview-session marker from earlier builds.
    sessionStorage.removeItem('tnamech-studio-preview-auth');
  }

  $$('.studio-nav-item').forEach(button => button.addEventListener('click', () => openTab(button.dataset.tab)));
  document.addEventListener('click', event => {
    const tab = event.target.closest('[data-open-tab]');
    if (tab) { event.preventDefault(); openTab(tab.dataset.openTab); return; }
    const edit = event.target.closest('[data-edit-product]');
    if (edit) { openEditor(products.find(product => product.id === edit.dataset.editProduct)); return; }
    const removeProduct = event.target.closest('[data-delete-product]');
    if (removeProduct) { deleteProduct(removeProduct.dataset.deleteProduct); return; }
    const removeOrder = event.target.closest('[data-delete-order]');
    if (removeOrder) { deleteOrder(removeOrder.dataset.deleteOrder); }
  });

  $('#addProduct').addEventListener('click', () => openEditor());
  $('#quickAddProduct').addEventListener('click', () => { openTab('products'); openEditor(); });
  $('#closeEditor').addEventListener('click', closeEditor);
  $('#cancelEditor').addEventListener('click', closeEditor);
  $('#editorBackdrop').addEventListener('click', event => { if (event.target === $('#editorBackdrop')) closeEditor(); });
  $('#productEditorForm').addEventListener('submit', saveProduct);
  $('#productEditorForm').elements.photo.addEventListener('change', async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try { updateEditorImagePreview(await fileToOptimizedDataUrl(file)); }
    catch (error) { toast(error.message || 'Не удалось открыть фото.'); }
  });
  $('#productEditorForm').elements.image.addEventListener('input', event => updateEditorImagePreview(event.target.value.trim() || 'assets/macarons.jpg')); 
  $('#productAdminSearch').addEventListener('input', renderProductList);
  $('#productAdminCategory').addEventListener('change', renderProductList);
  $('#orderAdminSearch').addEventListener('input', renderOrderList);
  $('#orderAdminStatus').addEventListener('change', renderOrderList);
  $('#orderAdminType').addEventListener('change', renderOrderList);
  $('#orderAdminList').addEventListener('change', event => {
    const select = event.target.closest('[data-order-status]');
    if (!select) return;
    const order = orders.find(item => item.id === select.dataset.orderStatus);
    if (!order) return;
    const previousStatus = order.status;
    order.status = select.value;
    if (cloudMode) {
      select.disabled = true;
      BACKEND.updateOrder(order).then(() => toast(`Статус ${order.id} сохранён в общей базе.`)).catch(error => {
        order.status = previousStatus; select.value = previousStatus; toast(error.message || 'Не удалось изменить статус.');
      }).finally(() => { select.disabled = false; });
    } else {
      persistOrders();
      toast(`Статус ${order.id} изменён: ${statusLabels[order.status]}.`);
    }
  });
  $('#settingsForm').addEventListener('submit', saveSettings);
  $('#refreshAdmin').addEventListener('click', () => {
    if (cloudMode) refreshCloudData(true).catch(error => toast(error.message || 'Не удалось обновить данные.'));
    else { renderAll(); toast('Локальные данные обновлены.'); }
  });
  $('#syncSeedCatalog').addEventListener('click', async () => {
    if (!cloudMode) { toast('Облачная база ещё не настроена. Сначала подключите Supabase.'); return; }
    if (!window.confirm('Загрузить начальный каталог в облачную базу и Storage? Импорт доступен только если каталог пуст.')) return;
    const button = $('#syncSeedCatalog'); button.disabled = true;
    try {
      const result = await BACKEND.seedInitialCatalog(seedProducts);
      await refreshCloudData();
      toast(result.mode === 'created' ? `Создано товаров: ${result.products}; фото загружено в Storage: ${result.images}.` : `Товаров в базе: ${result.products}; фотографий перемещено в Storage: ${result.images}.`);
    } catch (error) { toast(error.message || 'Не удалось загрузить стартовый каталог.'); }
    finally { button.disabled = false; }
  });
  $('#exportBackup').addEventListener('click', exportBackup);
  $('#exportProducts').addEventListener('click', exportProducts);
  $('#exportOrders').addEventListener('click', exportCsv);
  $('#importProducts').addEventListener('change', event => {
    const file = event.target.files[0];
    if (file) importProducts(file);
    event.target.value = '';
  });
  $('#editorBackdrop').addEventListener('keydown', event => { if (event.key === 'Escape') closeEditor(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeEditor(); });
  window.addEventListener('storage', event => {
    if (event.key === KEYS.products && event.newValue) {
      try { products = JSON.parse(event.newValue); renderAll(); } catch (_) {}
    }
    if (event.key === KEYS.orders && event.newValue) {
      try { orders = JSON.parse(event.newValue); renderAll(); } catch (_) {}
    }
    if (event.key === KEYS.settings && event.newValue) {
      try { settings = JSON.parse(event.newValue); loadSettings(); } catch (_) {}
    }
  });

  const backupInput = document.createElement('input');
  backupInput.type = 'file';
  backupInput.accept = 'application/json';
  backupInput.hidden = true;
  backupInput.addEventListener('change', event => {
    const file = event.target.files[0];
    if (file) importBackup(file);
    backupInput.value = '';
  });
  document.body.appendChild(backupInput);
  $('#importBackup').addEventListener('click', () => backupInput.click());

  // No local/demo password is shipped in the public repository. The control room
  // stays locked until Supabase Auth is configured.
})();
