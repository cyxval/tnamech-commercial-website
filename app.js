(() => {
  const CONFIG = window.TNAMECH_CONFIG || {};
  const BACKEND = window.TNAMECH_BACKEND || null;
  const backendConfigured = Boolean(BACKEND && BACKEND.isConfigured());
  let backendReady = false;
  const STORE = { products: 'tnamech_demo_products_v3', cart: 'tnamech_demo_cart_v1', orders: 'tnamech_demo_orders_v1', lang: 'tnamech_demo_lang_v1', favorites: 'tnamech_demo_favorites_v1', settings: 'tnamech_admin_settings_v1' };
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const safe = (value='') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const imageAttrs = (p={}) => `data-dynamic-fallback="1" data-remote="${safe(p.remoteImage||'')}" data-legacy="${safe(p.legacyImage||'assets/macarons.jpg')}"`;
  document.addEventListener('error', event => { const img=event.target; if(!(img instanceof HTMLImageElement) || img.dataset.dynamicFallback!=='1') return; if(img.dataset.remote&&!img.dataset.remoteUsed){img.dataset.remoteUsed='1';img.src=img.dataset.remote;return;} if(img.dataset.legacy&&!img.dataset.legacyUsed){img.dataset.legacyUsed='1';img.src=img.dataset.legacy;} }, true);
  const read = (key, fallback) => { try { const v=localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  // The static preview can share settings only within the same browser. Production settings belong on a backend.
  Object.assign(CONFIG, read(STORE.settings, {}));

  const defaultProducts = Array.isArray(window.TNAMECH_DEFAULT_PRODUCTS) ? window.TNAMECH_DEFAULT_PRODUCTS : [];
  let products = read(STORE.products, defaultProducts);
  let cart = read(STORE.cart, []);
  let orders = read(STORE.orders, []);
  let favorites = read(STORE.favorites, []);
  let favoritesOnly = false;
  let lang = read(STORE.lang, CONFIG.defaultLanguage || 'hy');
  let activeCategory = 'all';
  let orderType = 'individual';
  let revealObserver = null;

  const dict = {
    hy: {
      announcement:'Պատրաստված է սիրով՝ փոքր խմբաքանակներով',navShop:'Տեսականի',navGifts:'Նվերների հավաքածուներ',navStory:'Մեր մասին',navCorporate:'Կորպորատիվ պատվերներ',navContact:'Կապ',
      heroEyebrow:'Փոքրիկ հաճույքներ, մեծ զգացողություններ',heroTitle:'Քաղցր պահեր՝<br><em>ձեռքով պատրաստված</em>',heroLead:'Անուշաբույր babka-ից մինչև գունեղ մակարոններ․ յուրաքանչյուր ստեղծագործություն պատրաստվում է ուշադրությամբ, հոգատարությամբ և սիրով։',explore:'Բացահայտել տեսականին',ourStory:'Մեր պատմությունը',heroNote:'Handmade · Small batches · Made in Armenia',scroll:'Ոլորեք ներքև',introKicker:'TNAMECH-ի փիլիսոփայությունը',introTitle:'Փոքր մանրուքներ։<br><em>Մեծ սիրով։</em>',introText:'Մենք հավատում ենք, որ ամենահիշվող պահերը հաճախ սկսվում են փոքրիկ հաճույքներից։ TNAMECH-ում ստեղծում ենք ձեռագործ քաղցրավենիք՝ համադրելով նուրբ համերը, գեղեցիկ ձևավորումն ու մանրուքների հանդեպ սերը։',getInTouch:'Կապ հաստատել',featuredKicker:'Ընտրված սիրելիները',featuredTitle:'Նվերներ, որոնք <em>հիշվում են</em>',viewAll:'Դիտել ամբողջ տեսականին',featureGift:'Նվերների հավաքածուներ',shopKicker:'Բացահայտեք մեր տեսականին',shopTitle:'Պատրաստված է <em>ձեզ համար</em>',shopSubtitle:'Ընտրեք ձեր սիրելի համերը և ուղարկեք պատվերի հարցում։',searchPlaceholder:'Որոնել...',catAll:'Ամբողջ տեսականին',catCookies:'Թխվածքաբլիթներ',catCakes:'Տորթեր և դեսերտներ',catGifts:'Նվերների տուփեր',catalogNote:'Տեսականին և հասանելիությունը կարող են փոփոխվել։ Գինը և պատրաստման ժամկետը կհաստատենք պատվերի հարցումից հետո։',
      corpKicker:'Հատուկ պահերի համար',corpTitle:'Քաղցր նվերներ<br><em>ձեր թիմի համար</em>',corpText:'Ստեղծեք հիշվող տպավորություն գործընկերների, հաճախորդների և ձեր թիմի համար։ Քննարկենք անհատական հավաքածուներ, տոնական փաթեթավորում և կորպորատիվ պատվերներ։',corpCta:'Քննարկել կորպորատիվ պատվերը',processKicker:'Ինչպես պատվիրել',processTitle:'Մի քանի պարզ<br><em>քայլով</em>',processDesc:'Ձեր ընտրությունից մինչև պատրաստի քաղցր նվերը։',step1Title:'Ընտրեք',step1Text:'Ծանոթացեք տեսականուն և ընտրեք ձեր նախընտրածները։',step2Title:'Ուղարկեք հարցում',step2Text:'Նշեք քանակը, ցանկալի ամսաթիվը և ձեր նախընտրությունները։',step3Title:'Հաստատեք պատվերը',step3Text:'Մենք կհաստատենք հասանելիությունը, արժեքը և մանրամասները։',contactKicker:'Մենք այստեղ ենք',contactTitle:'Ստեղծե՞նք<br><em>քաղցր պահ</em>',contactText:'Պատվերի, անհատական հավաքածուի կամ համագործակցության համար գրեք մեզ։',footerLine:'Փոքրիկ հաճույքներ՝ մեծ սիրով։',basketTitle:'Ձեր զամբյուղը',itemsCount:'Ապրանքներ',quoteNotice:'Վերջնական արժեքը կհաստատվի պատվերի ընթացքում։',continueOrder:'Շարունակել պատվերը',emptyCart:'Ձեր զամբյուղը դեռ դատարկ է։',add:'Ավելացնել',details:'Մանրամասներ',askPrice:'Գինը՝ հարցումով',onRequest:'Հարցման միջոցով',orderTitle:'Ուղարկել պատվերի հարցում',orderIntro:'Լրացրեք տվյալները, և մենք կկապվենք ձեզ հետ՝ պատվերը հաստատելու համար։',nameLabel:'Անուն',phoneLabel:'Հեռախոս',dateLabel:'Նախընտրելի ամսաթիվ',messageLabel:'Մեկնաբանություն',consentText:'Համաձայն եմ, որ իմ տվյալները օգտագործվեն այս պատվերի հարցումը մշակելու համար։',sendRequest:'Ուղարկել հարցումը',demoStorage:'Լրացրեք տվյալները, և TNAMECH-ի թիմը կստանա ձեր հարցումը։ Գինը և հասանելիությունը կհաստատվեն կապի ընթացքում։',askAvailability:'Հարցնել հասանելիության մասին',productAdded:'Ապրանքն ավելացվեց զամբյուղում',requestSaved:'Հարցումն ուղարկված է։ Մենք կկապվենք ձեզ հետ։',emptySearch:'Այս որոնմամբ ապրանքներ չգտնվեցին։',adminSaved:'Փոփոխությունները պահպանվեցին։',deleteConfirm:'Ջնջե՞լ այս ապրանքը։',adminEmptyOrders:'Դեռ պատվերի հարցումներ չկան։',qty:'Քանակ',availability:'Հասանելիություն',unavailable:'Ժամանակավորապես անհասանելի',available:'Հարցնել հասանելիությունը'
    },
    en: {
      announcement:'Made with love in small batches',navShop:'Shop',navGifts:'Gift collections',navStory:'Our story',navCorporate:'Corporate orders',navContact:'Contact',
      heroEyebrow:'Little pleasures, meaningful moments',heroTitle:'Sweet moments,<br><em>made by hand</em>',heroLead:'From fragrant babka to colorful macarons, every creation is prepared with attention, care and love.',explore:'Explore the collection',ourStory:'Our story',heroNote:'Handmade · Small batches · Made in Armenia',scroll:'Scroll to explore',introKicker:'The TNAMECH philosophy',introTitle:'Little details.<br><em>Made with love.</em>',introText:'We believe the most memorable moments often begin with little pleasures. At TNAMECH, we create handmade sweets, bringing together delicate flavors, beautiful presentation and love for every detail.',getInTouch:'Get in touch',featuredKicker:'A few favorites',featuredTitle:'Gifts made to <em>be remembered</em>',viewAll:'View the full collection',featureGift:'Gift collections',shopKicker:'Explore our collection',shopTitle:'Made <em>for you</em>',shopSubtitle:'Choose your favorites and send an order request.',searchPlaceholder:'Search...',catAll:'All products',catCookies:'Cookies',catCakes:'Cakes & desserts',catGifts:'Gift boxes',catalogNote:'Selection and availability may change. We will confirm the price and preparation time after receiving your request.',
      corpKicker:'For meaningful moments',corpTitle:'Sweet gifts<br><em>for your team</em>',corpText:'Create a memorable impression for colleagues, clients and your team. Ask us about custom assortments, festive packaging and corporate orders.',corpCta:'Discuss a corporate order',processKicker:'How to order',processTitle:'Just a few<br><em>simple steps</em>',processDesc:'From choosing your favorites to receiving a thoughtful sweet gift.',step1Title:'Choose',step1Text:'Explore the collection and choose your favorites.',step2Title:'Send a request',step2Text:'Tell us the quantity, preferred date and your wishes.',step3Title:'Confirm',step3Text:'We will confirm availability, price and all details.',contactKicker:'We are here',contactTitle:'Let’s make a<br><em>sweet moment</em>',contactText:'Message us about an order, a custom gift box or a collaboration.',footerLine:'Little pleasures, made with love.',basketTitle:'Your basket',itemsCount:'Items',quoteNotice:'The final price will be confirmed during order processing.',continueOrder:'Continue to order',emptyCart:'Your basket is empty for now.',add:'Add to basket',details:'Details',askPrice:'Price on request',onRequest:'By request',orderTitle:'Send an order request',orderIntro:'Fill in your details and we will contact you to confirm your order.',nameLabel:'Name',phoneLabel:'Phone',dateLabel:'Preferred date',messageLabel:'Notes',consentText:'I agree that my details may be used to process this order request.',sendRequest:'Send request',demoStorage:'Complete the form and the TNAMECH team will receive your request. Price and availability will be confirmed during follow-up.',askAvailability:'Ask about availability',productAdded:'Added to your basket',requestSaved:'Your request has been sent. We will contact you shortly.',emptySearch:'No products match this search.',adminSaved:'Changes saved.',deleteConfirm:'Delete this product?',adminEmptyOrders:'There are no order requests yet.',qty:'Qty',availability:'Availability',unavailable:'Temporarily unavailable',available:'Ask for availability'
    }
  };
  Object.assign(dict.hy, {
    navFAQ:'Հարցեր',experienceKicker:'Փոքր մանրուքների արվեստը',experienceTitle:'Ամեն դետալ՝<br><em>իր պատմությամբ</em>',experienceLead:'Գույնը, հյուսվածքը, փաթեթավորումը և համերի համադրությունը միասին են ստեղծում TNAMECH-ի փոքրիկ աշխարհը։',
    sortLabel:'Դասավորել',sortFeatured:'Առաջարկվող',sortAZ:'Անվանում՝ Ա-Ֆ',sortZA:'Անվանում՝ Ֆ-Ա',favoritesOnly:'Սիրվածները',catalogHint:'Ավելացրեք նախընտրածները սրտիկով՝ հետո վերադառնալու համար։',catalogCount:'ապրանք',noFavorites:'Դեռ սիրված ապրանքներ չկան։ Սեղմեք սրտիկը՝ ցանկում պահելու համար։',
    occasionKicker:'Նվեր՝ ամեն առիթի համար',occasionTitle:'Ասեք՝ ինչ առիթ է։<br><em>Կստեղծենք միասին։</em>',occasionText:'Ծննդյան օր, փոքրիկ շնորհակալություն, ընտանեկան տոն կամ կորպորատիվ միջոցառում։ Պատմեք ձեր գաղափարի մասին, և TNAMECH-ի թիմը կօգնի քննարկել համապատասխան քաղցր հավաքածուն։',customOrderCta:'Պատվիրել անհատական հավաքածու',
    serviceKicker:'Պատվերից առաջ',serviceTitle:'Բոլոր մանրուքները՝<br><em>նախապես հստակ</em>',serviceAvailabilityTitle:'Տեսականի և հասանելիություն',serviceAvailabilityText:'Սեզոնային տեսականին և պատրաստման հնարավորությունը հաստատվում են պատվերի հարցումից հետո։',serviceDeliveryTitle:'Ստացում և առաքում',serviceDeliveryText:'Ստացման եղանակը, հասցեն, ժամկետը և առաքման արժեքը համաձայնեցվում են անմիջապես TNAMECH-ի հետ։',servicePaymentTitle:'Վճարում և բաղադրիչներ',servicePaymentText:'Վճարման տարբերակների, բաղադրիչների և ալերգենների մասին տեղեկությունը ճշտեք պատվերը հաստատելիս։',
    galleryKicker:'Քաղցր ոգեշնչում',galleryTitle:'Մեր փոքրիկ <em>աշխարհը</em>',galleryText:'Դիտեք ստեղծագործությունները, փաթեթավորումը և մանրուքները, որոնք ոգեշնչում են մեզ։',followInstagram:'Հետևել Instagram-ում',galleryDisclaimer:'Պատկերները նախնական ցուցադրական նյութեր են՝ վերցված տրամադրված Instagram սքրինշոթներից։ Հրապարակման համար անհրաժեշտ է հաստատել օրիգինալ լուսանկարները։',
    faqKicker:'Հաճախ տրվող հարցեր',faqTitle:'Կարճ պատասխաններ,<br><em>հստակ պայմաններ</em>',faqLead:'Եթե ձեր հարցի պատասխանը այստեղ չգտաք, գրեք մեզ․ սիրով կօգնենք։',askUs:'Հարցրեք մեզ',faqQ1:'Ինչպե՞ս կարող եմ պատվեր կատարել։<span>+</span>',faqA1:'Ավելացրեք ցանկալի ապրանքները զամբյուղում կամ ուղարկեք անհատական հարցում։ Թիմը կկապվի ձեզ հետ՝ մանրամասները հաստատելու համար։',faqQ2:'Ապրանքների գները նշվա՞ծ են կայքում։<span>+</span>',faqA2:'Այս ցուցադրական տարբերակում գները չեն հաստատվել։ Վերջնական արժեքը և հասանելիությունը պետք է ճշտվեն TNAMECH-ի հետ։',faqQ3:'Կարո՞ղ եմ պատվիրել անհատական կամ կորպորատիվ հավաքածու։<span>+</span>',faqA3:'Այո, կայքում նախատեսված է անհատական և կորպորատիվ հարցումների առանձին ձև։ Նշեք առիթը, քանակը և ձեր գաղափարը։',faqQ4:'Ինչպե՞ս են կազմակերպվում առաքումն ու վճարումը։<span>+</span>',faqA4:'Առաքման պայմանները, ստացման հնարավորությունը և վճարման եղանակը համաձայնեցվում են պատվերը հաստատելիս։',faqQ5:'Ինչպե՞ս ճշտել բաղադրիչներն ու ալերգենները։<span>+</span>',faqA5:'Խնդրում ենք բաղադրիչների և հնարավոր ալերգենների մասին տեղեկությունը ճշտել TNAMECH-ի հետ՝ մինչև պատվերը հաստատելը։',
    companyLabel:'Ընկերության անվանում',emailLabel:'Էլ. փոստ (ըստ ցանկության)',occasionLabel:'Առիթը',occasionBirthday:'Ծննդյան օր',occasionCelebration:'Տոնակատարություն',occasionCorporate:'Կորպորատիվ նվեր',occasionOther:'Այլ',
    finalCtaText:'Մի փոքրիկ քաղցրություն կարող է օրը դարձնել հիշվող։',finalCtaButton:'Սկսել պատվերը',floatingOrder:'Պատվիրել',footerExplore:'Բացահայտեք',footerHelp:'Օգնություն',footerFAQ:'Հաճախ տրվող հարցեր',rights:'Բոլոր իրավունքները պաշտպանված են։',favoriteAdded:'Ավելացվեց սիրվածների ցանկում',favoriteRemoved:'Հեռացվեց սիրվածների ցանկից',
    detailsAllergens:'Բաղադրիչների և ալերգենների մասին խնդրում ենք ճշտել պատվերը հաստատելիս։',productAsk:'Հարցնել այս ապրանքի մասին',companyPlaceholder:'Ընկերության անվանումը'
  });
  Object.assign(dict.en, {
    navFAQ:'FAQs',experienceKicker:'The art of little details',experienceTitle:'Every detail<br><em>has a story</em>',experienceLead:'Color, texture, packaging and thoughtful flavor combinations come together in the small world of TNAMECH.',
    sortLabel:'Sort by',sortFeatured:'Featured',sortAZ:'Name: A–Z',sortZA:'Name: Z–A',favoritesOnly:'Favorites',catalogHint:'Tap the heart to save pieces you would like to revisit.',catalogCount:'products',noFavorites:'No favorites yet. Tap a heart to save a product here.',
    occasionKicker:'A gift for every occasion',occasionTitle:'Tell us the occasion.<br><em>We’ll shape it together.</em>',occasionText:'A birthday, a small thank-you, a family celebration or a corporate gathering. Share your idea and the TNAMECH team can discuss a sweet collection to match.',customOrderCta:'Request a custom collection',
    serviceKicker:'Before you order',serviceTitle:'The details,<br><em>made clear</em>',serviceAvailabilityTitle:'Selection & availability',serviceAvailabilityText:'Seasonal selection and production availability are confirmed after your request.',serviceDeliveryTitle:'Pickup & delivery',serviceDeliveryText:'Pickup method, address, timing and delivery cost are agreed directly with TNAMECH.',servicePaymentTitle:'Payment & ingredients',servicePaymentText:'Please confirm payment options, ingredients and allergen information with the team before finalizing an order.',
    galleryKicker:'A little inspiration',galleryTitle:'Our little <em>world</em>',galleryText:'Explore the creations, packaging and thoughtful details that inspire us.',followInstagram:'Follow on Instagram',galleryDisclaimer:'This concept also uses illustrative Pexels photos and videos; they are not verified TNAMECH products or workshop footage. Replace them with brand-approved original media before public launch.',
    faqKicker:'Frequently asked questions',faqTitle:'A few answers,<br><em>clear expectations</em>',faqLead:'Didn’t find what you need? Send us a message and we will be happy to help.',askUs:'Ask us',faqQ1:'How can I place an order?<span>+</span>',faqA1:'Add products to your basket or send a custom request. The team will contact you to confirm the details.',faqQ2:'Are product prices shown on the website?<span>+</span>',faqA2:'Prices have not been confirmed for this demo. Final pricing and availability should be checked with TNAMECH.',faqQ3:'Can I request a custom or corporate collection?<span>+</span>',faqA3:'Yes. The site includes separate individual and corporate request forms. Share the occasion, quantity and your idea.',faqQ4:'How are delivery and payment arranged?<span>+</span>',faqA4:'Delivery terms, pickup options and payment methods are agreed when the order is confirmed.',faqQ5:'How can I check ingredients and allergens?<span>+</span>',faqA5:'Please confirm ingredient and allergen information directly with TNAMECH before placing an order.',
    companyLabel:'Company name',emailLabel:'Email (optional)',occasionLabel:'Occasion',occasionBirthday:'Birthday',occasionCelebration:'Celebration',occasionCorporate:'Corporate gifting',occasionOther:'Other',
    finalCtaText:'A little sweetness can make a moment memorable.',finalCtaButton:'Start an order',floatingOrder:'Order now',footerExplore:'Explore',footerHelp:'Help',footerFAQ:'FAQs',rights:'All rights reserved.',favoriteAdded:'Saved to favorites',favoriteRemoved:'Removed from favorites',
    detailsAllergens:'Please ask the team about ingredients and allergens before confirming your order.',productAsk:'Ask about this product',companyPlaceholder:'Company name'
  });
  const t = key => dict[lang]?.[key] || dict.hy[key] || key;
  const nameOf = p => lang==='en' ? (p.titleEn||p.titleHy) : (p.titleHy||p.titleEn);
  const descOf = p => lang==='en' ? (p.descEn||p.descHy||'') : (p.descHy||p.descEn||'');
  const categoryName = cat => ({macarons:'Macarons',babka:'Babka',cookies:t('catCookies'),cakes:t('catCakes'),gifts:t('catGifts'),granola:'Granola'})[cat] || cat;
  const priceLabel = p => p.price!==null && p.price!=='' && Number.isFinite(Number(p.price)) ? `${Number(p.price).toLocaleString()} ֏` : t('askPrice');
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2800); };

  function applyLanguage(){
    document.documentElement.lang=lang;
    $$('[data-i18n]').forEach(el=>{const key=el.dataset.i18n;if(t(key)) el.innerHTML=t(key);});
    $$('[data-i18n-placeholder]').forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));
    $('#langSwitch').textContent=lang==='hy'?'EN':'ՀԱ';
    write(STORE.lang,lang); renderProducts(); renderCart();
  }
  function productCard(p){
    const isAvailable=p.available!==false;
    const tag=p.tag || categoryName(p.category);
    const isFavorite=favorites.includes(p.id);
    return `<article class="product-card">
      <div class="product-image" data-view="${safe(p.id)}"><img loading="lazy" src="${safe(p.image)}" alt="${safe(nameOf(p))}" ${imageAttrs(p)}><span class="product-tag">${safe(tag)}</span><button class="favorite-btn ${isFavorite?'is-favorite':''}" type="button" data-favorite="${safe(p.id)}" aria-label="${isFavorite?'Remove from':'Add to'} favorites" aria-pressed="${isFavorite}">${isFavorite?'♥':'♡'}</button><button class="quick-view" data-view="${safe(p.id)}" aria-label="${safe(t('details'))}">↗</button></div>
      <div class="product-info">
        <div class="product-name-row"><div class="product-main-copy"><h3 class="product-name">${safe(nameOf(p))}</h3><p class="product-category">${safe(categoryName(p.category))}</p></div><span class="product-price">${safe(priceLabel(p))}</span></div>
        <div class="product-card-actions"><button class="product-add" type="button" data-add="${safe(p.id)}" ${!isAvailable?'disabled':''}><span>${isAvailable?t('add'):t('unavailable')}</span><b aria-hidden="true">+</b></button><button class="product-more" type="button" data-view="${safe(p.id)}">${safe(t('details'))} <span>↗</span></button></div>
      </div>
    </article>`;
  }
  function renderProducts(){
    const term=($('#productSearch')?.value||'').trim().toLowerCase();
    let filtered=products.filter(p=>(activeCategory==='all'||p.category===activeCategory) && (!term||[p.titleHy,p.titleEn,p.descHy,p.descEn,p.category].join(' ').toLowerCase().includes(term)) && (!favoritesOnly||favorites.includes(p.id)));
    const sort=$('#productSort')?.value||'featured';
    if(sort==='az') filtered.sort((a,b)=>nameOf(a).localeCompare(nameOf(b),lang));
    if(sort==='za') filtered.sort((a,b)=>nameOf(b).localeCompare(nameOf(a),lang));
    $('#productGrid').innerHTML=filtered.length?filtered.map(productCard).join():`<div class="catalog-empty" style="grid-column:1/-1"><span>♡</span><p>${safe(favoritesOnly?t('noFavorites'):t('emptySearch'))}</p><button class="text-link" id="clearCatalogFilters">${safe(lang==='hy'?'Մաքրել զտիչները':'Clear filters')} ↗</button></div>`;
    $$('.category-chip').forEach(btn=>btn.classList.toggle('active',btn.dataset.category===activeCategory));
    $('#catalogCount').textContent=`${filtered.length} ${t('catalogCount')}`;
    $('#favoritesCount').textContent=favorites.length;
    $('#favoritesToggle').classList.toggle('active',favoritesOnly);
    $('#favoritesToggle').setAttribute('aria-pressed',String(favoritesOnly));
    if(revealObserver){$$('.product-card').forEach((card,index)=>{card.style.transitionDelay=`${(index%4)*65}ms`;revealObserver.observe(card);});}
  }
  function toggleFavorite(id){
    if(favorites.includes(id)){favorites=favorites.filter(x=>x!==id);toast(t('favoriteRemoved'));}
    else {favorites.push(id);toast(t('favoriteAdded'));}
    write(STORE.favorites,favorites);renderProducts();
  }
  function findProduct(id){return products.find(p=>p.id===id);}
  function saveCart(){write(STORE.cart,cart);renderCart();}
  function addToCart(id){const p=findProduct(id);if(!p)return;if(p.available===false){toast(t('unavailable'));return;}const row=cart.find(c=>c.id===id);if(row)row.qty++;else cart.push({id,qty:1});saveCart();const badge=$('#cartCount');badge.classList.remove('bump');void badge.offsetWidth;badge.classList.add('bump');toast(t('productAdded'));}
  function changeQty(id,delta){const row=cart.find(c=>c.id===id);if(!row)return;row.qty+=delta;if(row.qty<=0)cart=cart.filter(c=>c.id!==id);saveCart();}
  function renderCart(){
    const count=cart.reduce((n,c)=>n+c.qty,0);$('#cartCount').textContent=count;$('#cartTotalCount').textContent=count;
    if(!cart.length){$('#cartItems').innerHTML=`<div class="empty-cart"><span class="empty-cart-mark">✿</span><p>${safe(t('emptyCart'))}</p><a class="under-link" href="#shop" data-close-cart>${safe(lang==='hy'?'Դիտել տեսականին':'Explore the collection')} ↗</a></div>`;return;}
    $('#cartItems').innerHTML=cart.map(c=>{const p=findProduct(c.id);if(!p)return '';return `<div class="cart-item"><img src="${safe(p.image)}" alt="" ${imageAttrs(p)}><div><h4>${safe(nameOf(p))}</h4><small>${safe(priceLabel(p))}</small><div class="qty-controls"><button data-qty="${safe(c.id)}" data-delta="-1">−</button><b>${c.qty}</b><button data-qty="${safe(c.id)}" data-delta="1">+</button></div></div><button class="remove-item" data-remove="${safe(c.id)}">×</button></div>`;}).join('');
  }
  function openCart(){ $('#cartOverlay').classList.add('open'); $('#cartDrawer').classList.add('open'); }
  function closeCart(){ $('#cartOverlay').classList.remove('open'); $('#cartDrawer').classList.remove('open'); }
  function openModal(id){ closeCart(); $('#'+id).classList.add('open'); document.body.style.overflow='hidden'; }
  function closeModal(id){ $('#'+id).classList.remove('open'); if(!$('.modal-backdrop.open'))document.body.style.overflow=''; }
  function openProduct(id){const p=findProduct(id);if(!p)return;$('#productDetail').innerHTML=`<div class="product-detail-grid"><div class="product-detail-photo"><img src="${safe(p.image)}" alt="${safe(nameOf(p))}" ${imageAttrs(p)}><span>${safe(categoryName(p.category))} · TNAMECH</span></div><div class="product-detail-copy"><span class="product-detail-kicker">A LITTLE TNAMECH CREATION</span><h2>${safe(nameOf(p))}</h2><p>${safe(descOf(p))}</p><span class="product-detail-price">${safe(priceLabel(p))}</span><p class="detail-note">${safe(t('detailsAllergens'))}</p><div class="detail-actions"><button class="btn btn-dark" data-add="${safe(p.id)}">${safe(t('add'))} <span>↗</span></button><button class="text-link" data-ask-product="${safe(p.id)}">${safe(t('productAsk'))} ↗</button></div></div></div>`;openModal('productModal');}
  function openOrder(type='individual'){
    orderType=type;
    const title=$('#orderModalTitle');
    title.textContent=type==='corporate'?(lang==='hy'?'Կորպորատիվ պատվերի հարցում':'Corporate order request'):t('orderTitle');
    const items=cart.map(c=>{const p=findProduct(c.id);return p?`${nameOf(p)} × ${c.qty}`:''}).filter(Boolean);
    $('#orderSummary').innerHTML=items.length?`<b>${safe(lang==='hy'?'Ձեր ընտրությունը':'Your selection')}:</b><br>${items.map(safe).join('<br>')}`:safe(type==='corporate'?(lang==='hy'?'Կորպորատիվ պատվերի համար նշեք քանակը, առիթը և անհատականացման ցանկությունները։':'For corporate orders, tell us the quantity, occasion and customization needs.'): (lang==='hy'?'Նշեք նախընտրած ապրանքները կամ պատվերի մանրամասները մեկնաբանության դաշտում։':'List your preferred products or order details in the notes field.'));
    const note=$('textarea[name="message"]'); if(type==='corporate')note.placeholder=lang==='hy'?'Ընկերության անվանում, քանակ, միջոցառման ամսաթիվ, բրենդավորում...':'Company, quantity, event date, branding preferences...'; else note.placeholder=lang==='hy'?'Քանակ, համեր, փաթեթավորում...':'Quantity, flavors, packaging...';
    $('#companyField').classList.toggle('hidden',type!=='corporate');$('#companyName').required=type==='corporate';
    $('#occasionSelect').value=type==='corporate'?'Corporate':'';
    openModal('orderModal');
  }
  async function saveOrder(form){
    const data=Object.fromEntries(new FormData(form).entries());
    const orderItems=cart.map(c=>{const p=findProduct(c.id);return p?{id:p.id,qty:c.qty,name:nameOf(p),price:p.price}:null;}).filter(Boolean);
    const order={id:`TN-${Date.now().toString().slice(-6)}`,type:orderType,status:'new',createdAt:new Date().toISOString(),customer:data,items:orderItems};
    const submitButton=form.querySelector('button[type="submit"]');
    if(submitButton){submitButton.disabled=true;submitButton.classList.add('is-loading');}
    const restoreButton=()=>{if(submitButton){submitButton.disabled=false;submitButton.classList.remove('is-loading');}};
    const lines=[`TNAMECH ${orderType==='corporate'?'Corporate order':'Order request'}`,`Name: ${data.name}`,`Company: ${data.company||'—'}`,`Phone: ${data.phone}`,`Email: ${data.email||'—'}`,`Occasion: ${data.occasion||'—'}`,`Date: ${data.date||'Not specified'}`,`Notes: ${data.message||'—'}`, ...orderItems.map(i=>`${i.name} × ${i.qty}`)];
    const text=lines.join('\n');
    if(backendConfigured){
      if(!backendReady){restoreButton();toast(lang==='hy'?'Պատվերի սերվերը դեռ հասանելի չէ։ Խնդրում ենք փորձել ավելի ուշ։':'The order service is currently unavailable. Please try again later.');return;}
      try{
        const result=await BACKEND.submitOrder({type:orderType,customer:data,items:orderItems.map(({id,qty})=>({id,qty})),consent:form.elements.consent?.checked===true,website:data.website||''});
        closeModal('orderModal');cart=[];saveCart();form.reset();restoreButton();
        toast(`${t('requestSaved')} · ${result.orderNumber}`);
      }catch(error){restoreButton();console.error('TNAMECH order submit:',error);toast(error.message||'Не удалось отправить заявку. Попробуйте ещё раз.');}
      return;
    }
    // Pre-payment showcase mode: do not pretend that a local browser save is a real order delivery.
    orders.unshift(order);write(STORE.orders,orders);const adminCount=$('#adminOrderCount');if(adminCount)adminCount.textContent=orders.length;
    closeModal('orderModal');cart=[];saveCart();form.reset();restoreButton();
    if(CONFIG.whatsappNumber){const n=String(CONFIG.whatsappNumber).replace(/\D/g,'');window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`,'_blank','noopener');toast(lang==='hy'?'Բացված է WhatsApp-ի պատվերի հաղորդագրությունը։':'WhatsApp order message opened.');}
    else toast(lang==='hy'?'Դեմո հարցումը պահվել է այս սարքում։ Ամպային ուղարկումը կմիանա backend-ի կարգավորումից հետո։':'Demo request saved on this device only. Cloud delivery activates after backend setup.');
  }

  // Catalog interactions
  $('#categoryFilters').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(b){activeCategory=b.dataset.category;renderProducts();}});
  $('#productSearch').addEventListener('input',renderProducts);
  $('#productSort').addEventListener('change',renderProducts);
  $('#favoritesToggle').addEventListener('click',()=>{favoritesOnly=!favoritesOnly;renderProducts();});
  document.addEventListener('click',e=>{
    const add=e.target.closest('[data-add]');if(add){addToCart(add.dataset.add);if(add.closest('#productDetail'))closeModal('productModal');return;}
    const favorite=e.target.closest('[data-favorite]');if(favorite){e.stopPropagation();toggleFavorite(favorite.dataset.favorite);return;}
    const ask=e.target.closest('[data-ask-product]');if(ask){const p=findProduct(ask.dataset.askProduct);if(p){addToCart(p.id);closeModal('productModal');openOrder('individual');}return;}
    const clearFilters=e.target.closest('#clearCatalogFilters');if(clearFilters){activeCategory='all';favoritesOnly=false;$('#productSearch').value='';renderProducts();return;}
    const view=e.target.closest('[data-view]');if(view){openProduct(view.dataset.view);return;}
    const qty=e.target.closest('[data-qty]');if(qty){changeQty(qty.dataset.qty,Number(qty.dataset.delta));return;}
    const remove=e.target.closest('[data-remove]');if(remove){cart=cart.filter(c=>c.id!==remove.dataset.remove);saveCart();return;}
    const closeCartLink=e.target.closest('[data-close-cart]');if(closeCartLink){closeCart();return;}
    const close=e.target.closest('[data-close]');if(close){closeModal(close.dataset.close);return;}
  });
  $('#cartOpen').addEventListener('click',openCart);$('#cartClose').addEventListener('click',closeCart);$('#cartOverlay').addEventListener('click',closeCart);
  $('#checkoutBtn').addEventListener('click',()=>{if(!cart.length){toast(t('emptyCart'));return;}openOrder('individual');});
  $('#corporateOrder').addEventListener('click',()=>openOrder('corporate'));
  ['customOrder','finalOrder','floatingOrder'].forEach(id=>$('#'+id).addEventListener('click',()=>openOrder('individual')));
  $('#orderForm').addEventListener('submit',e=>{e.preventDefault();saveOrder(e.currentTarget);});
  $('#langSwitch').addEventListener('click',()=>{lang=lang==='hy'?'en':'hy';applyLanguage();});
  const mobileMenu=$('#mobileMenu'),mainNav=$('#mainNav');
  mobileMenu.setAttribute('aria-controls','mainNav');mobileMenu.setAttribute('aria-expanded','false');
  mobileMenu.addEventListener('click',()=>{const isOpen=mainNav.classList.toggle('open');mobileMenu.setAttribute('aria-expanded',String(isOpen));mobileMenu.setAttribute('aria-label',isOpen?'Close menu':'Open menu');});
  $$('#mainNav a').forEach(a=>a.addEventListener('click',()=>{mainNav.classList.remove('open');mobileMenu.setAttribute('aria-expanded','false');mobileMenu.setAttribute('aria-label','Open menu');}));
  $$('.modal-backdrop').forEach(back=>back.addEventListener('click',e=>{if(e.target===back)closeModal(back.id);}));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){ $$('.modal-backdrop.open').forEach(back=>closeModal(back.id));closeCart();$('#mainNav').classList.remove('open');mobileMenu.setAttribute('aria-expanded','false');mobileMenu.setAttribute('aria-label','Open menu'); }});
  $('#year').textContent=new Date().getFullYear();
  $('#instagramLink').href=CONFIG.instagramUrl||'https://www.instagram.com/tnamech/';
  const averoInstagram=$('#averoInstagramLink');if(averoInstagram)averoInstagram.href=CONFIG.averoInstagramUrl||'https://www.instagram.com/tnamech/';
  if(CONFIG.whatsappNumber){const n=String(CONFIG.whatsappNumber).replace(/\D/g,'');$('#whatsappLink').href=`https://wa.me/${n}`;}else{$('#whatsappLink').addEventListener('click',e=>{e.preventDefault();toast(lang==='hy'?'WhatsApp համարը դեռ կարգավորված չէ։':'WhatsApp number is not configured yet.');});}

  // The storefront has no admin link. The separate demo control room lives at studio-room.html.
  // Premium motion: scroll reveal, reading progress, active navigation and subtle header state.
  function setupSiteMotion(){
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduceMotion||!('IntersectionObserver' in window))return;
    document.body.classList.add('motion-ready');
    revealObserver=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){entry.target.classList.add('is-visible');revealObserver.unobserve(entry.target);}
      });
    },{threshold:.12,rootMargin:'0px 0px -38px 0px'});
    const revealNodes=$$('main .section-kicker, .intro-grid, .crafting-note, .featured-grid, .shop-heading, .category-row, .corporate, .process-grid, .contact, .feature-card, .experience-mosaic, .occasion, .service-cards, .gallery-grid, .faq-list, .final-cta');
    revealNodes.forEach((node,index)=>{node.classList.add('reveal');if(node.classList.contains('feature-card'))node.style.transitionDelay=`${(index%3)*90}ms`;revealObserver.observe(node);});

    const navLinks=$$('#mainNav a[href^="#"]');
    const sectionObserver=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          navLinks.forEach(link=>link.classList.toggle('is-active',link.getAttribute('href')===`#${entry.target.id}`));
        }
      });
    },{rootMargin:'-28% 0px -62% 0px',threshold:0});
    navLinks.forEach(link=>{const target=$(link.getAttribute('href'));if(target)sectionObserver.observe(target);});

    const header=$('.site-header');const progress=$('#scrollProgress');let ticking=false;
    const updateScrollState=()=>{
      const max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
      if(progress)progress.style.width=`${Math.min(100,(window.scrollY/max)*100)}%`;
      if(header)header.classList.toggle('is-scrolled',window.scrollY>24);
      ticking=false;
    };
    updateScrollState();
    window.addEventListener('scroll',()=>{if(!ticking){ticking=true;window.requestAnimationFrame(updateScrollState);}},{passive:true});
  }

  // Cross-tab sync for the demo control room. This is local to the same browser only.
  window.addEventListener('storage', event => {
    if (event.key === STORE.products && event.newValue) {
      try { const next = JSON.parse(event.newValue); if (Array.isArray(next)) { products = next; renderProducts(); } } catch (_) {}
    }
    if (event.key === STORE.settings && event.newValue) {
      try { Object.assign(CONFIG, JSON.parse(event.newValue)); } catch (_) {}
    }
  });

  // The public GitHub Pages storefront reads the shared Supabase catalogue when configured.
  // Before payment/configuration it remains a self-contained showcase with demo catalogue data.
  async function initializeStorefront(){
    if(backendConfigured){
      try{
        const remoteProducts=await BACKEND.loadPublicProducts();
        if(Array.isArray(remoteProducts)&&remoteProducts.length){products=remoteProducts;backendReady=true;document.documentElement.dataset.backend='online';}
        else {backendReady=true;products=defaultProducts;document.documentElement.dataset.backend='empty';}
      }catch(error){
        backendReady=false;document.documentElement.dataset.backend='error';console.error('TNAMECH backend unavailable:',error);
      }
    }else if(!Array.isArray(products)||!products.length){products=defaultProducts;write(STORE.products,products);}
    setupSiteMotion();
    applyLanguage();renderProducts();renderCart();
  }
  initializeStorefront();
})();
