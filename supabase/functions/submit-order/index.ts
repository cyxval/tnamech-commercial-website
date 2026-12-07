import { createClient } from 'npm:@supabase/supabase-js@2';

const requiredEnv = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const json = (body: Record<string, unknown>, status = 200, origin = '') => new Response(
  JSON.stringify(body),
  {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin'
    }
  }
);

const clean = (value: unknown, max = 1000) => String(value ?? '').trim().slice(0, max);
const escapeHtml = (value: unknown) => clean(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char] || char));

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') || '';
  const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map((item) => item.trim()).filter(Boolean);
  if (!allowedOrigins.length) return json({ ok: false, error: 'Order endpoint is not configured yet.' }, 503, origin || '*');
  if (!allowedOrigins.includes(origin)) return json({ ok: false, error: 'Origin is not allowed.' }, 403, allowedOrigins[0]);
  if (request.method === 'OPTIONS') return new Response('ok', { headers: {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin'
  }});
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405, origin);

  try {
    const payload = await request.json();
    // Honeypot: quietly accept but do not store bot submissions.
    if (clean(payload?.website, 200)) return json({ ok: true, orderNumber: 'TN-RECEIVED' }, 201, origin);

    const type = payload?.type === 'corporate' ? 'corporate' : 'individual';
    const customer = payload?.customer && typeof payload.customer === 'object' ? payload.customer : {};
    const name = clean(customer.name, 120);
    const phone = clean(customer.phone, 40);
    const email = clean(customer.email, 180);
    const company = clean(customer.company, 160);
    const date = clean(customer.date, 10);
    const occasion = clean(customer.occasion, 100);
    const message = clean(customer.message, 2500);
    const consent = payload?.consent === true;
    const rawItems = Array.isArray(payload?.items) ? payload.items.slice(0, 40) : [];

    if (!consent) return json({ ok: false, error: 'Please accept the privacy consent before submitting.' }, 400, origin);
    if (name.length < 2 || phone.replace(/\D/g, '').length < 7) {
      return json({ ok: false, error: 'Укажите имя и корректный номер телефона.' }, 400, origin);
    }
    if (type === 'corporate' && company.length < 2) {
      return json({ ok: false, error: 'Укажите название компании для корпоративного заказа.' }, 400, origin);
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, error: 'Укажите корректный email.' }, 400, origin);
    }
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return json({ ok: false, error: 'Некорректная дата заказа.' }, 400, origin);
    }
    if (!rawItems.length && message.length < 5) {
      return json({ ok: false, error: 'Добавьте товар в корзину или опишите индивидуальный заказ.' }, 400, origin);
    }

    const supabaseUrl = requiredEnv('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) throw new Error('Missing SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY');
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const forwarded = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rateSalt = requiredEnv('RATE_LIMIT_SALT');
    const ipHash = await sha256(`${rateSalt}:${forwarded}`);
    const minuteAgo = new Date(Date.now() - 60_000).toISOString();
    const { count, error: rateError } = await admin.from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', minuteAgo);
    if (rateError) throw new Error(`Order rate-limit check failed: ${rateError.message}`);
    if ((count || 0) >= 5) return json({ ok: false, error: 'Слишком много заявок. Попробуйте ещё раз через минуту.' }, 429, origin);

    const ids = [...new Set(rawItems.map((item: Record<string, unknown>) => clean(item?.id, 100)).filter(Boolean))];
    let items: Array<Record<string, unknown>> = [];
    if (ids.length) {
      const { data: products, error: productsError } = await admin.from('products')
        .select('id,category,title_hy,title_en,price,currency,is_available,is_active')
        .in('id', ids);
      if (productsError) throw productsError;
      const productMap = new Map((products || []).map((product) => [product.id, product]));
      for (const raw of rawItems) {
        const id = clean(raw?.id, 100);
        const product = productMap.get(id);
        const qty = Number(raw?.qty);
        if (!product || !product.is_active || !product.is_available) {
          return json({ ok: false, error: 'Один из выбранных товаров сейчас недоступен. Обновите каталог и попробуйте снова.' }, 409, origin);
        }
        if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
          return json({ ok: false, error: 'Проверьте количество товаров в корзине.' }, 400, origin);
        }
        items.push({
          id: product.id,
          category: product.category,
          name: product.title_hy || product.title_en,
          titleEn: product.title_en,
          qty,
          price: product.price,
          currency: product.currency || 'AMD'
        });
      }
    }

    const { data: saved, error: insertError } = await admin.from('orders').insert({
      order_type: type,
      status: 'new',
      customer_name: name,
      phone,
      email: email || null,
      company: company || null,
      preferred_date: date || null,
      occasion: occasion || null,
      message: message || null,
      consent: true,
      items,
      ip_hash: ipHash,
      notification_status: 'not_configured'
    }).select('id,order_number,created_at').single();
    if (insertError) throw insertError;

    let notification = 'not_configured';
    let notificationError: string | null = null;
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const notificationEmail = Deno.env.get('ORDER_NOTIFICATION_EMAIL');
    const fromEmail = Deno.env.get('RESEND_FROM') || 'TNAMECH Orders <onboarding@resend.dev>';
    if (resendKey && notificationEmail) {
      const itemLines = items.map((item) => `<li>${escapeHtml(item.name)} × ${escapeHtml(item.qty)}</li>`).join('');
      const html = `<h2>Новая заявка TNAMECH · ${escapeHtml(saved.order_number)}</h2>
        <p><b>Тип:</b> ${type === 'corporate' ? 'Корпоративная' : 'Индивидуальная'}</p>
        <p><b>Имя:</b> ${escapeHtml(name)}<br><b>Телефон:</b> ${escapeHtml(phone)}<br><b>Email:</b> ${escapeHtml(email || '—')}<br><b>Компания:</b> ${escapeHtml(company || '—')}</p>
        <p><b>Дата:</b> ${escapeHtml(date || 'не указана')}<br><b>Повод:</b> ${escapeHtml(occasion || '—')}</p>
        <ul>${itemLines}</ul><p><b>Комментарий:</b><br>${escapeHtml(message || '—')}</p>`;
      try {
        const emailResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: fromEmail, to: [notificationEmail], subject: `TNAMECH · ${saved.order_number} · New order`, html })
        });
        if (!emailResponse.ok) throw new Error(`Email provider returned ${emailResponse.status}`);
        notification = 'sent';
      } catch (error) {
        notification = 'failed';
        notificationError = clean(error?.message || 'Notification failed', 240);
      }
      await admin.from('orders').update({ notification_status: notification, notification_error: notificationError })
        .eq('id', saved.id);
    }

    return json({ ok: true, orderNumber: saved.order_number, notification }, 201, origin);
  } catch (error) {
    console.error('TNAMECH submit-order error:', error);
    return json({ ok: false, error: 'Չհաջողվեց ուղարկել հարցումը։ Խնդրում ենք փորձել կրկին կամ կապ հաստատել մեզ հետ։' }, 500, origin);
  }
});
