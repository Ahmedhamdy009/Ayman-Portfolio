# دليل النقل الكامل إلى WordPress (Migration Guide)

تمت هيكلة هذا المشروع منذ البداية ليتطابق مع بنية قوالب **WordPress** القياسية، بحيث يتم النقل دون إعادة كتابة الواجهة أو الرسوم البيانية.

---

## 1. خريطة تحويل الملفات

| المسار الحالي (Web v1) | المسار داخل مجلد قالب WordPress |
| :--- | :--- |
| `assets/css/*.css` | `wp-content/themes/ayman-media/assets/css/` |
| `assets/js/*.js` | `wp-content/themes/ayman-media/assets/js/` |
| قسم `<!-- WP_PART: header -->` | `header.php` مع `wp_head()` و`wp_nav_menu()` |
| قسم `<!-- WP_PART: footer -->` | `footer.php` مع `wp_footer()` |
| `index.html` | `front-page.php` (مقسمة إلى `template-parts/*.php`) |
| `portfolio.html` | `archive-case_study.php` |
| `case-study.html` | `single-case_study.php` |

---

## 2. استدعاء الملفات في `functions.php`

```php
function ayman_media_enqueue_assets() {
    wp_enqueue_style('ayman-tokens', get_template_directory_uri() . '/assets/css/tokens.css', [], '1.0');
    wp_enqueue_style('ayman-base', get_template_directory_uri() . '/assets/css/base.css', ['ayman-tokens'], '1.0');
    wp_enqueue_style('ayman-components', get_template_directory_uri() . '/assets/css/components.css', ['ayman-base'], '1.0');
    wp_enqueue_style('ayman-dashboard', get_template_directory_uri() . '/assets/css/dashboard.css', ['ayman-components'], '1.0');

    wp_enqueue_script_module('ayman-main', get_template_directory_uri() . '/assets/js/main.js', [], '1.0');
}
add_action('wp_enqueue_scripts', 'ayman_media_enqueue_assets');
```

---

## 3. تسجيل نوع المنشورات المخصص (Custom Post Type) لدراسات الحالة

1. سجّل نوع منشور باسم `case_study` في `functions.php` مع تفعيل `show_in_rest => true`.
2. أضف الحقول المخصصة عبر **ACF (Advanced Custom Fields)**:
   - `client_type`
   - `niche` / `niche_label`
   - `platforms` (Checkbox: `meta`, `tiktok`, `google`, `snapchat`)
   - `spend`, `revenue`, `roas`, `ctr`, `cpc`, `cpa`, `conversions`
   - `challenge`, `strategy`, `creative_insights`, `before_after`
3. في `data/site-config.json` يمكنك تحويل `dataSource.mode` إلى `wp_rest` أو تمرير البيانات مباشرة من PHP إلى `window.__WP_DATA__` داخل `front-page.php`.

---

## 4. استبدال نموذج التواصل
يمكن استبدال نموذج `<form id="lead-contact-form">` بشورت كود من **WPForms** أو **Contact Form 7** مع الاحتفاظ بنفس كلاسات CSS (`contact-form`, `field`, `btn-primary`).
