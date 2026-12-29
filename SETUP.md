# دليل تشغيل وربط متجر «رؤوف ستور | Raouf Store» مع Firebase

الموقع مبني بـ **HTML & CSS & JavaScript (ES Modules)** ومربوط بالفعل بمشروع Firebase الخاص بك (`raouf66-edbe7`).

---

## هيكل الملفات

- `index.html` — واجهة المتجر الرئيسية (العرض، الفلاتر، تفاصيل الخاتم، السلة، إتمام الطلب، التقييمات).
- `admin.html` — لوحة تحكم المالك (تسجيل الدخول، الإحصائيات، الطلبات، المنتجات، التقييمات، إعدادات المتجر).
- `css/style.css` — التصميم البصري الكامل المتجاوب (RTL).
- `js/firebase.js` — تهيئة Firebase وFirestore وAnalytics.
- `js/firebase-admin.js` — Firebase Auth وFirebase Storage للوحة التحكم.
- `js/shared.js` — العيارات المعتمدة، تنسيق الأسعار والأرقام، رسائل واتساب، والتشكيلة الافتراضية.
- `js/store.js` — برمجة واجهة المتجر.
- `js/admin.js` — برمجة لوحة التحكم.
- `assets/img/` — صور الهيرو والخواتم الافتراضية.
- `firestore.rules` و `storage.rules` — قواعد الأمان.

---

## خطوات التفعيل في Firebase Console (مرة واحدة فقط)

افتح مشروعك `raouf66-edbe7` في [Firebase Console](https://console.firebase.google.com):

### 1. تفعيل قاعدة البيانات (Firestore Database)
1. من القائمة الجانبية اختر **Build ← Firestore Database ← Create database**.
2. اختر **Start in production mode** واختر أقرب موقع (مثل `eur3`) ثم **Enable**.
3. افتح تبويب **Rules**، انسخ محتوى ملف `firestore.rules` بالكامل والصقه هناك ثم اضغط **Publish**.

### 2. إنشاء حساب المالك (Authentication)
1. من القائمة الجانبية اختر **Build ← Authentication ← Get started**.
2. في **Sign-in method** فعّل **Email/Password** ثم **Save**.
3. افتح تبويب **Users ← Add user** وأضف بريدك الإلكتروني وكلمة مرور قوية (هذه هي بيانات الدخول لصفحة `admin.html`).

### 3. تفعيل رفع صور المنتجات (Storage)
1. من القائمة الجانبية اختر **Build ← Storage ← Get started**.
2. افتح تبويب **Rules**، انسخ محتوى ملف `storage.rules` والصقه ثم اضغط **Publish**.

### 4. رفع التشكيلة الافتراضية لأول مرة
1. افتح `admin.html` وسجّل الدخول بحسابك.
2. ادخل على تبويب **إدارة المنتجات** واضغط **«رفع التشكيلة الافتراضية (8 خواتم)»**.
3. يمكنك بعدها تعديل الأسعار والصور أو إضافة خواتم جديدة، وستظهر فوراً في `index.html`.

---

## تشغيل الموقع محلياً أو رفعه على الإنترنت

> **ملاحظة مهمة:** لأن الموقع يستخدم `type="module"` مع Firebase، يجب فتحه عبر خادم محلي (مثل **Live Server** في VS Code أو الأمر التالي) أو بعد رفعه على استضافة (Firebase Hosting / Netlify / Vercel)، وليس بالضغط المزدوج المباشر على الملف (`file://`).

للتشغيل السريع على جهازك عبر PowerShell داخل مجلد المشروع:
```powershell
npx serve .
```
ثم افتح `http://localhost:3000` للمتجر و `http://localhost:3000/admin.html` للوحة التحكم.
