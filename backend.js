/* TNAMECH backend adapter: Supabase Postgres + Auth + Storage + Edge Functions.
   Only the public publishable/anon key belongs in config.js. Service-role and
   email-provider secrets belong in Supabase Edge Function secrets. */
(() => {
  'use strict';
  const cfg = window.TNAMECH_CONFIG || {};
  const backendCfg = cfg.backend || {};
  const isConfigured = () => backendCfg.provider === 'supabase'
    && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(String(backendCfg.url || '').trim())
    && String(backendCfg.publishableKey || '').trim().length > 20;

  let clientPromise;
  let clientInstance;
  let sdkPromise;

  function withTimeout(promise, milliseconds, message) {
    let timer;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), milliseconds);
      })
    ]).finally(() => clearTimeout(timer));
  }

  function loadSdk() {
    if (window.supabase?.createClient) return Promise.resolve(window.supabase);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.async = true;
      script.onload = () => window.supabase?.createClient
        ? resolve(window.supabase)
        : reject(new Error('Supabase SDK загрузился некорректно.'));
      script.onerror = () => reject(new Error('Не удалось загрузить Supabase SDK. Проверьте подключение к интернету.'));
      document.head.appendChild(script);
    });
    return sdkPromise;
  }

  async function getClient() {
    if (!isConfigured()) throw new Error('Supabase ещё не настроен.');
    if (clientInstance) return clientInstance;
    if (!clientPromise) {
      clientPromise = (async () => {
        const sdk = await loadSdk();
        clientInstance = sdk.createClient(backendCfg.url.trim(), backendCfg.publishableKey.trim(), {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
          global: { headers: { 'x-application-name': 'tnamech-avero-storefront' } }
        });
        return clientInstance;
      })();
    }
    return clientPromise;
  }

  function productFromRow(row) {
    return {
      id: row.id,
      category: row.category,
      titleHy: row.title_hy || '',
      titleEn: row.title_en || '',
      descHy: row.description_hy || '',
      descEn: row.description_en || '',
      image: row.image_url || (row.image_path ? storageUrl(row.image_path) : 'assets/macarons.jpg'),
      imagePath: row.image_path || '',
      remoteImage: '',
      legacyImage: 'assets/macarons.jpg',
      price: row.price === null ? null : Number(row.price),
      available: row.is_available !== false,
      active: row.is_active !== false,
      tag: row.tag || '',
      sortOrder: Number(row.sort_order || 0)
    };
  }

  function productToRow(product) {
    return {
      id: String(product.id),
      category: product.category,
      title_hy: product.titleHy || '',
      title_en: product.titleEn || '',
      description_hy: product.descHy || '',
      description_en: product.descEn || '',
      image_url: product.image || null,
      image_path: product.imagePath || null,
      price: product.price === '' || product.price === undefined ? null : product.price,
      currency: 'AMD',
      is_available: product.available !== false,
      is_active: product.active !== false,
      tag: product.tag || '',
      sort_order: Number(product.sortOrder || 0)
    };
  }

  function orderFromRow(row) {
    return {
      id: row.order_number || row.id,
      dbId: row.id,
      type: row.order_type,
      status: row.status,
      createdAt: row.created_at,
      customer: {
        name: row.customer_name,
        phone: row.phone,
        email: row.email || '',
        company: row.company || '',
        date: row.preferred_date || '',
        occasion: row.occasion || '',
        message: row.message || ''
      },
      items: Array.isArray(row.items) ? row.items : [],
      notificationStatus: row.notification_status || 'stored'
    };
  }

  function storageUrl(path) {
    const cleanPath = String(path || '').split('/').map(encodeURIComponent).join('/');
    return `${backendCfg.url.replace(/\/$/, '')}/storage/v1/object/public/${encodeURIComponent(backendCfg.storageBucket || 'product-media')}/${cleanPath}`;
  }

  async function assertAdmin(client) {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    const user = data?.user;
    if (!user || user.app_metadata?.role !== 'admin') {
      await client.auth.signOut();
      throw new Error('У этой учётной записи нет роли администратора. Обратитесь к владельцу проекта.');
    }
    return user;
  }

  const api = {
    isConfigured,
    get status() { return isConfigured() ? 'configured' : 'demo'; },

    async loadPublicProducts() {
      const client = await getClient();
      const { data, error } = await client.from('products')
        .select('*').eq('is_active', true).order('sort_order', { ascending: true }).order('created_at', { ascending: true });
      if (error) throw error;
      return (data || []).map(productFromRow);
    },

    async submitOrder(payload) {
      const client = await getClient();
      const body = {
        type: payload.type,
        customer: payload.customer,
        items: payload.items,
        consent: payload.consent === true,
        website: payload.website || ''
      };
      const { data, error } = await client.functions.invoke(backendCfg.orderFunction || 'submit-order', { body });
      if (error) {
        let detail = error.message || 'Не удалось отправить заявку.';
        if (error.context && typeof error.context.json === 'function') {
          try { const response = await error.context.json(); detail = response.error || detail; } catch (_) {}
        }
        throw new Error(detail);
      }
      if (!data?.ok || !data?.orderNumber) throw new Error(data?.error || 'Сервер не подтвердил получение заявки.');
      return data;
    },

    async signInAdmin(email, password, onProgress = () => {}) {
      const cleanEmail = String(email || '').trim();
      if (!cleanEmail || !password) throw new Error('Введите email и пароль администратора.');
      onProgress('Подключаемся к Supabase Auth…');
      const client = await getClient();
      const { data, error } = await withTimeout(client.auth.signInWithPassword({ email: cleanEmail, password }), 20000, 'Supabase Auth не ответил за 20 секунд. Проверьте интернет и статус Supabase.');
      if (error) {
        const message = String(error.message || 'Не удалось выполнить вход.');
        if (/invalid login credentials/i.test(message)) {
          throw new Error('Неверный email или пароль. Проверьте раскладку клавиатуры и пароль пользователя Supabase Auth.');
        }
        if (/email not confirmed/i.test(message)) {
          throw new Error('Email ещё не подтверждён. В Supabase → Authentication → Users подтвердите пользователя или включите Auto Confirm.');
        }
        throw new Error(message);
      }

      onProgress('Пароль принят. Проверяем роль администратора…');
      const { data: verified, error: verifyError } = await withTimeout(client.auth.getUser(), 15000, 'Supabase не смог проверить сессию за 15 секунд. Попробуйте обновить страницу.');
      if (verifyError) throw new Error(`Пароль принят, но не удалось проверить сессию: ${verifyError.message}`);
      const user = verified?.user || data?.user;
      const role = user?.app_metadata?.role;
      if (!user) throw new Error('Пароль принят, но Supabase не вернул данные пользователя. Попробуйте войти ещё раз.');
      if (role !== 'admin') {
        await client.auth.signOut();
        throw new Error(`Пароль правильный, но для ${user.email || cleanEmail} не найдена роль admin (текущая роль: ${role || 'не назначена'}). Проверьте app_metadata в SQL Editor и войдите заново.`);
      }
      onProgress('Роль подтверждена. Загружаем каталог и заявки…');
      return user;
    },

    async currentAdmin() {
      const client = await getClient();
      const { data: { session } = {}, error } = await client.auth.getSession();
      if (error) throw error;
      if (!session) return null;
      try { return await assertAdmin(client); }
      catch (_) { return null; }
    },

    async signOutAdmin() {
      const client = await getClient();
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },

    async loadAdminData() {
      const client = await getClient();
      await assertAdmin(client);
      const [productsResult, ordersResult] = await Promise.all([
        client.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
        client.from('orders').select('*').order('created_at', { ascending: false }).limit(500)
      ]);
      if (productsResult.error) throw productsResult.error;
      if (ordersResult.error) throw ordersResult.error;
      return {
        products: (productsResult.data || []).map(productFromRow),
        orders: (ordersResult.data || []).map(orderFromRow)
      };
    },

    async saveProduct(product) {
      const client = await getClient();
      await assertAdmin(client);
      const row = productToRow(product);
      const { data, error } = await client.from('products').upsert(row, { onConflict: 'id' }).select('*').single();
      if (error) throw error;
      return productFromRow(data);
    },

    async saveProducts(products) {
      const client = await getClient();
      await assertAdmin(client);
      if (!products.length) return;
      const rows = products.map(productToRow);
      const { error } = await client.from('products').upsert(rows, { onConflict: 'id' });
      if (error) throw error;
    },

    async deleteProduct(id) {
      const client = await getClient();
      await assertAdmin(client);
      const { data: current } = await client.from('products').select('image_path').eq('id', id).maybeSingle();
      const { error } = await client.from('products').delete().eq('id', id);
      if (error) throw error;
      if (current?.image_path) {
        await client.storage.from(backendCfg.storageBucket || 'product-media').remove([current.image_path]).catch(() => {});
      }
    },

    async uploadProductImage(file, productId) {
      const client = await getClient();
      await assertAdmin(client);
      if (!(file instanceof Blob) || !String(file.type).startsWith('image/')) throw new Error('Выберите файл изображения.');
      if (file.size > 12 * 1024 * 1024) throw new Error('Размер изображения не должен превышать 12 МБ.');
      const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${String(productId).replace(/[^a-z0-9_-]/gi, '-')}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
      const { error } = await client.storage.from(backendCfg.storageBucket || 'product-media').upload(path, file, {
        contentType: file.type, cacheControl: '31536000', upsert: false
      });
      if (error) throw error;
      return { path, url: storageUrl(path) };
    },

    async seedInitialCatalog(seedProducts) {
      const client = await getClient();
      await assertAdmin(client);
      const { data: existing, error: readError } = await client.from('products').select('*');
      if (readError) throw readError;
      const existingRows = existing || [];
      const existingById = new Map(existingRows.map(row => [row.id, row]));
      let uploadedCount = 0;
      if (!existingRows.length) {
        const initial = [];
        for (let index = 0; index < seedProducts.length; index += 1) {
          const item = seedProducts[index];
          let image = item.image || 'assets/macarons.jpg';
          let imagePath = '';
          if (String(image).startsWith('assets/')) {
            const response = await fetch(image);
            if (response.ok) {
              const result = await api.uploadProductImage(await response.blob(), item.id);
              image = result.url; imagePath = result.path; uploadedCount += 1;
            }
          }
          initial.push({ ...item, image, imagePath, sortOrder: index });
        }
        await api.saveProducts(initial);
        return { products: initial.length, images: uploadedCount, mode: 'created' };
      }

      // Existing SQL-seeded/live rows are never overwritten with demo text or prices.
      // This action only migrates relative local image paths to the shared Storage bucket.
      for (const item of seedProducts) {
        const row = existingById.get(item.id);
        if (!row || row.image_path || !String(row.image_url || '').startsWith('assets/')) continue;
        const response = await fetch(row.image_url);
        if (!response.ok) continue;
        const result = await api.uploadProductImage(await response.blob(), item.id);
        const { error } = await client.from('products').update({ image_url: result.url, image_path: result.path }).eq('id', item.id);
        if (error) throw error;
        uploadedCount += 1;
      }
      return { products: existingRows.length, images: uploadedCount, mode: 'media-migrated' };
    },

    async updateOrder(order) {
      const client = await getClient();
      await assertAdmin(client);
      const { error } = await client.from('orders').update({ status: order.status }).eq('id', order.dbId);
      if (error) throw error;
    },

    async deleteOrder(order) {
      const client = await getClient();
      await assertAdmin(client);
      const { error } = await client.from('orders').delete().eq('id', order.dbId);
      if (error) throw error;
    },

    subscribeAdmin(onChange) {
      let channel;
      return getClient().then(client => {
        channel = client.channel('tnamech-admin-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, onChange)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
          .subscribe();
        return () => { if (channel) client.removeChannel(channel); };
      });
    }
  };

  window.TNAMECH_BACKEND = api;
})();
