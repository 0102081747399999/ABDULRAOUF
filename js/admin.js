// ===== رؤوف ستور — لوحة تحكم المالك =====
import {
  db, collection, doc, getDoc, addDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, serverTimestamp, writeBatch
} from "./firebase.js";
import {
  auth, storage, signInWithEmailAndPassword, onAuthStateChanged, signOut,
  sendPasswordResetEmail, ref, uploadBytes, getDownloadURL
} from "./firebase-admin.js";
import {
  DEFAULT_WHATSAPP, DEFAULT_PRODUCTS, KARATS, GENDERS, OCCASIONS, STATUSES,
  karatLabel, money, esc, starsHTML, timeAgo, formatDateTime,
  normalizeEgPhone, normalizeDigits, toIntlPhone, waLink, toast
} from "./shared.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const state = {
  user: null,
  orders: [],
  products: [],
  reviews: [],
  settings: { whatsapp: DEFAULT_WHATSAPP, autoApproveReviews: false },
  unsubs: [],
  editingId: null,
  formImages: [],
  uploading: false
};

// ================= تسجيل الدخول =================
function authErrorArabic(code) {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case "auth/invalid-email":
      return "صيغة البريد الإلكتروني غير صحيحة.";
    case "auth/too-many-requests":
      return "محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مرة أخرى.";
    case "auth/network-request-failed":
      return "تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.";
    default:
      return "تعذر تسجيل الدخول. تأكد من تفعيل Email/Password في Firebase Authentication.";
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const email = $("#login-email").value.trim();
  const pass = $("#login-pass").value;
  $("#login-email").closest(".field").classList.toggle("invalid", !email.includes("@"));
  $("#login-pass").closest(".field").classList.toggle("invalid", !pass);
  if (!email.includes("@") || !pass) return;

  const btn = $("#login-submit");
  const errBox = $("#login-error");
  errBox.hidden = true;
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> جارٍ التحقق…`;

  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    console.error(err);
    errBox.textContent = authErrorArabic(err.code);
    errBox.hidden = false;
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="icon">lock_open</span> دخول لوحة التحكم`;
  }
}

async function handleResetPassword() {
  const email = $("#login-email").value.trim();
  const errBox = $("#login-error");
  if (!email || !email.includes("@")) {
    errBox.textContent = "اكتب البريد الإلكتروني أولاً ثم اضغط «نسيت كلمة المرور».";
    errBox.hidden = false;
    $("#login-email").focus();
    return;
  }
  errBox.hidden = true;
  try {
    await sendPasswordResetEmail(auth, email);
    toast("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.");
  } catch (err) {
    errBox.textContent = authErrorArabic(err.code);
    errBox.hidden = false;
  }
}

function stopListeners() {
  state.unsubs.forEach((u) => { try { u(); } catch {} });
  state.unsubs = [];
}

function showPermWarning(err) {
  const box = $("#perm-warning");
  if (err?.code === "permission-denied") {
    box.innerHTML = `<strong>تنبيه صلاحيات Firestore:</strong> تم تسجيل الدخول بنجاح، لكن قواعد الأمان ترفض قراءة البيانات. انسخ محتوى ملف <code>firestore.rules</code> في Firebase Console ← Firestore Database ← Rules ثم اضغط Publish.`;
    box.hidden = false;
  }
}

// ================= تحميل البيانات الحية =================
async function startDashboard(user) {
  state.user = user;
  $("#auth-view").hidden = true;
  $("#dash-view").hidden = false;
  $("#perm-warning").hidden = true;
  $("#admin-account").textContent = `مسجّل الدخول: ${user.email}`;
  $("#admin-uid").textContent = user.uid;

  stopListeners();

  // الإعدادات
  try {
    const snap = await getDoc(doc(db, "settings", "store"));
    if (snap.exists()) Object.assign(state.settings, snap.data());
  } catch (err) { showPermWarning(err); }
  $("#set-whatsapp").value = state.settings.whatsapp || DEFAULT_WHATSAPP;
  $("#set-auto-approve").checked = state.settings.autoApproveReviews === true;

  // الطلبات (مع تنبيه فوري للمالك عند تسجيل أي طلب جديد على الموقع)
  let ordersBooted = false;
  const knownOrders = new Set();
  state.unsubs.push(onSnapshot(collection(db, "orders"), (snap) => {
    const fresh = [];
    snap.docs.forEach((d) => {
      if (ordersBooted && !knownOrders.has(d.id)) fresh.push(d.data());
      knownOrders.add(d.id);
    });
    ordersBooted = true;
    state.orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.orderNumber || 0) - (a.orderNumber || 0) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderStats();
    renderOrders();
    fresh.forEach((o) => toast(`تم تسجيل طلب جديد #${o.orderNumber || ""} من ${o.customer?.name || "عميل"}!`));
  }, showPermWarning));

  // المنتجات
  state.unsubs.push(onSnapshot(collection(db, "products"), (snap) => {
    state.products = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderStats();
    renderProducts();
  }, showPermWarning));

  // التقييمات
  state.unsubs.push(onSnapshot(collection(db, "reviews"), (snap) => {
    state.reviews = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderStats();
    renderReviews();
  }, showPermWarning));
}

// ================= الإحصائيات =================
function renderStats() {
  const newCount = state.orders.filter((o) => o.status === "new").length;
  const doneCount = state.orders.filter((o) => o.status === "completed").length;
  const pendingReviews = state.reviews.filter((r) => !r.approved).length;
  const approvedReviews = state.reviews.filter((r) => r.approved);
  const avg = approvedReviews.length
    ? approvedReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / approvedReviews.length
    : (state.reviews.length ? state.reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / state.reviews.length : 0);

  $("#st-new").textContent = newCount;
  $("#st-done").textContent = doneCount;
  $("#st-orders").textContent = state.orders.length;
  $("#st-products").textContent = state.products.length;
  $("#st-rating").textContent = `${avg.toFixed(1)} ★ (${state.reviews.length})`;

  const bOrders = $("#tab-new-orders");
  bOrders.textContent = newCount;
  bOrders.hidden = newCount === 0;

  const bReviews = $("#tab-pending-reviews");
  bReviews.textContent = pendingReviews;
  bReviews.hidden = pendingReviews === 0;
}

// ================= إدارة الطلبات =================
function customerFollowupMsg(o) {
  const st = STATUSES[o.status] || o.status;
  const firstItem = o.items?.[0]?.name || "طلبك";
  return `أهلاً أستاذ ${o.customer?.name || ""}، معاك إدارة رؤوف ستور بخصوص طلبك رقم #${o.orderNumber} (${firstItem}).\nحالة الطلب الحالية: ${st}.`;
}

function renderOrders() {
  const q = normalizeDigits($("#order-search").value.trim()).toLowerCase();
  const stFilter = $("#order-status-filter").value;
  const list = state.orders.filter((o) => {
    if (stFilter !== "all" && o.status !== stFilter) return false;
    if (!q) return true;
    const hay = [
      `#${o.orderNumber}`, o.orderNumber, o.customer?.name, o.customer?.phone, o.customer?.address,
      o.notes, ...(o.items || []).map((it) => `${it.name} ${it.karatLabel}`)
    ].join(" ").toLowerCase();
    return hay.includes(q);
  });

  const tbody = $("#orders-tbody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:42px;color:var(--muted)">لا توجد طلبات مطابقة حالياً.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((o) => {
    const itemsHTML = (o.items || []).map((it) =>
      `<div><strong>${esc(it.name)}</strong>${it.qty > 1 ? ` × ${it.qty}` : ""}<small>${esc(it.karatLabel || karatLabel(it))} — مقاس: ${esc(it.size)}</small></div>`
    ).join("");
    const waUrl = o.customer?.phone ? waLink(o.customer.phone, customerFollowupMsg(o)) : "#";
    const telUrl = o.customer?.phone ? `tel:+${toIntlPhone(o.customer.phone)}` : "#";
    return `
      <tr>
        <td data-label="رقم الطلب">
          <span class="order-no num">#${esc(o.orderNumber || "—")}</span>
          <small>${esc(formatDateTime(o.createdAt))}</small>
          <small style="color:var(--gold-deep)">${o.orderChannel === "whatsapp" ? "الموقع + واتساب" : "مسجّل على الموقع"}</small>
        </td>
        <td data-label="بيانات العميل">
          <strong>${esc(o.customer?.name || "")}</strong>
          <small class="num">${esc(o.customer?.phone || "")}</small>
          <small>${esc(o.customer?.address || "")}</small>
        </td>
        <td data-label="المنتجات والمقاس">
          ${itemsHTML}
          ${o.notes ? `<small style="color:var(--gold-deep)">ملاحظات: ${esc(o.notes)}</small>` : ""}
        </td>
        <td data-label="الإجمالي"><strong class="num">${money(o.total)}</strong></td>
        <td data-label="حالة الطلب">
          <label class="sr-only" for="st-${esc(o.id)}">حالة الطلب #${esc(o.orderNumber)}</label>
          <select id="st-${esc(o.id)}" class="status-select" data-order-status="${esc(o.id)}" data-status="${esc(o.status || "new")}">
            ${Object.entries(STATUSES).map(([k, label]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </td>
        <td data-label="إجراءات">
          <div class="row-actions">
            <a class="btn btn-wa btn-sm" href="${waUrl}" target="_blank" rel="noopener"><span class="icon" style="font-size:18px">chat</span> واتساب</a>
            <a class="btn btn-outline btn-sm" href="${telUrl}" aria-label="اتصال بالعميل"><span class="icon" style="font-size:18px">call</span> اتصال</a>
            <button class="btn btn-danger btn-sm" type="button" data-delete-order="${esc(o.id)}" aria-label="حذف الطلب #${esc(o.orderNumber)}"><span class="icon" style="font-size:18px">delete</span></button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

// ================= إدارة المنتجات =================
function renderProducts() {
  const q = normalizeDigits($("#product-search").value.trim()).toLowerCase();
  const list = state.products.filter((p) => {
    if (!q) return true;
    const hay = [p.name, p.stone, karatLabel(p), GENDERS[p.gender], OCCASIONS[p.occasion]].join(" ").toLowerCase();
    return hay.includes(q);
  });

  const box = $("#admin-products");
  if (!state.products.length) {
    box.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <h3>قاعدة بيانات المنتجات فاضية حالياً</h3>
        <p>المتجر يعرض التشكيلة الافتراضية مؤقتاً. يمكنك رفع الـ 8 خواتم الافتراضية إلى Firebase بضغطة واحدة أو إضافة خاتم جديد.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-gold" type="button" data-seed><span class="icon">cloud_upload</span> رفع التشكيلة الافتراضية</button>
          <button class="btn btn-navy" type="button" data-add-product><span class="icon">add</span> إضافة خاتم جديد</button>
        </div>
      </div>`;
    return;
  }
  if (!list.length) {
    box.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>لا توجد منتجات مطابقة للبحث</h3></div>`;
    return;
  }

  box.innerHTML = list.map((p) => {
    const img = p.images?.[0] || "assets/img/hero.jpg";
    const gold = p.metal === "gold";
    return `
      <article class="ap-card ${p.active === false ? "inactive" : ""}">
        <img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">
        <div class="ap-body">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="karat-badge ${gold ? "gold" : ""}">${esc(karatLabel(p))}</span>
            <span class="muted" style="font-size:12.5px">${esc(GENDERS[p.gender] || "")} • ${esc(p.weight)} جم</span>
          </div>
          <h3>${esc(p.name)}</h3>
          <div class="price num" style="font-size:16px">${money(p.price)}</div>
          <small class="muted">${esc(OCCASIONS[p.occasion] || "")} ${p.active === false ? "— مخفي" : ""}</small>
          <div class="ap-actions">
            <button class="btn btn-outline btn-sm" type="button" data-edit-product="${esc(p.id)}"><span class="icon" style="font-size:17px">edit</span> تعديل</button>
            <button class="btn btn-danger btn-sm" type="button" data-delete-product="${esc(p.id)}" aria-label="حذف ${esc(p.name)}" style="flex:0 0 auto"><span class="icon" style="font-size:17px">delete</span></button>
          </div>
        </div>
      </article>`;
  }).join("");
}

function populateKaratSelect(metal, selected = "") {
  const opts = KARATS[metal] || KARATS.silver;
  const sel = $("#pf-karat");
  sel.innerHTML = opts.map((k) =>
    `<option value="${k.v}" ${String(selected) === k.v ? "selected" : ""}>${metal === "gold" ? "عيار " : ""}${k.v} — ${k.note}</option>`
  ).join("");
}

function renderFormImages() {
  const box = $("#pf-images");
  box.innerHTML = state.formImages.map((url, i) => `
    <div class="img-item" data-make-main="${i}" title="${i === 0 ? "الصورة الرئيسية" : "اضغط لجعلها الرئيسية"}" style="cursor:pointer">
      <img src="${esc(url)}" alt="">
      ${i === 0 ? `<span class="main-tag">رئيسية</span>` : ""}
      <button type="button" data-del-img="${i}" aria-label="حذف الصورة"><span class="icon">close</span></button>
    </div>`).join("") + `
    <label class="img-add" for="pf-file">
      <span><span class="icon" style="display:block;margin:0 auto 2px">${state.uploading ? "hourglass_top" : "add_photo_alternate"}</span>${state.uploading ? "جارٍ الرفع…" : "رفع صور"}</span>
      <input id="pf-file" type="file" accept="image/*" multiple ${state.uploading ? "disabled" : ""}>
    </label>`;
  $("#pf-img-err").style.display = state.formImages.length ? "none" : "";
}

function openProductForm(product = null) {
  state.editingId = product ? product.id : null;
  $("#pf-title").textContent = product ? "تعديل الخاتم" : "إضافة خاتم جديد";
  $("#pf-name").value = product?.name || "";
  $("#pf-gender").value = product?.gender || "men";
  $("#pf-occasion").value = product?.occasion || "lawyer";
  const metal = product?.metal || "silver";
  $("#pf-metal").value = metal;
  populateKaratSelect(metal, product?.karat || "");
  $("#pf-weight").value = product?.weight ?? "";
  $("#pf-price").value = product?.price ?? "";
  $("#pf-stone").value = product?.stone || "";
  $("#pf-sort").value = product?.sort ?? (state.products.length + 1);
  $("#pf-desc").value = product?.description || "";
  $("#pf-engraving").checked = product ? product.engraving !== false : true;
  $("#pf-active").checked = product ? product.active !== false : true;
  $("#pf-img-url").value = "";
  $("#pf-error").hidden = true;
  $$("#product-form .field").forEach((f) => f.classList.remove("invalid"));
  state.formImages = product?.images?.length ? [...product.images] : [];
  renderFormImages();
  $("#product-form-dialog").showModal();
}

/** ضغط الصورة قبل رفعها إلى Firebase Storage لتسريع التحميل */
function compressImage(file, maxSide = 1200, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("تعذر ضغط الصورة"))), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("ملف الصورة غير صالح")); };
    img.src = url;
  });
}

async function handleImageFiles(files) {
  if (!files?.length) return;
  state.uploading = true;
  renderFormImages();
  try {
    for (const file of files) {
      const blob = await compressImage(file);
      const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
      const storageRef = ref(storage, `products/${safeName}`);
      await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
      const downloadUrl = await getDownloadURL(storageRef);
      state.formImages.push(downloadUrl);
    }
    toast("تم رفع الصور بنجاح.");
  } catch (err) {
    console.error(err);
    toast("تعذر رفع الصورة إلى Firebase Storage. تأكد من تفعيل Storage وقواعده، أو الصق رابط صورة مباشر.", "err");
  } finally {
    state.uploading = false;
    renderFormImages();
  }
}

async function saveProduct(e) {
  e.preventDefault();
  if (state.uploading) return toast("انتظر حتى ينتهي رفع الصور.", "err");

  const name = $("#pf-name").value.trim();
  const weight = Number($("#pf-weight").value);
  const price = Number($("#pf-price").value);
  const okName = name.length >= 2;
  const okWeight = weight > 0;
  const okPrice = price > 0;
  const okImgs = state.formImages.length > 0;

  $("#pf-name").closest(".field").classList.toggle("invalid", !okName);
  $("#pf-weight").closest(".field").classList.toggle("invalid", !okWeight);
  $("#pf-price").closest(".field").classList.toggle("invalid", !okPrice);
  $("#pf-img-err").style.display = okImgs ? "none" : "block";
  if (!okName || !okWeight || !okPrice || !okImgs) return;

  const btn = $("#pf-submit");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> جارٍ الحفظ…`;
  $("#pf-error").hidden = true;

  const payload = {
    name,
    description: $("#pf-desc").value.trim(),
    gender: $("#pf-gender").value,
    metal: $("#pf-metal").value,
    karat: $("#pf-karat").value,
    weight,
    price,
    occasion: $("#pf-occasion").value,
    stone: $("#pf-stone").value.trim(),
    sort: Number($("#pf-sort").value) || 999,
    engraving: $("#pf-engraving").checked,
    active: $("#pf-active").checked,
    images: state.formImages,
    updatedAt: serverTimestamp()
  };

  try {
    if (state.editingId) {
      await updateDoc(doc(db, "products", state.editingId), payload);
      toast("تم تحديث بيانات الخاتم.");
    } else {
      await addDoc(collection(db, "products"), { ...payload, createdAt: serverTimestamp() });
      toast("تمت إضافة الخاتم للمتجر.");
    }
    $("#product-form-dialog").close();
  } catch (err) {
    console.error(err);
    $("#pf-error").textContent = "تعذر حفظ المنتج في Firebase. تأكد من صلاحيات Firestore.";
    $("#pf-error").hidden = false;
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="icon">save</span> حفظ الخاتم`;
  }
}

async function seedDefaultProducts() {
  if (!confirm(`سيتم رفع الـ ${DEFAULT_PRODUCTS.length} خاتم الافتراضيين إلى Firebase (لن يتم مسح منتجاتك الخاصة). هل تريد المتابعة؟`)) return;
  try {
    const batch = writeBatch(db);
    DEFAULT_PRODUCTS.forEach((p) => {
      const { id, ...data } = p;
      batch.set(doc(db, "products", id), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }, { merge: true });
    });
    await batch.commit();
    toast("تم رفع التشكيلة الافتراضية إلى Firebase بنجاح.");
  } catch (err) {
    console.error(err);
    toast("تعذر رفع التشكيلة. تأكد من قواعد Firestore.", "err");
  }
}

// ================= إدارة التقييمات =================
function renderReviews() {
  const filter = $("#review-filter").value;
  const list = state.reviews.filter((r) => {
    if (filter === "pending") return !r.approved;
    if (filter === "approved") return !!r.approved;
    return true;
  });

  const box = $("#admin-reviews");
  if (!list.length) {
    box.innerHTML = `<div class="empty-state"><h3>لا توجد تقييمات في هذا القسم حالياً</h3></div>`;
    return;
  }

  box.innerHTML = list.map((r) => {
    const tags = [
      r.treatmentRating ? `<span class="review-tag">المعاملة: <b>${esc(r.treatmentRating)}/5</b></span>` : "",
      r.serviceRating ? `<span class="review-tag">خدمة العملاء والتواصل: <b>${esc(r.serviceRating)}/5</b></span>` : "",
      r.qualityRating ? `<span class="review-tag">جودة الخامة: <b>${esc(r.qualityRating)}/5</b></span>` : ""
    ].filter(Boolean).join("");
    return `
    <article class="ar-card ${r.approved ? "" : "pending"}">
      <div>
        <div class="ar-head">
          ${starsHTML(r.rating)}
          <b>${esc(r.name)}</b>
          <span class="status-pill ${r.approved ? "ok" : "wait"}">${r.approved ? "منشور" : "بانتظار الموافقة"}</span>
          <time>${esc(timeAgo(r.createdAt))}</time>
        </div>
        ${tags ? `<div class="review-tags" style="margin-top:8px">${tags}</div>` : ""}
        <p>${esc(r.comment)}</p>
      </div>
      <div class="ar-actions">
        <button class="btn ${r.approved ? "btn-outline" : "btn-wa"} btn-sm" type="button" data-toggle-review="${esc(r.id)}" data-next="${!r.approved}">
          <span class="icon" style="font-size:18px">${r.approved ? "visibility_off" : "check"}</span>
          ${r.approved ? "إخفاء" : "موافقة ونشر"}
        </button>
        <button class="btn btn-danger btn-sm" type="button" data-delete-review="${esc(r.id)}">
          <span class="icon" style="font-size:18px">delete</span> حذف
        </button>
      </div>
      <form class="ar-reply" data-reply-form="${esc(r.id)}">
        <label class="sr-only" for="rep-${esc(r.id)}">رد رؤوف ستور</label>
        <input id="rep-${esc(r.id)}" type="text" maxlength="400" value="${esc(r.reply || "")}" placeholder="اكتب رد رؤوف ستور على هذا التقييم…">
        <button class="btn btn-navy btn-sm" type="submit">حفظ الرد</button>
      </form>
    </article>`;
  }).join("");
}

// ================= إعدادات المتجر =================
async function saveSettings(e) {
  e.preventDefault();
  const phone = normalizeEgPhone($("#set-whatsapp").value);
  $("#set-whatsapp").closest(".field").classList.toggle("invalid", !phone);
  if (!phone) return;

  const btn = $("#settings-save");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> جارٍ الحفظ…`;
  try {
    const data = {
      whatsapp: phone,
      autoApproveReviews: $("#set-auto-approve").checked,
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(db, "settings", "store"), data, { merge: true });
    Object.assign(state.settings, data);
    $("#set-whatsapp").value = phone;
    toast("تم حفظ إعدادات المتجر.");
  } catch (err) {
    console.error(err);
    toast("تعذر حفظ الإعدادات. تأكد من صلاحيات Firestore.", "err");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="icon">save</span> حفظ الإعدادات`;
  }
}

// ================= الأحداث =================
function bindEvents() {
  $("#login-form").addEventListener("submit", handleLogin);
  $("#reset-pass-btn").addEventListener("click", handleResetPassword);
  $("#logout-btn").addEventListener("click", () => signOut(auth));

  // التبويبات
  $$(".tab").forEach((t) => t.addEventListener("click", () => {
    const target = t.dataset.tab;
    $$(".tab").forEach((x) => x.setAttribute("aria-selected", String(x === t)));
    $$(".tab-panel").forEach((p) => (p.hidden = p.id !== `panel-${target}`));
  }));

  // إغلاق النوافذ
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => {
    if (e.target === d || e.target.closest("[data-close]")) d.close();
  }));

  // الطلبات
  $("#order-search").addEventListener("input", renderOrders);
  $("#order-status-filter").addEventListener("change", renderOrders);
  $("#orders-tbody").addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-order-status]");
    if (!sel) return;
    const status = sel.value;
    sel.dataset.status = status;
    try {
      await updateDoc(doc(db, "orders", sel.dataset.orderStatus), { status, updatedAt: serverTimestamp() });
      toast(`تم تحديث الحالة إلى «${STATUSES[status]}».`);
    } catch (err) {
      console.error(err);
      toast("تعذر تحديث حالة الطلب.", "err");
    }
  });
  $("#orders-tbody").addEventListener("click", async (e) => {
    const del = e.target.closest("[data-delete-order]");
    if (!del) return;
    if (!confirm("هل أنت متأكد من حذف هذا الطلب نهائياً؟")) return;
    try {
      await deleteDoc(doc(db, "orders", del.dataset.deleteOrder));
      toast("تم حذف الطلب.");
    } catch (err) { toast("تعذر حذف الطلب.", "err"); }
  });

  // المنتجات
  $("#product-search").addEventListener("input", renderProducts);
  $("#add-product-btn").addEventListener("click", () => openProductForm(null));
  $("#seed-products-btn").addEventListener("click", seedDefaultProducts);
  $("#settings-seed-btn").addEventListener("click", seedDefaultProducts);
  $("#admin-products").addEventListener("click", async (e) => {
    if (e.target.closest("[data-seed]")) return seedDefaultProducts();
    if (e.target.closest("[data-add-product]")) return openProductForm(null);
    const edit = e.target.closest("[data-edit-product]");
    if (edit) {
      const p = state.products.find((x) => x.id === edit.dataset.editProduct);
      if (p) openProductForm(p);
      return;
    }
    const del = e.target.closest("[data-delete-product]");
    if (del) {
      if (!confirm("هل أنت متأكد من حذف هذا الخاتم نهائياً؟")) return;
      try {
        await deleteDoc(doc(db, "products", del.dataset.deleteProduct));
        toast("تم حذف الخاتم.");
      } catch (err) { toast("تعذر حذف الخاتم.", "err"); }
    }
  });

  // نموذج المنتج
  $("#pf-metal").addEventListener("change", (e) => populateKaratSelect(e.target.value));
  $("#pf-images").addEventListener("change", (e) => {
    if (e.target.id === "pf-file") handleImageFiles(e.target.files);
  });
  $("#pf-images").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del-img]");
    if (del) {
      state.formImages.splice(Number(del.dataset.delImg), 1);
      renderFormImages();
      return;
    }
    const main = e.target.closest("[data-make-main]");
    if (main) {
      const idx = Number(main.dataset.makeMain);
      if (idx > 0) {
        const [picked] = state.formImages.splice(idx, 1);
        state.formImages.unshift(picked);
        renderFormImages();
      }
    }
  });
  $("#pf-add-url").addEventListener("click", () => {
    const input = $("#pf-img-url");
    const u = input.value.trim();
    if (!u) return;
    if (!/^(https?:\/\/|assets\/)/i.test(u)) return toast("أدخل رابط صورة صحيح يبدأ بـ https:// أو assets/", "err");
    state.formImages.push(u);
    input.value = "";
    renderFormImages();
  });
  $("#product-form").addEventListener("submit", saveProduct);

  // التقييمات
  $("#review-filter").addEventListener("change", renderReviews);
  $("#admin-reviews").addEventListener("click", async (e) => {
    const tog = e.target.closest("[data-toggle-review]");
    if (tog) {
      const next = tog.dataset.next === "true";
      try {
        await updateDoc(doc(db, "reviews", tog.dataset.toggleReview), { approved: next });
        toast(next ? "تمت الموافقة ونشر التقييم في المتجر." : "تم إخفاء التقييم.");
      } catch (err) { toast("تعذر تحديث التقييم.", "err"); }
      return;
    }
    const del = e.target.closest("[data-delete-review]");
    if (del) {
      if (!confirm("هل أنت متأكد من حذف هذا التقييم؟")) return;
      try {
        await deleteDoc(doc(db, "reviews", del.dataset.deleteReview));
        toast("تم حذف التقييم.");
      } catch (err) { toast("تعذر حذف التقييم.", "err"); }
    }
  });
  $("#admin-reviews").addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-reply-form]");
    if (!form) return;
    e.preventDefault();
    const reply = form.querySelector("input").value.trim();
    try {
      await updateDoc(doc(db, "reviews", form.dataset.replyForm), { reply });
      toast("تم حفظ رد المتجر.");
    } catch (err) { toast("تعذر حفظ الرد.", "err"); }
  });

  // الإعدادات
  $("#settings-form").addEventListener("submit", saveSettings);
}

// ================= التشغيل =================
bindEvents();
onAuthStateChanged(auth, (user) => {
  if (user) {
    startDashboard(user);
  } else {
    stopListeners();
    state.user = null;
    $("#dash-view").hidden = true;
    $("#auth-view").hidden = false;
  }
});
