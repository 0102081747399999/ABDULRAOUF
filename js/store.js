// ===== رؤوف ستور — واجهة المتجر =====
import {
  db, collection, doc, getDoc, addDoc, onSnapshot, query, where,
  runTransaction, serverTimestamp
} from "./firebase.js";
import {
  DEFAULT_WHATSAPP, DEFAULT_PRODUCTS, KARATS, GENDERS, OCCASIONS, METALS, RING_SIZES,
  karatLabel, karatFull, money, esc, starsHTML, timeAgo, normalizeEgPhone, normalizeDigits,
  toIntlPhone, waLink, buildOrderMessage, buildInquiryMessage, buildReviewMessage, toast
} from "./shared.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const state = {
  products: [],
  productsReady: false,
  usingDefaults: false,
  settings: { whatsapp: DEFAULT_WHATSAPP, autoApproveReviews: false },
  reviews: [],
  reviewsShown: 6,
  filters: { gender: null, metal: null, karat: null, occasion: null, q: "" },
  karatTab: "all",
  sort: "featured",
  cart: loadCart(),
  current: null,          // المنتج المفتوح في نافذة التفاصيل
  checkout: { items: [], source: "direct" }
};

// ================= الإعدادات =================
async function loadSettings() {
  try {
    const snap = await getDoc(doc(db, "settings", "store"));
    if (snap.exists()) Object.assign(state.settings, snap.data());
  } catch (e) {
    console.warn("تعذر تحميل إعدادات المتجر، سيتم استخدام الرقم الافتراضي.", e);
  }
  applyPhone();
}

function applyPhone() {
  const phone = state.settings.whatsapp || DEFAULT_WHATSAPP;
  $$(".store-phone").forEach((el) => (el.textContent = phone));
  const link = waLink(phone, "مرحباً رؤوف ستور، عندي استفسار عن الخواتم.");
  $$(".store-wa-link, #hero-wa").forEach((a) => (a.href = link));
  const tel = `tel:+${toIntlPhone(phone)}`;
  $$(".store-tel-link").forEach((a) => (a.href = tel));
}

// ================= المنتجات =================
function listenProducts() {
  onSnapshot(collection(db, "products"), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.active !== false);
    state.usingDefaults = snap.empty;
    state.products = snap.empty ? DEFAULT_PRODUCTS : list;
    state.productsReady = true;
    syncCartWithProducts();
    renderKaratSections();
    renderProducts();
  }, (err) => {
    console.warn("تعذر تحميل المنتجات من Firebase:", err);
    state.usingDefaults = true;
    state.products = DEFAULT_PRODUCTS;
    state.productsReady = true;
    renderKaratSections();
    renderProducts();
  });
}

function shelfHTML(metal, karatObj) {
  const list = state.products
    .filter((p) => p.metal === metal && String(p.karat) === karatObj.v)
    .sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999));
  const label = metal === "gold" ? `ذهب عيار ${karatObj.v}` : `فضة ${karatObj.v}`;
  const countTxt = list.length === 0 ? "حسب الطلب"
    : list.length === 1 ? "خاتم واحد"
    : list.length === 2 ? "خاتمان"
    : list.length <= 10 ? `${list.length} خواتم` : `${list.length} خاتماً`;
  const customWa = waLink(state.settings.whatsapp, `مرحباً رؤوف ستور، أرغب في تصميم خاتم ${label}.`);

  return `
    <div class="karat-shelf" id="shelf-${metal}-${karatObj.v}">
      <div class="shelf-head">
        <div class="shelf-title">
          <span class="shelf-tag">${esc(label)}</span>
          <h4>قسم ${esc(label)} — ${esc(karatObj.note)}</h4>
          <small>(${countTxt})</small>
        </div>
        <button class="link-btn" type="button" data-shelf-filter="${metal}:${karatObj.v}">تصفية هذا العيار</button>
      </div>
      ${list.length
        ? `<div class="product-grid">${list.map(cardHTML).join("")}</div>`
        : `<div class="shelf-empty">
             <span>تُصاغ خواتم ${esc(label)} حالياً حسب الطلب بالوزن والمقاس الذي تختاره.</span>
             <a class="btn btn-wa btn-sm" href="${customWa}" target="_blank" rel="noopener">اطلب صياغة خاصة</a>
           </div>`}
    </div>`;
}

function renderKaratSections() {
  const silverGroup = $("#silver-group");
  const goldGroup = $("#gold-group");
  const silverBox = $("#silver-shelves");
  const goldBox = $("#gold-shelves");
  if (!silverBox || !goldBox || !state.productsReady) return;

  const silverOrdered = [...KARATS.silver].reverse(); // 999 ثم 950 ثم 925
  const goldOrdered = [...KARATS.gold];               // 18 ثم 21 ثم 24

  const tab = state.karatTab || "all";
  const [tabMetal, tabKarat] = tab === "all" ? [null, null] : tab.split(":");

  const sList = tab === "all" ? silverOrdered : (tabMetal === "silver" ? silverOrdered.filter((k) => k.v === tabKarat) : []);
  const gList = tab === "all" ? goldOrdered : (tabMetal === "gold" ? goldOrdered.filter((k) => k.v === tabKarat) : []);

  silverGroup.hidden = sList.length === 0;
  goldGroup.hidden = gList.length === 0;
  if (sList.length) silverBox.innerHTML = sList.map((k) => shelfHTML("silver", k)).join("");
  if (gList.length) goldBox.innerHTML = gList.map((k) => shelfHTML("gold", k)).join("");

  $$("#karat-tabs .karat-pill").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.karatTab === tab)));
}

function sortProducts(list) {
  const arr = [...list];
  const ts = (p) => p.createdAt?.seconds || 0;
  switch (state.sort) {
    case "price-asc": return arr.sort((a, b) => a.price - b.price);
    case "price-desc": return arr.sort((a, b) => b.price - a.price);
    case "weight-desc": return arr.sort((a, b) => (b.weight || 0) - (a.weight || 0));
    default: return arr.sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999) || ts(b) - ts(a));
  }
}

function matches(p) {
  const f = state.filters;
  if (f.gender && p.gender !== f.gender) return false;
  if (f.metal && p.metal !== f.metal) return false;
  if (f.karat) {
    const [m, k] = f.karat.split(":");
    if (p.metal !== m || String(p.karat) !== k) return false;
  }
  if (f.occasion && p.occasion !== f.occasion) return false;
  if (f.q) {
    const hay = [p.name, p.description, p.stone, karatLabel(p), GENDERS[p.gender], OCCASIONS[p.occasion], METALS[p.metal]]
      .join(" ").toLowerCase();
    const words = normalizeDigits(f.q).toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.every((w) => hay.includes(w))) return false;
  }
  return true;
}

function hasFilters() {
  const f = state.filters;
  return !!(f.gender || f.metal || f.karat || f.occasion || f.q);
}

function cardHTML(p) {
  const img = p.images?.[0] || "assets/img/hero.jpg";
  const gold = p.metal === "gold";
  const flag = p.occasion && p.occasion !== "classic" && p.occasion !== "gems" ? OCCASIONS[p.occasion] : (p.gender === "women" ? "حريمي" : "");
  return `
    <article class="p-card">
      <button class="p-media" type="button" data-view="${esc(p.id)}" aria-label="عرض تفاصيل ${esc(p.name)}">
        <img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">
        ${flag ? `<span class="p-flag">${esc(flag)}</span>` : ""}
      </button>
      <div class="p-body">
        <div class="p-meta">
          <span class="karat-badge ${gold ? "gold" : ""}">${esc(karatLabel(p))}</span>
          <span>الوزن: <span class="num">${esc(p.weight)}</span> جم تقريباً</span>
        </div>
        <button class="p-name" type="button" data-view="${esc(p.id)}" title="${esc(p.name)}">${esc(p.name)}</button>
        <div class="p-foot">
          <span class="price num">${money(p.price)}</span>
          <button class="btn btn-wa btn-sm" type="button" data-buy="${esc(p.id)}">اطلب الآن</button>
        </div>
      </div>
    </article>`;
}

function renderProducts() {
  const grid = $("#product-grid");
  if (!state.productsReady) return;
  const list = sortProducts(state.products.filter(matches));
  $("#result-count").textContent = list.length === 0 ? "لا توجد نتائج"
    : list.length === 1 ? "عرض خاتم واحد"
    : list.length === 2 ? "عرض خاتمين"
    : list.length <= 10 ? `عرض ${list.length} خواتم` : `عرض ${list.length} خاتماً`;
  $("#clear-filters").hidden = !hasFilters();

  if (!list.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <h3>مفيش خواتم مطابقة للاختيار ده حالياً</h3>
        <p>جرّب فلتر مختلف، أو اطلب التصميم اللي في بالك وهنصيغه لك حسب الطلب.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-navy" type="button" data-clear>عرض كل الخواتم</button>
          <a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink(state.settings.whatsapp, "مرحباً رؤوف ستور، عاوز خاتم بتصميم خاص.")}">اطلب تصميم خاص</a>
        </div>
      </div>`;
    return;
  }
  grid.innerHTML = list.map(cardHTML).join("");
}

function syncChips() {
  const f = state.filters;
  const none = !f.gender && !f.metal && !f.karat && !f.occasion;
  $$("#chips .chip").forEach((c) => {
    const g = c.dataset.group;
    c.setAttribute("aria-pressed", String(g === "all" ? none : f[g] === c.dataset.value));
  });
}

function setFilter(group, value) {
  if (group === "all") {
    Object.assign(state.filters, { gender: null, metal: null, karat: null, occasion: null });
  } else {
    state.filters[group] = state.filters[group] === value ? null : value;
    if (group === "karat" && state.filters.karat) state.filters.metal = null;
  }
  syncChips();
  renderProducts();
}

function applyNavFilter(spec) {
  Object.assign(state.filters, { gender: null, metal: null, karat: null, occasion: null, q: "" });
  $("#search-input").value = "";
  // الصيغة: "gender:men,metal:silver"
  spec.split(",").forEach((pair) => {
    const i = pair.indexOf(":");
    state.filters[pair.slice(0, i)] = pair.slice(i + 1);
  });
  syncChips();
  renderProducts();
}

function goToCatalog() {
  $("#catalog").scrollIntoView({ behavior: "smooth" });
}

// ================= نافذة تفاصيل المنتج =================
function sizeOptions(selected = "") {
  return `<option value="">اختر المقاس</option>` +
    RING_SIZES.map((s) => `<option value="${s.size}" ${String(selected) === String(s.size) ? "selected" : ""}>مقاس ${s.size} (قطر ${s.mm} مم)</option>`).join("") +
    `<option value="لا أعرف مقاسي" ${selected === "لا أعرف مقاسي" ? "selected" : ""}>لا أعرف مقاسي</option>`;
}

function findProduct(id) {
  return state.products.find((p) => p.id === id) || DEFAULT_PRODUCTS.find((p) => p.id === id);
}

function openProduct(id) {
  const p = findProduct(id);
  if (!p) return;
  state.current = p;
  const imgs = p.images?.length ? p.images : ["assets/img/hero.jpg"];
  const main = $("#pm-main");
  main.classList.remove("zoomed");
  setMainImage(imgs[0], p.name);
  $("#pm-thumbs").innerHTML = imgs.length > 1 ? imgs.map((src, i) => `
    <button type="button" data-thumb="${esc(src)}" aria-current="${i === 0}" aria-label="الصورة ${i + 1}">
      <img src="${esc(src)}" alt="">
    </button>`).join("") : "";
  $("#pm-badges").innerHTML = `
    <span class="karat-badge ${p.metal === "gold" ? "gold" : ""}">${esc(karatLabel(p))}</span>
    <span class="karat-badge">${esc(GENDERS[p.gender] || "")}</span>
    ${p.occasion ? `<span class="karat-badge">${esc(OCCASIONS[p.occasion] || "")}</span>` : ""}`;
  $("#pm-title").textContent = p.name;
  $("#pm-price").textContent = money(p.price);
  $("#pm-desc").textContent = p.description || "";
  $("#pm-specs").innerHTML = `
    <tr><th>المعدن</th><td>${esc(METALS[p.metal] || "")}</td></tr>
    <tr><th>العيار</th><td>${esc(karatFull(p))}</td></tr>
    <tr><th>الوزن التقريبي</th><td><span class="num">${esc(p.weight)}</span> جرام</td></tr>
    <tr><th>الحجر / النقش</th><td>${esc(p.stone || "بدون")}</td></tr>
    <tr><th>إمكانية النقش</th><td>${p.engraving ? "متاح نقش اسم أو تاريخ" : "غير متاح لهذا التصميم"}</td></tr>`;
  $("#pm-size").innerHTML = sizeOptions();
  $("#pm-size-field").classList.remove("invalid");
  const inq = $("#pm-wa-inquiry");
  if (inq) inq.href = waLink(state.settings.whatsapp, buildInquiryMessage(p));
  openDialog("#product-dialog");
}

function setMainImage(src, alt) {
  const img = $("#pm-img");
  img.src = src;
  img.alt = alt || "";
}

function readPmSize() {
  const v = $("#pm-size").value;
  $("#pm-size-field").classList.toggle("invalid", !v);
  if (!v) $("#pm-size").focus();
  return v;
}

// ================= السلة =================
function loadCart() {
  try { return JSON.parse(localStorage.getItem("raouf_cart") || "[]"); } catch { return []; }
}
function saveCart() {
  localStorage.setItem("raouf_cart", JSON.stringify(state.cart));
  renderCartCount();
}
function itemFromProduct(p, size = "", qty = 1) {
  return {
    productId: p.id, name: p.name, price: Number(p.price) || 0, image: p.images?.[0] || "assets/img/hero.jpg",
    metal: p.metal, karat: String(p.karat), size, qty
  };
}
function syncCartWithProducts() {
  if (state.usingDefaults && !state.products.length) return;
  let changed = false;
  state.cart = state.cart.filter((it) => {
    const p = findProduct(it.productId);
    if (!p) { changed = true; return false; }
    if (p.price !== it.price || p.name !== it.name) { Object.assign(it, { price: Number(p.price), name: p.name }); changed = true; }
    return true;
  });
  if (changed) saveCart();
}
function addToCart(p, size) {
  const existing = state.cart.find((it) => it.productId === p.id && it.size === size);
  if (existing) existing.qty = Math.min(existing.qty + 1, 10);
  else state.cart.push(itemFromProduct(p, size));
  saveCart();
  toast(`تمت إضافة «${p.name}» إلى السلة`);
}
function renderCartCount() {
  const n = state.cart.reduce((s, it) => s + it.qty, 0);
  const b = $("#cart-count");
  b.textContent = n;
  b.hidden = n === 0;
}
function lineItemHTML(it, i, { editableSize }) {
  return `
    <div class="line-item">
      <img src="${esc(it.image)}" alt="">
      <div>
        <h4>${esc(it.name)}</h4>
        <div class="li-meta">${esc(karatLabel(it))} — <span class="num">${money(it.price)}</span></div>
        <div class="li-controls">
          ${editableSize
            ? `<label class="sr-only" for="size-${i}">مقاس ${esc(it.name)}</label><select id="size-${i}" data-size="${i}">${sizeOptions(it.size)}</select>`
            : `<span class="li-meta">المقاس: ${esc(it.size)}</span>`}
          <span class="qty">
            <button type="button" data-qty="${i}" data-d="1" aria-label="زيادة الكمية">+</button>
            <span class="num">${it.qty}</span>
            <button type="button" data-qty="${i}" data-d="-1" aria-label="تقليل الكمية">−</button>
          </span>
        </div>
      </div>
      <div class="li-side">
        <span class="price num" style="font-size:15px">${money(it.price * it.qty)}</span>
        <button type="button" class="li-remove" data-remove="${i}" aria-label="حذف ${esc(it.name)}"><span class="icon">delete</span></button>
      </div>
    </div>`;
}
function renderCart() {
  const box = $("#cart-items");
  if (!state.cart.length) {
    box.innerHTML = `<div class="empty-state"><h3>السلة فاضية</h3><p>اختار الخاتم اللي يعجبك من التشكيلة وأضفه هنا.</p><button class="btn btn-navy" type="button" data-shop>تصفح التشكيلة</button></div>`;
    $("#cart-total-row").hidden = true;
    $("#cart-checkout").disabled = true;
    return;
  }
  box.innerHTML = state.cart.map((it, i) => lineItemHTML(it, i, { editableSize: true })).join("");
  $("#cart-total").textContent = money(state.cart.reduce((s, it) => s + it.price * it.qty, 0));
  $("#cart-total-row").hidden = false;
  $("#cart-checkout").disabled = false;
}

// ================= إتمام الطلب =================
function openCheckout(items, source) {
  state.checkout = { items: items.map((it) => ({ ...it })), source };
  renderCheckoutItems();
  $("#co-error").hidden = true;
  $$("#checkout-form .field").forEach((f) => f.classList.remove("invalid"));
  // استرجاع بيانات العميل من آخر طلب لتسهيل الطلب التالي
  try {
    const last = JSON.parse(localStorage.getItem("raouf_customer") || "null");
    if (last) {
      if (!$("#co-name").value) $("#co-name").value = last.name || "";
      if (!$("#co-phone").value) $("#co-phone").value = last.phone || "";
      if (!$("#co-address").value) $("#co-address").value = last.address || "";
    }
  } catch {}
  openDialog("#checkout-dialog");
}
function renderCheckoutItems() {
  const items = state.checkout.items;
  $("#co-items").innerHTML = items.map((it, i) => lineItemHTML(it, i, { editableSize: true })).join("");
  $("#co-total").textContent = money(items.reduce((s, it) => s + it.price * it.qty, 0));
}

function validateCheckout() {
  let ok = true;
  const set = (id, valid) => { $(id).closest(".field").classList.toggle("invalid", !valid); if (!valid && ok) $(id).focus(); ok = ok && valid; };
  const name = $("#co-name").value.trim();
  const phone = normalizeEgPhone($("#co-phone").value);
  const address = $("#co-address").value.trim();
  set("#co-name", name.length >= 3);
  set("#co-phone", !!phone);
  set("#co-address", address.length >= 10);
  let sizesOk = true;
  state.checkout.items.forEach((it, i) => {
    const sel = $(`#co-items select[data-size="${i}"]`);
    const valid = !!it.size;
    sel?.classList.toggle("invalid", !valid);
    if (!valid) sizesOk = false;
  });
  const errBox = $("#co-error");
  if (!sizesOk) {
    errBox.textContent = "اختر مقاس كل خاتم في ملخص الطلب (أو «لا أعرف مقاسي»).";
    errBox.hidden = false;
    ok = false;
  } else if (!state.checkout.items.length) {
    errBox.textContent = "الطلب فاضي. أضف خاتماً واحداً على الأقل.";
    errBox.hidden = false;
    ok = false;
  } else errBox.hidden = true;
  return ok ? { name, phone, address, notes: $("#co-notes").value.trim() } : null;
}

/** يفتح نافذة فارغة فوراً (داخل ضغطة المستخدم) حتى لا يمنعها المتصفح، ثم نوجّهها لواتساب بعد الحفظ */
function preOpenWindow() {
  const w = window.open("", "_blank");
  if (w) {
    try {
      w.document.write('<html dir="rtl"><head><meta charset="utf-8"><title>رؤوف ستور</title></head><body style="font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0;background:#0E1A2B;color:#C6A15B"><p style="font-size:20px">جارٍ فتح واتساب…</p></body></html>');
    } catch {}
  }
  return w;
}

async function submitOrder(e, mode = "site") {
  if (e) e.preventDefault();
  const data = validateCheckout();
  if (!data) return;

  const btnSite = $("#co-submit");
  const btnWa = $("#co-submit-wa");
  const activeBtn = mode === "whatsapp" ? btnWa : btnSite;
  const origHTML = activeBtn.innerHTML;
  btnSite.disabled = true;
  if (btnWa) btnWa.disabled = true;
  activeBtn.innerHTML = `<span class="spinner"></span> جارٍ تسجيل الطلب…`;
  const waWin = mode === "whatsapp" ? preOpenWindow() : null;

  const items = state.checkout.items.map((it) => ({
    productId: String(it.productId), name: it.name, metal: it.metal, karat: String(it.karat),
    karatLabel: karatLabel(it), size: String(it.size), qty: Number(it.qty), price: Number(it.price)
  }));
  const total = items.reduce((s, it) => s + it.price * it.qty, 0);
  const order = {
    items, total,
    customer: { name: data.name, phone: data.phone, address: data.address },
    notes: data.notes, status: "new",
    orderChannel: mode
  };

  try {
    const orderNumber = await runTransaction(db, async (tx) => {
      const counterRef = doc(db, "counters", "orders");
      const snap = await tx.get(counterRef);
      const next = (snap.exists() ? Number(snap.data().value) || 0 : 0) + 1;
      tx.set(counterRef, { value: next });
      tx.set(doc(collection(db, "orders")), { ...order, orderNumber: next, createdAt: serverTimestamp() });
      return next;
    });

    localStorage.setItem("raouf_customer", JSON.stringify({ name: data.name, phone: data.phone, address: data.address }));
    if (state.checkout.source === "cart") { state.cart = []; saveCart(); }
    $("#co-notes").value = "";

    const url = waLink(state.settings.whatsapp, buildOrderMessage({ ...order, orderNumber }));
    if (waWin && !waWin.closed) waWin.location.href = url;
    closeDialog("#checkout-dialog");
    showThanks({
      title: "تم تسجيل طلبك على الموقع بنجاح!",
      number: `#${orderNumber}`,
      text: mode === "whatsapp"
        ? `شكراً يا ${data.name.split(" ")[0]}! تم حفظ طلبك في النظام وتجهيز نسخة واتساب، وهنتواصل معاك على ${data.phone}.`
        : `شكراً يا ${data.name.split(" ")[0]}! طلبك اتسجل تلقائياً في نظام رؤوف ستور وهنبدأ في تجهيزه والتواصل معاك على ${data.phone}.`,
      url, icon: "workspace_premium"
    });
  } catch (err) {
    console.error(err);
    if (waWin && !waWin.closed) waWin.close();
    const box = $("#co-error");
    box.textContent = navigator.onLine
      ? "تعذر حفظ الطلب الآن. تأكد من الاتصال وحاول مرة أخرى، أو تواصل معنا من أسفل الموقع."
      : "أنت غير متصل بالإنترنت. اتصل بالإنترنت ثم اضغط «تأكيد وتسجيل الطلب» مرة أخرى.";
    box.hidden = false;
  } finally {
    btnSite.disabled = false;
    if (btnWa) btnWa.disabled = false;
    activeBtn.innerHTML = origHTML;
  }
}

function showThanks({ title, number, text, url, icon }) {
  $("#th-title").textContent = title;
  $("#th-number").textContent = number || "";
  $("#th-number").hidden = !number;
  $("#th-text").textContent = text;
  $("#th-wa").href = url;
  $("#th-icon").textContent = icon;
  openDialog("#thanks-dialog");
}

// ================= التقييمات =================
function pendingLocal() {
  try { return JSON.parse(localStorage.getItem("raouf_my_reviews") || "[]"); } catch { return []; }
}
function savePendingLocal(list) {
  localStorage.setItem("raouf_my_reviews", JSON.stringify(list.slice(-10)));
}

function listenReviews() {
  onSnapshot(query(collection(db, "reviews"), where("approved", "==", true)), (snap) => {
    state.reviews = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    // إزالة تقييماتي المحلية بعد ظهورها رسمياً
    const ids = new Set(state.reviews.map((r) => r.id));
    savePendingLocal(pendingLocal().filter((r) => !ids.has(r.id)));
    renderReviews();
  }, (err) => {
    console.warn("تعذر تحميل التقييمات:", err);
    renderReviews();
  });
}

function renderReviews() {
  const mine = pendingLocal().map((r) => ({ ...r, pending: true, createdAt: { seconds: r.ts / 1000 } }));
  const all = [...mine, ...state.reviews];
  const total = all.length;
  const avg = total ? all.reduce((s, r) => s + Number(r.rating), 0) / total : 0;
  $("#avg-rating").textContent = avg.toFixed(1);
  $("#avg-stars").innerHTML = starsHTML(avg);
  $("#reviews-total").textContent = total;

  const avgOf = (field) => {
    const vals = all.map((r) => Number(r[field])).filter((n) => n >= 1 && n <= 5);
    return vals.length ? `${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)} / 5` : null;
  };
  const tAvg = avgOf("treatmentRating"), sAvg = avgOf("serviceRating"), qAvg = avgOf("qualityRating");
  const bd = $("#score-breakdown");
  if (bd) {
    const hasAny = !!(tAvg || sAvg || qAvg);
    bd.hidden = !hasAny;
    if (hasAny) {
      $("#avg-treatment").textContent = tAvg || "—";
      $("#avg-service").textContent = sAvg || "—";
      $("#avg-quality").textContent = qAvg || "—";
    }
  }

  const list = $("#reviews-list");
  if (!total) {
    list.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>كن أول من يقيّم رؤوف ستور</h3><p>قيّم المعاملة وخدمة العملاء والتواصل، وتقييمك هيظهر هنا.</p></div>`;
    return;
  }
  const shown = all.slice(0, state.reviewsShown);
  list.innerHTML = shown.map((r) => {
    const tags = [
      r.treatmentRating ? `<span class="review-tag">المعاملة: <b>${esc(r.treatmentRating)}/5</b></span>` : "",
      r.serviceRating ? `<span class="review-tag">خدمة العملاء والتواصل: <b>${esc(r.serviceRating)}/5</b></span>` : "",
      r.qualityRating ? `<span class="review-tag">جودة الخامة: <b>${esc(r.qualityRating)}/5</b></span>` : ""
    ].filter(Boolean).join("");
    return `
      <article class="review-card">
        <header>
          ${starsHTML(r.rating)}
          ${r.pending ? `<span class="pending-tag">بانتظار مراجعة المتجر</span>` : `<time>${esc(timeAgo(r.createdAt))}</time>`}
        </header>
        ${tags ? `<div class="review-tags">${tags}</div>` : ""}
        <p>${esc(r.comment)}</p>
        ${r.reply ? `<div class="reply"><b>رد رؤوف ستور</b>${esc(r.reply)}</div>` : ""}
        <span class="who">${esc(r.name)}</span>
      </article>`;
  }).join("") +
    (all.length > state.reviewsShown ? `<button class="btn btn-outline reviews-more" type="button" id="reviews-more">عرض تقييمات أكثر (${all.length - state.reviewsShown})</button>` : "");
}

async function submitReview(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const rating = Number(form.querySelector('input[name="rating"]:checked')?.value || 0);
  const treatmentRating = Number(form.querySelector('input[name="treatmentRating"]:checked')?.value || 0);
  const serviceRating = Number(form.querySelector('input[name="serviceRating"]:checked')?.value || 0);
  const qualityRating = Number(form.querySelector('input[name="qualityRating"]:checked')?.value || 0);
  const name = $("#rv-name").value.trim();
  const comment = $("#rv-comment").value.trim();
  $("#rating-field").classList.toggle("invalid", !rating);
  $("#rv-name").closest(".field").classList.toggle("invalid", name.length < 2);
  $("#rv-comment").closest(".field").classList.toggle("invalid", comment.length < 2);
  if (!rating || name.length < 2 || comment.length < 2) return;

  const btn = $("#review-submit");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> جارٍ الإرسال…`;
  const approved = state.settings.autoApproveReviews === true;

  const payload = {
    name, rating, comment, approved, reply: "", createdAt: serverTimestamp()
  };
  if (treatmentRating) payload.treatmentRating = treatmentRating;
  if (serviceRating) payload.serviceRating = serviceRating;
  if (qualityRating) payload.qualityRating = qualityRating;

  try {
    const ref = await addDoc(collection(db, "reviews"), payload);
    if (!approved) {
      savePendingLocal([...pendingLocal(), {
        id: ref.id, name, rating, comment,
        ...(treatmentRating ? { treatmentRating } : {}),
        ...(serviceRating ? { serviceRating } : {}),
        ...(qualityRating ? { qualityRating } : {}),
        ts: Date.now()
      }]);
    }
    renderReviews();
    form.reset();

    const url = waLink(state.settings.whatsapp, buildReviewMessage({ name, rating, treatmentRating, serviceRating, qualityRating, comment }));
    showThanks({
      title: "شكراً على تقييمك وكلمتك الحلوة!",
      text: approved ? "تقييمك اتسجل وظهر في قسم التقييمات." : "تقييمك اتسجل في الموقع وهيظهر للجميع بعد مراجعة الإدارة.",
      url, icon: "favorite"
    });
  } catch (err) {
    console.error(err);
    toast("تعذر إرسال التقييم الآن. حاول مرة أخرى بعد قليل.", "err");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="icon">send</span> إرسال التقييم`;
  }
}

// ================= النوافذ =================
function openDialog(sel) {
  const d = $(sel);
  if (!d.open) d.showModal();
}
function closeDialog(sel) {
  const d = $(sel);
  if (d.open) d.close();
}

// ================= الأحداث =================
function bindEvents() {
  // إغلاق النوافذ
  $$("dialog").forEach((d) => {
    d.addEventListener("click", (e) => {
      if (e.target === d || e.target.closest("[data-close]")) d.close();
    });
  });

  // القائمة على الموبايل
  $("#menu-toggle").addEventListener("click", () => {
    const nav = $("#main-nav");
    const open = nav.classList.toggle("open");
    $("#menu-toggle").setAttribute("aria-expanded", String(open));
    $("#menu-toggle .icon").textContent = open ? "close" : "menu";
  });
  $$(".main-nav a").forEach((a) => a.addEventListener("click", () => {
    $("#main-nav").classList.remove("open");
    $("#menu-toggle").setAttribute("aria-expanded", "false");
    $("#menu-toggle .icon").textContent = "menu";
  }));

  // روابط القائمة التي تطبّق فلتر
  $$("[data-nav-filter]").forEach((a) => a.addEventListener("click", () => applyNavFilter(a.dataset.navFilter)));

  // البحث
  $("#search-toggle").addEventListener("click", () => {
    const bar = $("#search-bar");
    bar.hidden = !bar.hidden;
    $("#search-toggle").setAttribute("aria-expanded", String(!bar.hidden));
    if (!bar.hidden) $("#search-input").focus();
  });
  $("#search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.filters.q = $("#search-input").value.trim();
    renderProducts();
    goToCatalog();
  });
  $("#search-input").addEventListener("input", (e) => {
    state.filters.q = e.target.value.trim();
    renderProducts();
  });

  // الفلاتر
  $("#chips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip");
    if (c) setFilter(c.dataset.group, c.dataset.value);
  });
  $("#clear-filters").addEventListener("click", () => {
    state.filters.q = "";
    $("#search-input").value = "";
    setFilter("all");
  });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderProducts(); });
  $$(".prof-card").forEach((c) => c.addEventListener("click", () => {
    Object.assign(state.filters, { gender: null, metal: null, karat: null, occasion: c.dataset.occasion });
    syncChips(); renderProducts(); goToCatalog();
  }));
  $$(".karat-opt").forEach((b) => b.addEventListener("click", () => {
    Object.assign(state.filters, { metal: null, karat: b.dataset.karat, occasion: null });
    syncChips(); renderProducts(); goToCatalog();
  }));

  // تبويبات أقسام العيارات
  $("#karat-tabs")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-karat-tab]");
    if (!b) return;
    state.karatTab = b.dataset.karatTab;
    renderKaratSections();
  });
  $$("[data-jump-karat]").forEach((a) => a.addEventListener("click", () => {
    state.karatTab = a.dataset.jumpKarat;
    renderKaratSections();
  }));

  // كروت المنتجات في الكتالوج وفي أقسام العيارات
  const handleProductClick = (e) => {
    if (e.target.closest("[data-clear]")) { state.filters.q = ""; $("#search-input").value = ""; setFilter("all"); return; }
    const shelfFilter = e.target.closest("[data-shelf-filter]");
    if (shelfFilter) {
      Object.assign(state.filters, { gender: null, metal: null, karat: shelfFilter.dataset.shelfFilter, occasion: null, q: "" });
      $("#search-input").value = "";
      syncChips(); renderProducts(); goToCatalog();
      return;
    }
    const view = e.target.closest("[data-view]");
    if (view) return openProduct(view.dataset.view);
    const buy = e.target.closest("[data-buy]");
    if (buy) {
      const p = findProduct(buy.dataset.buy);
      if (p) openCheckout([itemFromProduct(p)], "direct");
    }
  };
  $("#product-grid").addEventListener("click", handleProductClick);
  $("#karat-sections")?.addEventListener("click", handleProductClick);

  // نافذة المنتج
  $("#pm-thumbs").addEventListener("click", (e) => {
    const t = e.target.closest("[data-thumb]");
    if (!t) return;
    $$("#pm-thumbs button").forEach((b) => b.setAttribute("aria-current", String(b === t)));
    $("#pm-main").classList.remove("zoomed");
    setMainImage(t.dataset.thumb, state.current?.name);
  });
  const main = $("#pm-main");
  const toggleZoom = (e) => {
    main.classList.toggle("zoomed");
    if (e && main.classList.contains("zoomed")) moveZoom(e);
  };
  const moveZoom = (e) => {
    if (!main.classList.contains("zoomed") || e.clientX === undefined) return;
    const r = main.getBoundingClientRect();
    $("#pm-img").style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  };
  main.addEventListener("click", toggleZoom);
  main.addEventListener("mousemove", moveZoom);
  main.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleZoom(); } });

  $("#pm-size").addEventListener("change", () => $("#pm-size-field").classList.remove("invalid"));
  $("#pm-order").addEventListener("click", () => {
    const size = readPmSize();
    if (!size) return;
    closeDialog("#product-dialog");
    openCheckout([itemFromProduct(state.current, size)], "direct");
  });
  $("#pm-add").addEventListener("click", () => {
    const size = readPmSize();
    if (!size) return;
    addToCart(state.current, size);
    closeDialog("#product-dialog");
  });

  // السلة
  $("#cart-open").addEventListener("click", () => { renderCart(); openDialog("#cart-dialog"); });
  $("#cart-dialog").addEventListener("click", (e) => {
    if (e.target.closest("[data-shop]")) { closeDialog("#cart-dialog"); goToCatalog(); return; }
    const q = e.target.closest("[data-qty]");
    if (q) {
      const it = state.cart[q.dataset.qty];
      it.qty = Math.max(1, Math.min(10, it.qty + Number(q.dataset.d)));
      saveCart(); renderCart(); return;
    }
    const r = e.target.closest("[data-remove]");
    if (r) { state.cart.splice(Number(r.dataset.remove), 1); saveCart(); renderCart(); }
  });
  $("#cart-dialog").addEventListener("change", (e) => {
    const s = e.target.closest("[data-size]");
    if (s) { state.cart[s.dataset.size].size = s.value; saveCart(); }
  });
  $("#cart-checkout").addEventListener("click", () => {
    if (!state.cart.length) return;
    closeDialog("#cart-dialog");
    openCheckout(state.cart, "cart");
  });

  // ملخص الطلب داخل نافذة الإتمام
  $("#co-items").addEventListener("click", (e) => {
    const items = state.checkout.items;
    const q = e.target.closest("[data-qty]");
    if (q) {
      const it = items[q.dataset.qty];
      it.qty = Math.max(1, Math.min(10, it.qty + Number(q.dataset.d)));
      renderCheckoutItems(); return;
    }
    const r = e.target.closest("[data-remove]");
    if (r) {
      items.splice(Number(r.dataset.remove), 1);
      if (!items.length) { closeDialog("#checkout-dialog"); toast("تم إلغاء الطلب لأنه أصبح فاضياً."); return; }
      renderCheckoutItems();
    }
  });
  $("#co-items").addEventListener("change", (e) => {
    const s = e.target.closest("[data-size]");
    if (s) { state.checkout.items[s.dataset.size].size = s.value; s.classList.remove("invalid"); }
  });
  $$("#checkout-form input, #checkout-form textarea").forEach((el) =>
    el.addEventListener("input", () => el.closest(".field")?.classList.remove("invalid")));
  $("#checkout-form").addEventListener("submit", (e) => submitOrder(e, "site"));
  $("#co-submit-wa")?.addEventListener("click", () => submitOrder(null, "whatsapp"));

  // التقييمات
  $("#review-form").addEventListener("submit", submitReview);
  $$('#review-form input[name="rating"]').forEach((r) => r.addEventListener("change", () => $("#rating-field").classList.remove("invalid")));
  $$("#rv-name, #rv-comment").forEach((el) => el.addEventListener("input", () => el.closest(".field").classList.remove("invalid")));
  $("#reviews-list").addEventListener("click", (e) => {
    if (e.target.closest("#reviews-more")) { state.reviewsShown += 6; renderReviews(); }
  });
}

// ================= التشغيل =================
function init() {
  $("#year").textContent = new Date().getFullYear();
  $("#size-guide-table").innerHTML =
    `<tr><th>المقاس</th>${RING_SIZES.map((s) => `<td class="num">${s.size}</td>`).join("")}</tr>` +
    `<tr><th>القطر (مم)</th>${RING_SIZES.map((s) => `<td class="num">${s.mm}</td>`).join("")}</tr>`;
  applyPhone();
  renderCartCount();
  renderReviews();
  bindEvents();
  loadSettings();
  listenProducts();
  listenReviews();
}

init();
