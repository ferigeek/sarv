# سرو (Sarv)

<p align="center">
  <img src="assets/icons/icon_sarv_256.png" alt="لوگوی سرو" width="128" />
</p>
  
<p align="center">
    <a href="README.md">English</a>
</p>

---

یک پلتفرم هوشمند شبکه اجتماعی سمت‌بک‌اند است که به عنوان یک پروژه دانشگاهی طراحی شده و بر معماری مقیاس‌پذیر، سیستم‌های پیشنهاددهنده و تحلیل تعاملات کاربران تمرکز دارد.

---

سرو به عنوان یک بک‌اند ساده‌شده اما واقع‌گرایانه از یک شبکه اجتماعی طراحی شده است، مشابه پلتفرم‌هایی مانند X (توییتر). هدف اصلی این پروژه شبیه‌سازی نحوه تولید و شخصی‌سازی فیدهای مدرن با استفاده از منطق بک‌اند و یک لایه هوشمند است.

این سیستم بر پایه‌ی بک‌اند Java Spring Boot ساخته شده که مسئولیت‌هایی مانند احراز هویت، مدیریت کاربران، پست‌ها و تولید فید را بر عهده دارد. در کنار آن، یک لایه هوشمند مبتنی بر Python وظیفه رتبه‌بندی و تحلیل محتوا را بر اساس رفتار و تعاملات کاربران انجام می‌دهد. تمامی داده‌های پایدار در PostgreSQL ذخیره می‌شوند و فایل‌های رسانه‌ای روی فایل‌سیستم محلی بک‌اند نگهداری می‌شوند (آدرس‌دهی بر اساس هش SHA-256 محتوا) و تنها فراداده آن‌ها در پایگاه داده ذخیره می‌شود.

ساختار ریپازیتوری به صورت monorepo طراحی شده است. بخش backend در مسیر `backend/` قرار دارد، ماژول‌های هوش مصنوعی و تحلیل در مسیر `intelligence/` هستند و تمام مستندات پروژه در پوشه `docs/` قرار گرفته‌اند. این مستندات به صورت دو زبانه (انگلیسی و فارسی) نوشته شده‌اند و به صورت خودکار از طریق GitHub Pages منتشر می‌شوند.

نمای کلی سیستم به شکل زیر است:

```mermaid
flowchart LR
User --> Client --> Backend
Backend --> DB[(PostgreSQL)]
Backend --> Storage[(ذخیره‌سازی فایل محلی)]
Backend --> Rec[Recommendation Engine]
Backend --> Analytics[Analytics System]
Rec --> DB
Analytics --> DB
```

---

## سرویس‌ها

| سرویس | مسیر | توضیحات | پورت |
|---|---|---|---|
| بک‌اند اصلی | `backend/` | کاربران، احراز هویت، پست‌ها، واکنش‌ها، دنبال‌کردن، رسانه، فید (Spring Boot) | `8080` |
| توصیه‌گر | `intelligence/recommendation/` | سرویس رتبه‌بندی فید (FastAPI) | `8000` |
| API تحلیل داده | `intelligence/analytics/analytics-api/` | گزارش‌های داشبورد + احراز هویت JWT (FastAPI) | `8001` |
| رابط تحلیل داده | `intelligence/analytics/analytics-ui/` | داشبورد تحلیلی React (تم روشن/تیره/سیستم) | `3002` |
| فرانت‌اند | `frontend/` | وب‌کلاینت کاربر (React و TypeScript، تم روشن/تیره/سیستم) | `3000` |

---

مستندات کامل پروژه، شامل جزئیات معماری، طراحی پایگاه داده، جریان‌های سیستم و نتایج ارزیابی، در GitHub Pages در دسترس است:

https://ferigeek.github.io/sarv/

### ارزیابی و تحویل پروژه

- [مقایسه فیدها](https://ferigeek.github.io/sarv/fa/9-Feed-Evaluation/)
- [گزارش تحلیل رفتار](https://ferigeek.github.io/sarv/fa/10-Behavior-Analytics/)
- [تحلیل موضوع](https://ferigeek.github.io/sarv/fa/11-Topic-Analysis/)
- [نتایج آزمون بار](https://ferigeek.github.io/sarv/fa/12-Load-Test-Results/)
- [گزارش نهایی](https://ferigeek.github.io/sarv/fa/13-Final-Report/)
- [مجموعه Postman](docs/docs/assets/postman/Sarv.postman_collection.json)

---

## شروع سریع

### پیش‌نیازها

- Docker Engine و Docker Compose
- حداقل ۴ گیگابایت حافظه آزاد برای اجرای کامل سرویس‌ها

ابتدا فایل محیطی محلی بسازید و همه مقادیر نمونه را با مقادیر امن جایگزین کنید:

```bash
cp .env.example .env
```

مقدار `JWT_SECRET` باید تصادفی و حداقل ۳۲ بایت باشد. فایل `.env` نباید در Git ثبت شود.

اجرای کامل سامانه:

```bash
docker compose up --build
```

| سرویس | نشانی |
|---|---|
| وب‌کلاینت | http://localhost:3000 |
| مستندات Swagger بک‌اند | http://localhost:8080/swagger-ui.html |
| سرویس توصیه‌گر | http://localhost:8000/docs |
| API تحلیل داده | http://localhost:8001/docs |
| داشبورد تحلیل داده | http://localhost:3002 |
| Grafana | http://localhost:3001 |
| Prometheus | http://localhost:9090 |

داشبورد تحلیل داده امکان ساخت یک حساب مدیر را دارد و ثبت‌نام عمومی پس از ساخت آن بسته می‌شود.

### آزمون‌ها

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run typecheck && npm run lint
cd intelligence/analytics/analytics-api && uv sync --locked
uv run --frozen python -m unittest discover -s tests -v
cd intelligence/analytics/analytics-ui && npm ci
npm run lint && node --test && npm run build
```

آزمون بار در [`load_tests/README.md`](load_tests/README.md) و راهنمای پایش در [`monitoring/README.md`](monitoring/README.md) توضیح داده شده است. workflow CI پشته کامل نیز Compose را اجرا می‌کند و جریان‌های زنده API و مرورگر را می‌آزماید.

## ساختار پروژه

- `backend/` — API اصلی با Spring Boot
- `frontend/` — وب‌کلاینت React
- `intelligence/recommendation/` — سرویس رتبه‌بندی فید با Python
- `intelligence/analytics/` — API گزارش‌ها با FastAPI و داشبورد React
- `monitoring/` — Prometheus، Grafana، اکسپورترها و قواعد هشدار
- `load_tests/` — سناریوهای بار Locust، داده‌سازی و ارزیابی فید/تحلیل
- `docs/` — مستندات دوزبانه MkDocs