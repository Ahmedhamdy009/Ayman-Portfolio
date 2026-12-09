# دليل تعديل البيانات والصورة الشخصية والعملات

تم فصل جميع الإعدادات والأرقام والصور خارج الكود داخل مجلد `data/` و`assets/images/`.

---

## 1. إضافة صورتك الشخصية (صاحب الموقع)
1. ضع صورتك الشخصية داخل المجلد: `assets/images/owner.jpg`
2. افتح ملف `data/site-config.json` وعدّل مسار الصورة في قسم `owner`:
   ```json
   "owner": {
     "photoUrl": "assets/images/owner.jpg",
     "photoAlt": "صورة أيمن — متخصص الإعلانات الممولة في مصر",
     "city": "القاهرة، مصر",
     "experience": "+5 سنوات في السوق المصري",
     "specialty": "Meta • TikTok • Google Ads"
   }
   ```

---

## 2. إضافة أو تعديل العملات وأسعار الصرف
في `data/site-config.json` داخل قسم `currency`:
- لإضافة أي عملة جديدة، أضف سطراً جديداً داخل `currencies` مع قيمة `rateToEgp` (سعرها بالجنيه المصري).
- لتحديث سعر الصرف، غيّر رقم `rateToEgp` فقط وسيتحدث كل الموقع تلقائياً.

---

## 3. تعديل الشغل ودراسات الحالة
- ملف `data/campaigns.json` يحتوي على الأرقام الشهرية وقائمة المشاريع (`caseStudies`).
- كل مشروع يقبل حقل `"currency": "EGP"` أو `"USD"` أو `"SAR"` (أو أي عملة أضفتها)، ويحافظ الموقع على عرض سعرها الأصلي بجانب التحويل التلقائي للجنيه المصري.

---

## 4. ربط Google Sheets (اختياري)
الأعمدة المطلوبة في الجدول:
`month,platform,niche,currency,spend,revenue,clicks,impressions,conversions`

ثم نفّذ:
```bash
node scripts/sync-sheets.mjs "رابط_CSV_المنشور"
```
