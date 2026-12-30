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

export function buildInquiryMessage(p) {
  return [
    "مرحباً رؤوف ستور، عندي استفسار عن هذا الخاتم:",
    `الخاتم: ${p.name}`,
    `العيار: ${karatLabel(p)}`,
    `الوزن التقريبي: ${p.weight} جم`,
    `السعر: ${Number(p.price).toLocaleString("en-US")} جنيه`
  ].join("\n");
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

// ===== التشكيلة الافتراضية الموسّعة (16 خاتم موزعين على كل العيارات) =====
export const DEFAULT_PRODUCTS = [
  // ---- فضة 999 (صافية) ----
  {
    id: "rs-onyx-arabesque", sort: 1, name: "خاتم الأونيكس والزخرف العربي",
    description: "فضة صافية عيار 999 بزخارف عربية محفورة على الجانبين وحجر أونيكس أسود طبيعي فاخر.",
    gender: "men", metal: "silver", karat: "999", weight: 22, price: 3450,
    occasion: "gems", stone: "أونيكس أسود طبيعي", engraving: true, active: true,
    images: ["assets/img/onyx.jpg"]
  },
  {
    id: "rs-aqeeq-red-999", sort: 2, name: "خاتم العقيق اليماني الأحمر الملكي",
    description: "خاتم فضة صافية ثقيلة عيار 999 مرصع بحجر عقيق يماني أحمر طبيعي ونقوش عثمانية بارزة على الجوانب.",
    gender: "men", metal: "silver", karat: "999", weight: 24, price: 3850,
    occasion: "gems", stone: "عقيق يماني أحمر طبيعي", engraving: true, active: true,
    images: ["assets/img/aqeeq_red.jpg"]
  },
  {
    id: "rs-islamic-signet-999", sort: 3, name: "خاتم النقش العربي الثقيل",
    description: "صياغة ثقيلة من الفضة الصافية عيار 999 بوجه مستطيل عريض وزخارف عربية هندسية محفورة بدقة عالية.",
    gender: "men", metal: "silver", karat: "999", weight: 25, price: 3950,
    occasion: "classic", stone: "نقش عربي بارز بدون فص", engraving: true, active: true,
    images: ["assets/img/islamic_999.jpg"]
  },
  {
    id: "rs-emerald-royal-999", sort: 4, name: "خاتم الزمرد الأخضر الملكي",
    description: "خاتم فضة صافية 999 بحجر زمرد أخضر مستطيل مقطوع بعناية وتفاصيل تاج ملكي على الإطار.",
    gender: "men", metal: "silver", karat: "999", weight: 21, price: 3700,
    occasion: "gems", stone: "زمرد أخضر ملكي", engraving: true, active: true,
    images: ["assets/img/emerald_999.jpg"]
  },

  // ---- فضة 950 (نقاء مرتفع) ----
  {
    id: "rs-doctor-pulse", sort: 5, name: "خاتم الطبيب والنبض الذهبي",
    description: "صياغة راقية من الفضة عيار 950 بشعار الطب والسماعة ونبض القلب على وجه بيضاوي مصقول.",
    gender: "men", metal: "silver", karat: "950", weight: 15, price: 2850,
    occasion: "doctor", stone: "شعار الطب والسماعة", engraving: true, active: true,
    images: ["assets/img/doctor.jpg"]
  },
  {
    id: "rs-sapphire-blue-950", sort: 6, name: "خاتم الياقوت الأزرق الفاخر",
    description: "خاتم فضة ثقيل عيار 950 بحجر ياقوت أزرق ملكي محاط بحبيبات فضية دقيقة ونقش جانبي أنيق.",
    gender: "men", metal: "silver", karat: "950", weight: 19, price: 3250,
    occasion: "gems", stone: "ياقوت أزرق ملكي", engraving: true, active: true,
    images: ["assets/img/sapphire_950.jpg"]
  },
  {
    id: "rs-classic-signet-950", sort: 7, name: "خاتم الفضة الثقيل السادة",
    description: "خاتم فضة عيار 950 بتصميم كلاسيك عريض بسطح مطفي وحواف لامعة، مثالي للبس اليومي ولحفر الأحرف.",
    gender: "men", metal: "silver", karat: "950", weight: 17, price: 2700,
    occasion: "classic", stone: "سادة مطفي × لامع", engraving: true, active: true,
    images: ["assets/img/classic_silver_950.jpg"]
  },

  // ---- فضة 925 (إسترليني فاخر) ----
  {
    id: "rs-lawyer-scale", sort: 8, name: "خاتم الميزان الملكي للمحامين",
    description: "خاتم فضة إسترليني ثقيل بوجه مربع ونقش ميزان العدالة بارز ومطلي بالذهب، مع إمكانية حفر الاسم من الداخل.",
    gender: "men", metal: "silver", karat: "925", weight: 18, price: 2650,
    occasion: "lawyer", stone: "نقش الميزان مطلي ذهب", engraving: true, active: true,
    images: ["assets/img/lawyer.jpg"]
  },
  {
    id: "rs-football-shield", sort: 9, name: "خاتم درع الملاعب للرياضيين",
    description: "خاتم البطولة من الفضة 925 بدرع رياضي وكرة قدم بتفاصيل مؤكسدة بارزة، يُنقش عليه رقم القميص أو السنة.",
    gender: "men", metal: "silver", karat: "925", weight: 19, price: 2400,
    occasion: "football", stone: "درع وكرة قدم مؤكسدة", engraving: true, active: true,
    images: ["assets/img/football.jpg"]
  },
  {
    id: "rs-turquoise-royal", sort: 10, name: "خاتم الفيروز النيشابوري الملكي",
    description: "خاتم فضة 925 ثقيل بحجر فيروز نيشابوري طبيعي ونقوش يدوية دقيقة حول الفص.",
    gender: "men", metal: "silver", karat: "925", weight: 20, price: 3100,
    occasion: "gems", stone: "فيروز نيشابوري طبيعي", engraving: false, active: true,
    images: ["assets/img/turquoise.jpg"]
  },
  {
    id: "rs-women-pearl-925", sort: 11, name: "خاتم اللؤلؤ والزركون الحريمي",
    description: "خاتم حريمي رقيق من الفضة الإسترليني عيار 925 بلؤلؤة طبيعية ناصعة محاطة بفصوص زركون لامعة.",
    gender: "women", metal: "silver", karat: "925", weight: 6.5, price: 1450,
    occasion: "gems", stone: "لؤلؤ طبيعي وزركون", engraving: false, active: true,
    images: ["assets/img/women_silver_925.jpg"]
  },

  // ---- ذهب عيار 18 ----
  {
    id: "rs-women-solitaire-18", sort: 12, name: "خاتم سوليتير النعومة الحريمي",
    description: "خاتم ذهب عيار 18 بتصميم مفرغ ناعم وفص زركون نمساوي لامع بفاتورة رسمية.",
    gender: "women", metal: "gold", karat: "18", weight: 4.8, price: 16200,
    occasion: "classic", stone: "فص زركون نمساوي", engraving: false, active: true,
    images: ["assets/img/solitaire.jpg"]
  },
  {
    id: "rs-gold-modern-18", sort: 13, name: "خاتم الذهب العصري الرجالي",
    description: "خاتم ذهب عيار 18 بتصميم هندسي ثماني الأضلاع ولمسة مطفية أنيقة في المنتصف.",
    gender: "men", metal: "gold", karat: "18", weight: 8.5, price: 28900,
    occasion: "classic", stone: "صياغة عصرية ثمانية", engraving: true, active: true,
    images: ["assets/img/gold18_men.jpg"]
  },

  // ---- ذهب عيار 21 ----
  {
    id: "rs-gold-classic-21", sort: 14, name: "خاتم السيادة الكلاسيك السادة",
    description: "خاتم ذهب عيار 21 سادة بوجه مربع مصقول، مدموغ ويُسلَّم بفاتورة توضح الوزن بالجرام.",
    gender: "men", metal: "gold", karat: "21", weight: 11.5, price: 44850,
    occasion: "classic", stone: "صياغة سادة مصقولة", engraving: true, active: true,
    images: ["assets/img/gold21.jpg"]
  },
  {
    id: "rs-gold-floral-21", sort: 15, name: "خاتم الوردة الذهبية الحريمي",
    description: "خاتم حريمي من الذهب المصري عيار 21 بتصميم وردة مفرّغة بارزة ولمعة فائقة.",
    gender: "women", metal: "gold", karat: "21", weight: 6.2, price: 24600,
    occasion: "classic", stone: "نقش وردة ذهبية", engraving: false, active: true,
    images: ["assets/img/gold21_women.jpg"]
  },

  // ---- ذهب عيار 24 ----
  {
    id: "rs-gold-heavy-24", sort: 16, name: "خاتم الفخامة الإيطالي الثقيل",
    description: "ذهب عيار 24 صافٍ بصياغة إيطالية ثقيلة ولمعة مرآة، مع فاتورة معتمدة بالوزن.",
    gender: "men", metal: "gold", karat: "24", weight: 14, price: 62300,
    occasion: "classic", stone: "صياغة ملكية صافية", engraving: true, active: true,
    images: ["assets/img/gold24.jpg"]
  }
];
