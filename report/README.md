# گزارش پروژه سرو (LaTeX)

قالب گزارش فارسی پروژه کارشناسی با `XeLaTeX` و `xepersian` و قلم `Gandom`.

## ساخت

نیازمندی‌ها: توزیع TeX Live با `xelatex`، `xepersian` و `latexmk`.

```bash
cd report
latexmk -xelatex main.tex
```

خروجی در `report/main.pdf` ساخته می‌شود. برای پاک‌کردن فایل‌های کمکی:

```bash
latexmk -c
```

قلم `Gandom.ttf` (نسخه ۰٫۸) همراه پروژه در `assets/fonts/` قرار دارد و نیازی به نصب سیستمی قلم نیست. مجوز `SIL OFL` قلم نیز در `assets/fonts/LICENSE-Gandom.txt` نگهداری می‌شود.

## ساختار پوشه‌ها

```text
report/
├── main.tex                  # ساختار اصلی و ورود فایل‌ها
├── latexmkrc                 # تنظیم XeLaTeX برای latexmk
├── metadata.tex              # عنوان، نام‌ها، دانشگاه و دوره
├── styles/
│   ├── settings.tex          # بسته‌ها، رنگ‌ها، صفحه‌آرایی و سبک عنوان‌ها
│   └── commands.tex          # میان‌برهای متنی
├── frontmatter/
│   ├── titlepage.tex         # صفحه عنوان با نشان سرو
│   └── abstract.tex          # چکیده
├── chapters/
│   ├── 01-introduction.tex
│   ├── 02-requirements.tex
│   ├── 03-architecture.tex
│   ├── 04-database.tex
│   ├── 05-backend.tex
│   ├── 06-recommendation.tex
│   ├── 07-frontend.tex
│   ├── 08-analytics.tex
│   ├── 09-evaluation.tex
│   └── 10-conclusion.tex
├── backmatter/
│   └── appendix-api.tex      # پیوست
└── assets/
    ├── diagrams/
    │   ├── system.mmd
    │   └── recommendation-workflow.mmd
    ├── fonts/
    │   ├── Gandom.ttf
    │   └── LICENSE-Gandom.txt
    └── images/               # نشان، نمودارها و تصاویر گزارش
```

## ویرایش

- اطلاعات صفحه عنوان را در `metadata.tex` تغییر دهید.
- هر فصل فایل مستقل خود را در `chapters/` دارد و با `\input` در `main.tex` وارد می‌شود.
- هر فصل توضیح کوتاهی از انگیزه، طراحی و نتیجه بخش مربوطه ارائه می‌دهد؛ جزئیات فنی کامل‌تر در مستندات پوشه `docs` نگهداری می‌شود.
- اعداد اعشاری، هزارگان و ساعت را در متن فارسی داخل `\num{...}` قرار دهید تا ترتیب ارقام درست نمایش داده شود؛ مثال: `\num{۱۶٫۶}`.
- متن لاتین را با `\en{...}` و کد یا مسیر را با `\code{...}` بنویسید.
- سبک کلی، رنگ‌ها و حاشیه‌ها در `styles/settings.tex` قابل تنظیم است.
- بسته قلم `Gandom` فقط وزن `Regular` دارد (وزن `Bold` ندارد)؛ عنوان‌ها با اندازه و رنگ سبز متمایز شده‌اند.

## تصاویر و نمودارها

- نشان صفحه عنوان از `assets/icons/icon_sarv_1024.png` گرفته شده است و نشان گیت‌هاب در `assets/images/github_logo.pdf` قرار دارد.
- نمودارهای موارد کاربری، توالی و ERD از فایل‌های SVG موجود در `docs/docs/assets/` به PDF برداری تبدیل شده‌اند.
- نمودار معماری کلان سامانه از کد Mermaid در `assets/diagrams/system.mmd` به `assets/images/system_architecture.pdf` تبدیل شده است.
- نمودار روند کاری سرویس پیشنهاددهنده از کد Mermaid در `assets/diagrams/recommendation-workflow.mmd` به `assets/images/recommendation_workflow.pdf` تبدیل شده است.
- تصاویر داشبورد، فید وب و Grafana از `docs/docs/assets/evaluation/` کپی شده‌اند.
