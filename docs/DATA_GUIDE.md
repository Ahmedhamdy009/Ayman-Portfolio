# دليل تعديل البيانات الخارجية والعملات (Data & Currency Guide)

تم تصميم الموقع بالكامل للسوق المصري، مع دعم إدخال أي حملة بأي عملة أخرى (مثل الدولار أو الريال أو اليورو) وتحويلها تلقائياً إلى **الجنيه المصري** مع الحفاظ على السعر الأصلي.

---

## 1. إضافة أو تعديل العملات وأسعار الصرف
افتح ملف `data/site-config.json` وعدّل قسم `currency`:
```json
"currency": {
  "primary": "EGP",
  "defaultDisplay": "EGP",
  "currencies": {
    "EGP": { "code": "EGP", "symbol": "ج.م", "name": "جنيه مصري", "rateToEgp": 1, "position": "after" },
    "USD": { "code": "USD", "symbol": "$", "name": "دولار أمريكي", "rateToEgp": 50, "position": "before" },
    "SAR": { "code": "SAR", "symbol": "ر.س", "name": "ريال سعودي", "rateToEgp": 13.33, "position": "after" }
  }
}
```
- لإضافة أي عملة جديدة (مثل `GBP` أو `KWD`)، أضف سطراً جديداً داخل `currencies` وسيتعرف عليها الموقع وقائمة تبديل العملات تلقائياً.
- لتحديث سعر الصرف (مثلاً سعر الدولار)، عدّل رقم `rateToEgp` فقط وسيتحدث كل الموقع تلقائياً.

---

## 2. إدخال حملات بعملات مختلفة
في ملف `data/campaigns.json`، يملك كل صف في `monthlySeries` وكل مشروع في `caseStudies` حقل `"currency"`:
- إذا وضعت `"currency": "EGP"` تُعرض الأرقام بالمصري مباشرة.
- إذا وضعت `"currency": "USD"` أو `"SAR"` (أو أي عملة أضفتها في `site-config.json`)، يحتفظ الموقع بسعرها الأصلي ويعرض بجانبه القيمة المحولة بالجنيه المصري، ويدمجها في إجمالي اللوحة بالمصري.

---

## 3. ربط Google Sheets (اختياري)
الصف الأول في الجدول يجب أن يحتوي على الأعمدة التالية:
`month,platform,niche,currency,spend,revenue,clicks,impressions,conversions`

ثم شغّل أمر المزامنة المحلية قبل الرفع على GitHub:
```bash
node scripts/sync-sheets.mjs "رابط_CSV_المنشور"
```
