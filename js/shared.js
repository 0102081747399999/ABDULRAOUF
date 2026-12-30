// ===== رؤوف ستور — ثوابت وأدوات مشتركة بين المتجر ولوحة التحكم =====

export const DEFAULT_WHATSAPP = "01023403147";

export const METALS = { silver: "فضة", gold: "ذهب" };

// العيارات المعتمدة فقط: الفضة 925 / 950 / 999 — الذهب 18 / 21 / 24
export const KARATS = {
  silver: [
    { v: "925", note: "إسترليني فاخر" },
    { v: "950", note: "نقاء مرتفع" },
    { v: "999", note: "فضة صافية" }
  ],
  gold: [
    { v: "18", note: "تصميمات عصرية" },
    { v: "21", note: "الذهب الكلاسيكي" },
    { v: "24", note: "ذهب صافٍ" }
  ]
};

export const GENDERS = { men: "رجالي", women: "حريمي" };

export const OCCASIONS = {
  lawyer: "خواتم المحامين",
  doctor: "خواتم الأطباء",
  football: "خواتم لاعبي الكرة",
  classic: "كلاسيك وتقيلة",
  gems: "أحجار كريمة"
};

export const STATUSES = {
  new: "طلب جديد",
  processing: "قيد التجهيز",
  shipped: "تم الشحن",
  completed: "مكتمل"
};

// دليل المقاسات: المقاس ← قطر الخاتم من الداخل بالمليمتر
export const RING_SIZES = [
  { size: 6, mm: 16.5 }, { size: 7, mm: 17.3 }, { size: 8, mm: 18.1 },
  { size: 9, mm: 18.9 }, { size: 10, mm: 19.8 }, { size: 11, mm: 20.6 },
  { size: 12, mm: 21.4 }, { size: 13, mm: 22.2 }, { size: 14, mm: 23.0 }
];

export function karatNote(metal, karat) {
  return (KARATS[metal] || []).find((k) => k.v === String(karat))?.note || "";
}

/** "فضة 925" أو "ذهب عيار 21" */
export function karatLabel(p) {
  if (!p) return "";
  return p.metal === "gold" ? `ذهب عيار ${p.karat}` : `فضة ${p.karat}`;
}

/** "فضة 925 (إسترليني فاخر)" */
export function karatFull(p) {
  const note = karatNote(p.metal, p.karat);
  return note ? `${karatLabel(p)} (${note})` : karatLabel(p);
}

export function money(n) {
  return `${Number(n || 0).toLocaleString("en-US")} ج.م`;
}

/** تحويل الأرقام العربية/الهندية إلى أرقام لاتينية */
export function normalizeDigits(s) {
  return String(s ?? "")
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
}

/** رقم موبايل مصري بصيغة محلية 01xxxxxxxxx أو null لو غير صحيح */
export function normalizeEgPhone(input) {
  let d = normalizeDigits(input).replace(/\D/g, "");
  if (d.startsWith("0020")) d = d.slice(4);
  else if (d.startsWith("20") && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.startsWith("1")) d = "0" + d;
  return /^01[0125]\d{8}$/.test(d) ? d : null;
}

/** 01023403147 ← 201023403147 (الصيغة الدولية لواتساب) */
export function toIntlPhone(input) {
  let d = normalizeDigits(input).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "20" + d.slice(1);
  else if (d.length === 10 && d.startsWith("1")) d = "20" + d;
  return d;
}

export function waLink(number, text) {
  return `https://wa.me/${toIntlPhone(number)}?text=${encodeURIComponent(text)}`;
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function starsHTML(n, cls = "") {
  const r = Math.round(Number(n) || 0);
  let out = `<span class="stars ${cls}" aria-label="${r} من 5 نجوم">`;
  for (let i = 1; i <= 5; i++) out += `<span class="${i <= r ? "on" : ""}" aria-hidden="true">★</span>`;
  return out + "</span>";
}

export function toDate(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === "function") return ts.toDate();
  if (ts instanceof Date) return ts;
  return new Date(ts);
}

export function timeAgo(ts) {
  const d = toDate(ts);
  if (!d) return "الآن";
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return "الآن";
  const m = Math.floor(s / 60);
  if (m < 60) return m === 1 ? "منذ دقيقة" : m === 2 ? "منذ دقيقتين" : m <= 10 ? `منذ ${m} دقائق` : `منذ ${m} دقيقة`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "منذ ساعة" : h === 2 ? "منذ ساعتين" : h <= 10 ? `منذ ${h} ساعات` : `منذ ${h} ساعة`;
  const days = Math.floor(h / 24);
  if (days < 30) return days === 1 ? "منذ يوم" : days === 2 ? "منذ يومين" : days <= 10 ? `منذ ${days} أيام` : `منذ ${days} يوماً`;
  return d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
}

export function formatDateTime(ts) {
  const d = toDate(ts);
  if (!d) return "—";
  return d.toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

// ===== نصوص رسائل واتساب =====
export function buildOrderMessage(order) {
  const lines = [`مرحباً رؤوف ستور، لدي طلب جديد رقم #${order.orderNumber}`];
  order.items.forEach((it) => {
    const qty = it.qty > 1 ? ` (الكمية: ${it.qty})` : "";
    lines.push(`المنتج: ${it.name} - العيار: ${it.karatLabel} - المقاس: ${it.size}${qty}`);
  });
  if (order.items.length === 1 && order.items[0].qty === 1) {
    lines.push(`السعر: ${Number(order.total).toLocaleString("en-US")} جنيه`);
  } else {
    lines.push(`الإجمالي: ${Number(order.total).toLocaleString("en-US")} جنيه`);
  }
  lines.push(
    `اسم العميل: ${order.customer.name}`,
    `رقم الهاتف: ${order.customer.phone}`,
    `العنوان: ${order.customer.address}`,
    `ملاحظات: ${order.notes || "لا يوجد"}`
  );
  return lines.join("\n");
}

export function buildReviewMessage(r) {
  const lines = [
    "تقييم جديد في رؤوف ستور!",
    `التقييم العام: ${r.rating} نجوم ⭐`
  ];
  if (r.treatmentRating) lines.push(`المعاملة والأسلوب: ${r.treatmentRating}/5`);
  if (r.serviceRating) lines.push(`خدمة العملاء والتواصل: ${r.serviceRating}/5`);
  if (r.qualityRating) lines.push(`جودة الخامة والتفاصيل: ${r.qualityRating}/5`);
  lines.push(`العميل: ${r.name}`, `الرسالة: ${r.comment}`);
  return lines.join("\n");
}

// ===== إشعارات صغيرة أسفل الشاشة =====
export function toast(msg, type = "ok") {
  let box = document.getElementById("toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "toasts";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  const t = document.createElement("div");
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.classList.add("out"), 3600);
  setTimeout(() => t.remove(), 4000);
}

// ===== التشكيلة الافتراضية (تظهر لحين إضافة منتجات من لوحة التحكم) =====
export const DEFAULT_PRODUCTS = [
  {
    id: "rs-lawyer-scale", sort: 1, name: "خاتم الميزان الملكي للمحامين",
    description: "خاتم فضة ثقيل بوجه مربع ونقش ميزان العدالة بارز ومطلي بالذهب، مع إمكانية حفر الاسم من الداخل.",
    gender: "men", metal: "silver", karat: "925", weight: 18, price: 2650,
    occasion: "lawyer", stone: "نقش الميزان مطلي ذهب", engraving: true, active: true,
    images: ["assets/img/lawyer.jpg"]
  },
  {
    id: "rs-doctor-pulse", sort: 2, name: "خاتم الطبيب والنبض الذهبي",
    description: "صياغة راقية بشعار الطب والسماعة ونبض القلب على وجه بيضاوي مصقول.",
    gender: "men", metal: "silver", karat: "950", weight: 15, price: 2850,
    occasion: "doctor", stone: "شعار الطب والسماعة", engraving: true, active: true,
    images: ["assets/img/doctor.jpg"]
  },
  {
    id: "rs-football-shield", sort: 3, name: "خاتم درع الملاعب للرياضيين",
    description: "خاتم البطولة بدرع رياضي وكرة قدم بتفاصيل مؤكسدة بارزة، يُنقش عليه رقم القميص أو السنة.",
    gender: "men", metal: "silver", karat: "925", weight: 19, price: 2400,
    occasion: "football", stone: "درع وكرة قدم مؤكسدة", engraving: true, active: true,
    images: ["assets/img/football.jpg"]
  },
  {
    id: "rs-onyx-arabesque", sort: 4, name: "خاتم الأونيكس والزخرف العربي",
    description: "فضة صافية بزخارف عربية محفورة على الجانبين وحجر أونيكس أسود طبيعي.",
    gender: "men", metal: "silver", karat: "999", weight: 22, price: 3450,
    occasion: "gems", stone: "أونيكس أسود طبيعي", engraving: false, active: true,
    images: ["assets/img/onyx.jpg"]
  },
  {
    id: "rs-turquoise-royal", sort: 5, name: "خاتم الفيروز النيشابوري الملكي",
    description: "خاتم فضة ثقيل بحجر فيروز نيشابوري طبيعي ونقوش يدوية دقيقة حول الفص.",
    gender: "men", metal: "silver", karat: "925", weight: 20, price: 3100,
    occasion: "gems", stone: "فيروز طبيعي أصلي", engraving: false, active: true,
    images: ["assets/img/turquoise.jpg"]
  },
  {
    id: "rs-gold-classic-21", sort: 6, name: "خاتم السيادة الكلاسيك السادة",
    description: "خاتم ذهب سادة بوجه مربع مصقول، مدموغ ويُسلَّم بفاتورة توضح الوزن بالجرام.",
    gender: "men", metal: "gold", karat: "21", weight: 11.5, price: 44850,
    occasion: "classic", stone: "صياغة سادة مصقولة", engraving: true, active: true,
    images: ["assets/img/gold21.jpg"]
  },
  {
    id: "rs-gold-heavy-24", sort: 7, name: "خاتم الفخامة الإيطالي الثقيل",
    description: "ذهب عيار 24 صافٍ بصياغة إيطالية ثقيلة ولمعة مرآة.",
    gender: "men", metal: "gold", karat: "24", weight: 14, price: 62300,
    occasion: "classic", stone: "صياغة ملكية صافية", engraving: true, active: true,
    images: ["assets/img/gold24.jpg"]
  },
  {
    id: "rs-women-solitaire-18", sort: 8, name: "خاتم سوليتير النعومة الحريمي",
    description: "خاتم ذهب عيار 18 بتصميم مفرغ ناعم وفص زركون نمساوي لامع.",
    gender: "women", metal: "gold", karat: "18", weight: 4.8, price: 16200,
    occasion: "classic", stone: "فص زركون نمساوي", engraving: false, active: true,
    images: ["assets/img/solitaire.jpg"]
  }
];
