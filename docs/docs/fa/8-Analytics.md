# سرویس تحلیل داده (Analytics Service)

سرویس تحلیل داده یک برنامه مستقل FastAPI در مسیر
`intelligence/analytics/analytics-api` است که گزارش‌های JSON را برای داشبورد
تحلیل داده (UC-16) ارائه می‌کند. داشبورد React در پروژه مجاور
`analytics-ui` قرار دارد.

این سرویس دو مسئولیت پایگاه داده و یک کش دارد:

- **گزارش‌ها:** کوئری‌های فقط‌خواندنی روی پایگاه داده اصلی برنامه (`sarv`)،
  به‌ویژه جدول‌های `event_logs`، `users` و `posts`.
- **احراز هویت:** حساب‌های داشبورد در پایگاه داده جداگانه
  `sarv_analytics`.
- **کش:** پاسخ‌های کوتاه‌مدت گزارش‌ها در Redis؛ داده اصلی برنامه مرجع است و
  هرگز به‌صورت دائمی در Redis کپی نمی‌شود.

هیچ داده‌ای از برنامه اصلی در `sarv_analytics` کپی نمی‌شود و فرایند ETL یا
داده‌افزایی وجود ندارد.

---

## نمای کلی

- فقط خواندن از پایگاه داده اصلی؛ این محدودیت در سطح اتصال SQLAlchemy اعمال
  می‌شود.
- پایگاه داده جداگانه برای حساب‌های داشبورد.
- احراز هویت بدون حالت با JWT؛ بدون نشست سمت سرور.
- API صرفاً JSON؛ بدون قالب HTML یا فایل‌های استاتیک داشبورد.
- کوئری‌های بازه‌ای سنگین با `MAX_BUCKETS = 1000` محدود می‌شوند.
- تجمیع ساعت‌روز بر اساس UTC ثابت است.
- گزارش موضوعات TF-IDF با TTL قابل تنظیم در Redis کش می‌شود و در صورت
  در دسترس نبودن Redis به‌صورت fail-open عمل می‌کند.

پوشش داشبورد:

| بخش داشبورد | نقطه پایانی |
|---|---|
| فعالیت | `GET /api/analytics/activity` |
| تفکیک رویدادها | `GET /api/analytics/events` |
| موضوعات پست‌ها | `GET /api/analytics/topics` |
| موضوعات داغ برنامه اصلی (عمومی) | `GET /api/analytics/public/topics` |
| تعامل کاربران | `GET /api/analytics/engagement` |
| ساعات اوج | `GET /api/analytics/peak-hours` |
| زمان مشاهده پست | `GET /api/analytics/viewing-time` |
| زمان مشاهده نشست فید | `GET /api/analytics/feed-viewing-time` |
| پست‌های داغ/پرتغییر | `GET /api/analytics/trending-posts` |
| پرکارترین کاربران | `GET /api/analytics/most-active-users` |

---

## ساختار پروژه

```
intelligence/analytics/analytics-api/
  app/
    main.py                 # راه‌اندازی اپ، CORS، روترها، lifespan
    config.py               # پیکربندی با pydantic-settings
    db.py                   # موتور فقط‌خواندنی هسته + موتور تحلیل
    cache.py                # کش JSON با Redis و رفتار fail-open
    models.py               # dashboard_users
    security.py             # bcrypt و JWT
    dependencies.py         # نشست پایگاه داده و کاربر جاری
    errors.py               # تبدیل خطاهای اعتبارسنجی به 422
    routers/                # احراز هویت، سلامت، و یک روتر برای هر بخش
    reports/                # کوئری‌های تجمیعی SQLAlchemy
    schemas/                # مدل‌های درخواست/پاسخ Pydantic
  alembic/                  # مایگریشن‌های حساب داشبورد
  tests/                    # تست با unittest استاندارد
```

---

## راه‌اندازی سریع

**محلی، بدون داکر:**

```bash
cd intelligence/analytics/analytics-api
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8001
```

فایل `.env` ریشه پروژه هنگام اجرا از این مسیر به‌صورت خودکار خوانده می‌شود.
حداقل مقادیر لازم:

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=sarv
DB_USERNAME=postgres
DB_PASSWORD=...
ANALYTICS_DB_NAME=sarv_analytics
ANALYTICS_SECRET_KEY=...
REDIS_URL=redis://localhost:6379/0
```

رابط Swagger در `http://localhost:8001/docs` در دسترس است.

ثبت اولین حساب داشبورد:

```bash
curl -X POST http://localhost:8001/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"change-me-123"}'
```

ورود و فراخوانی یک گزارش:

```bash
TOKEN=$(curl -s -X POST http://localhost:8001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"change-me-123"}' | jq -r .access_token)

curl "http://localhost:8001/api/analytics/activity?interval=1h" \
  -H "Authorization: Bearer $TOKEN"
```

**داکر:**

```bash
docker compose up --build analytics_api analytics_ui
```

داشبورد در `http://localhost:3002` ارائه می‌شود و درخواست‌های `/api` و
`/health` را به API پروکسی می‌کند؛ بنابراین در محیط واقعی هر دو با یک
مبدأ (same-origin) اجرا می‌شوند.

روی volume تازه، PostgreSQL پایگاه داده `sarv_analytics` را با اسکریپت
`docker/postgres/init/01-create-analytics-db.sh` با نام تعیین‌شده در `ANALYTICS_DB_NAME` می‌سازد. volumeهای موجود
اسکریپت‌های init را اجرا نمی‌کنند؛ یک بار دستی بسازید:

```bash
docker compose exec postgres psql -U postgres -c 'CREATE DATABASE sarv_analytics;'
```

---

## داشبورد

![داشبورد تحلیل‌های دارای داده](../assets/evaluation/analytics-dashboard.png)

داشبورد تحلیل داده یک برنامه تک‌صفحه‌ای React در مسیر
`intelligence/analytics/analytics-ui` است و با React 19، Ant Design 6،
`@ant-design/plots`، `react-router` و `dayjs` ساخته شده است.

امکانات:

- **تم روشن، تیره و سیستم.** پیش‌فرض از سیستم‌عامل پیروی می‌کند؛ انتخاب
  صریح کاربر ذخیره می‌شود و یک اسکریپت ابتدایی از فلاش روشن-به-تیره در
  اولین بارگذاری جلوگیری می‌کند.
- **مسیرها** برای نمای کلی، فعالیت، تفکیک رویدادها، موضوعات پست‌ها، تعامل،
  ساعات اوج، زمان مشاهده پست و نشست فید، پست‌های داغ و پرکارترین کاربران.
- **فیلترهای مشترک گزارش** در هدر: بازه‌های ۲۴ ساعته، ۷ روزه، ۳۰ روزه و
  دلخواه، انتخاب interval و بارگذاری مجدد دستی. فیلترها در URL نگهداری
  می‌شوند و سقف ۱۰۰۰ باکتی API را اعتبارسنجی می‌کنند.
- **احراز هویت JWT** با صفحات ورود و ثبت‌نام، توکن ذخیره‌شده و خروج خودکار
  هنگام انقضای توکن.
- **تحلیل موضوعات پست‌ها** با امتیاز تجمعی TF-IDF، فراوانی اسناد و خلاصه قطعی
  از عبارت‌های برتر.
- حالت‌های بارگذاری، خالی و خطا به‌صورت مستقل برای هر گزارش با امکان تلاش
  مجدد.

اجرای محلی:

```bash
cd intelligence/analytics/analytics-ui
npm ci
npm run dev
```

سرور توسعه Vite درخواست‌های `/api` و `/health` را به
`http://localhost:8001` پروکسی می‌کند؛ بنابراین API باید در حال اجرا باشد.
به `http://localhost:5173` مراجعه کنید.

بررسی‌ها:

```bash
npm run lint
node --test       # تست‌های واحد قالب‌بندی و تبدیل‌های نمودار
npm run build
```

---

## پورت‌ها و آدرس‌ها

| زمینه | آدرس |
|---|---|
| API (توسعه محلی) | `http://localhost:8001` — با `uv run uvicorn app.main:app --reload --port 8001` اجرا کنید |
| API (داکر) | `http://localhost:8001` (Compose پورت `8001:8001` را نگاشت می‌کند) |
| داشبورد (محلی) | `http://localhost:5173` (`npm run dev`) |
| داشبورد (داکر) | `http://localhost:3002` |
| رابط Swagger | `http://localhost:8001/docs` |

پروکسی توسعه Vite داشبورد به `http://localhost:8001` اشاره می‌کند؛ بنابراین
در توسعه محلی API باید روی پورت 8001 اجرا شود. در داکر، داشبورد و API
پشت nginx هم‌مبدأ (same-origin) هستند و پروکسی جداگانه‌ای لازم نیست.

---

## پیکربندی

| متغیر | پیش‌فرض | توضیح |
|---|---|---|
| `DB_HOST` | `localhost` | میزبان PostgreSQL |
| `DB_PORT` | `5432` | پورت PostgreSQL |
| `DB_NAME` | `sarv` | پایگاه داده اصلی برای گزارش‌ها |
| `DB_USERNAME` | `postgres` | کاربر مشترک دو پایگاه داده |
| `DB_PASSWORD` | خالی | رمز پایگاه داده |
| `ANALYTICS_DB_NAME` | `sarv_analytics` | پایگاه داده حساب‌های داشبورد |
| `ANALYTICS_SECRET_KEY` | مقدار توسعه | کلید امضای JWT؛ حتماً تغییر دهید |
| `ANALYTICS_TOKEN_TTL_MINUTES` | `720` | طول عمر توکن دسترسی (۱۲ ساعت) |
| `ANALYTICS_CORS_ORIGINS` | `http://localhost:5173` | مبدأهای مجاز UI با کاما جدا می‌شوند |
| `ANALYTICS_QUERY_TIMEOUT_MS` | `30000` | مهلت اجرای کوئری گزارش |
| `REDIS_URL` | `redis://localhost:6379/0` | پایگاه داده Redis برای کش گزارش‌ها |
| `ANALYTICS_TOPICS_CACHE_TTL_SECONDS` | `300` | طول عمر گزارش موضوعات کش‌شده |
| `CORE_DB_URL` | تنظیم‌نشده | URL کامل اختیاری برای پایگاه داده اصلی |
| `ANALYTICS_DB_URL` | تنظیم‌نشده | URL کامل اختیاری برای پایگاه داده تحلیل |

موتور گزارش با `default_transaction_read_only=on` تراکنش باز می‌کند تا نوشتن
تصادفی در `sarv` در سطح پایگاه داده شکست بخورد.

داشبورد از `VITE_API_BASE_URL` برای تغییر مبدأ API پشتیبانی می‌کند؛ برای
استفاده از `/api` هم‌مبدأ آن را تنظیم‌نشده بگذارید.

---

## احراز هویت

ثبت‌نام فقط برای ساخت نخستین حساب مدیر داشبورد باز است و پس از آن `403`
برمی‌گرداند. حساب‌ها مستقل از کاربران پلتفرم هستند و در جدول `dashboard_users`
داخل `sarv_analytics` ذخیره می‌شوند.

| متد | مسیر | توضیح |
|---|---|---|
| `POST` | `/api/auth/register` | ساخت حساب |
| `POST` | `/api/auth/login` | دریافت JWT |
| `GET` | `/api/auth/me` | حساب احراز هویت‌شده |

بدنه ثبت‌نام و ورود:

```json
{ "username": "admin", "password": "change-me-123" }
```

- نام کاربری به حروف کوچک تبدیل می‌شود و باید ۳ تا ۵۰ کاراکتر از
  `a-z`، `0-9`، `_`، `.` و `-` باشد.
- رمز عبور با bcrypt هش می‌شود و حداکثر ۷۲ بایت است.
- نام کاربری یکتاست؛ تکرار `409` برمی‌گرداند.
- توکن‌ها JWT با الگوریتم HS256 و claimsهای `sub`، `username`، `iss`،
  `iat` و `exp` هستند.
- توکن در هدر `Authorization: Bearer <token>` ارسال می‌شود.
- توکن گم‌شده، نامعتبر، منقضی، یا حساب غیرفعال `401` برمی‌گرداند.

برای محیط‌هایی که چند حساب نیاز دارند، جریان ساخت حساب توسط مدیر احراز هویت‌شده اضافه شود و ثبت‌نام عمومی دوباره باز نشود.

همه نقاط پایانی گزارش به توکن داشبورد نیاز دارند، به‌جز
`GET /api/analytics/public/topics` که فقط پاسخ ثابت موضوعات داغ برای برنامه
اصلی را ارائه می‌کند. بک‌اند، نقطه پایانی متناظر `/api/topics/hot` را با JWT
معمول کاربران پلتفرم محافظت می‌کند.

---

## قراردادهای گزارش‌ها

همه نقاط پایانی گزارش دارای باکت زمانی این پارامترها را می‌پذیرند:

- `start_time` و `end_time` — ISO 8601 و اختیاری. بازه پیش‌فرض هفت روز اخیر
  است.
- `interval` — بازه زمانی مانند `15m`، `1h`، `1d` یا `1w`؛ پیش‌فرض `1h`.
  گزارش موضوعات پست‌ها از interval استفاده نمی‌کند.
- بازه‌ها نیم‌باز `[start_time, end_time)` هستند.
- `start_time >= end_time` خطای `422` برمی‌گرداند.
- بیش از ۱۰۰۰ باکت خطای `422` برمی‌گرداند.
- زمان‌های بدون منطقه زمانی UTC در نظر گرفته می‌شوند.
- باکت‌ها با `date_bin` نسبت به `start_time` تراز و با صفر پر می‌شوند.
- گزارش‌های ساعت‌روز بر اساس UTC هستند.

---

## مرجع API

### `GET /api/analytics/activity`

کاربران فعال در طول زمان، شاخص کاربران فعال و شلوغ‌ترین ساعت UTC.

```json
{
  "start_time": "2026-11-19T00:00:00Z",
  "end_time": "2026-11-26T00:00:00Z",
  "interval": "1h",
  "active_users": 412,
  "busiest_hour": { "hour": 18, "event_count": 9120, "active_users": 208 },
  "buckets": [
    { "period_start": "2026-11-19T00:00:00Z", "active_users": 12, "event_count": 340 }
  ]
}
```

`active_users` تعداد یکتا در کل بازه است. مقدار آخرین باکت برای شاخص
«دوره جاری» در `buckets` موجود است.

### `GET /api/analytics/events`

تعداد کل رویدادها، تفکیک بر اساس نوع، روند و شش نوع برتر به‌همراه `OTHER`.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1h",
  "total_events": 125000,
  "by_type": [
    { "event_type": "VIEW_POST", "count": 80000 },
    { "event_type": "LIKE_POST", "count": 15000 }
  ],
  "top_types": [
    { "event_type": "VIEW_POST", "count": 80000 },
    { "event_type": "OTHER", "count": 500 }
  ],
  "buckets": [
    { "period_start": "...", "counts": { "VIEW_POST": 120, "LIKE_POST": 30 } }
  ]
}
```

همه انواع شناخته‌شده با صفر در `by_type` حاضرند؛ انواع ناشناخته‌ای که از
پایگاه داده می‌آیند حفظ می‌شوند. `top_types` حداکثر شش نوع به‌همراه یک باکت
`OTHER` دارد.

### `GET /api/analytics/engagement`

کاربران فعال، جدید و بازگشتی در طول زمان.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1d",
  "totals": { "active_users": 300, "new_users": 25, "returning_users": 275 },
  "buckets": [
    {
      "period_start": "...",
      "active_users": 120,
      "new_users": 5,
      "returning_users": 115
    }
  ]
}
```

- فعال: کاربران یکتایی که رویداد دارند، بدون توجه به وضعیت حساب.
- جدید: حساب‌های ساخته‌شده در بازه با `status = 'ACTIVE'`.
- بازگشتی: حساب‌های فعالی که قبل از شروع باکت ساخته شده‌اند.

### `GET /api/analytics/peak-hours`

توزیع رویدادها و کاربران فعال در ۲۴ ساعت UTC.

```json
{
  "start_time": "...",
  "end_time": "...",
  "timezone": "UTC",
  "peak_hour": { "hour": 18, "event_count": 9120, "active_users": 208 },
  "buckets": [
    { "hour": 0, "event_count": 100, "active_users": 12 }
  ]
}
```

هر ۲۴ ساعت با صفر پر می‌شوند. در حالت تساوی، ساعت کوچک‌تر انتخاب می‌شود.

### `GET /api/analytics/viewing-time`

میانگین مدت مشاهده کلی، بر اساس منبع و در طول زمان. پارامتر اختیاری
`source=FEED` یا `source=DETAIL`.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1h",
  "overall": { "average_duration_ms": 4200.5, "samples": 3300 },
  "by_source": {
    "FEED": { "average_duration_ms": 4000.0, "samples": 2500 },
    "DETAIL": { "average_duration_ms": 4800.0, "samples": 800 },
    "UNKNOWN": { "average_duration_ms": null, "samples": 0 }
  },
  "buckets": [
    {
      "period_start": "...",
      "average_duration_ms": 4100.0,
      "samples": 120,
      "by_source": {
        "FEED": { "average_duration_ms": 3900.0, "samples": 90 },
        "DETAIL": { "average_duration_ms": 4700.0, "samples": 30 },
        "UNKNOWN": { "average_duration_ms": null, "samples": 0 }
      }
    }
  ]
}
```

فقط رویدادهای `VIEW_POST` با `metadata.duration_ms` معتبر بین ۱ تا
۱٬۸۰۰٬۰۰۰ میلی‌ثانیه نمونه محسوب می‌شوند. منبع خالی یا ناشناخته در
`UNKNOWN` گروه‌بندی می‌شود. میانگین باکت‌ها بر اساس تعداد نمونه وزن‌دهی
می‌شود.

### `GET /api/analytics/most-active-users`

کاربران بر اساس تعداد رویداد مرتب می‌شوند. `limit` پیش‌فرض ۱۰ و بازه مجاز
۱ تا ۱۰۰ است.

```json
{
  "start_time": "...",
  "end_time": "...",
  "limit": 100,
  "users": [
    { "user_id": 7, "username": "feri", "display_name": "Feri", "event_count": 900 }
  ]
}
```

### `GET /api/analytics/topics`

عبارت‌های مهم پست‌ها بر اساس TF-IDF تجمعی در بازه انتخابی. `limit` پیش‌فرض
۲۰ و بازه مجاز ۱ تا ۵۰ است. این نقطه پایانی `interval` نمی‌پذیرد.

```json
{
  "start_time": "...",
  "end_time": "...",
  "limit": 20,
  "post_count": 143,
  "topics": [
    {
      "term": "python",
      "score": 4.2813,
      "document_frequency": 17
    }
  ],
  "summary": "Dominant topics: python, redis."
}
```

هر پست حذف‌نشده با محتوای غیرخالی یک سند TF-IDF است. متن به حروف کوچک
تبدیل می‌شود، به واژه‌های یونیکد با حداقل دو کاراکتر تقسیم می‌شود و
stop wordهای انگلیسی حذف می‌شوند. `score` هر عبارت مجموع مقادیر TF-IDF آن
در تمام پست‌هاست. `document_frequency` تعداد پست‌های شامل عبارت است.
`post_count` پست‌هایی را هم شامل می‌شود که متنشان پس از tokenization خالی
می‌شود. در حالت تساوی، عبارت‌ها بر اساس حروف الفبا مرتب می‌شوند.

پاسخ‌ها هدر `X-Cache` دارند:

- `HIT`: پاسخ از Redis برگشته است.
- `MISS`: پاسخ محاسبه و در Redis ذخیره شده است.
- `BYPASS`: Redis در دسترس نبوده و پاسخ بدون کش محاسبه شده است.

### `GET /api/analytics/public/topics`

گزارش ثابت مورد استفاده ریل موضوعات داغ برنامه اصلی. این مسیر به توکن داشبورد
نیاز ندارد و همان شکل `TopicsResponse` مسیر `/topics` را برمی‌گرداند.

- محدودیت همیشه `5` است.
- بازه همیشه هفت روز منتهی به باکت پنج‌دقیقه‌ای جاری کش است؛ بنابراین همه
  فراخوان‌ها در طول یک دوره TTL از یک کلید Redis استفاده می‌کنند.
- پارامترهای پرس‌وجو نادیده گرفته می‌شوند؛ این مسیر نمی‌تواند بازه دلخواه یا
  گزارش بزرگ‌تر درخواست کند.
- همان کش Redis، هدر `X-Cache`، متریک‌ها و رفتار fail-open اعمال می‌شوند.

### `GET /health`

نقطه پایانی باز که هر دو پایگاه داده را بررسی می‌کند. در صورت در دسترس
نبودن هر کدام `503` برمی‌گرداند.

---

## مایگریشن‌ها

پایگاه داده تحلیل به‌صورت مستقل مایگریشن می‌شود:

```bash
cd intelligence/analytics/analytics-api
uv run alembic upgrade head
```

مایگریشن اولیه فقط جدول `dashboard_users` را می‌سازد. شمای `sarv` توسط
بک‌اند مدیریت می‌شود و این سرویس هرگز آن را تغییر نمی‌دهد.

---

## تست

تست‌ها از `unittest` استاندارد و یک نشست جعلی SQLAlchemy استفاده می‌کنند و
به پایگاه داده نیاز ندارند:

```bash
cd intelligence/analytics/analytics-api
uv run python -m unittest discover -s tests -v
```

پوشش تست‌ها:

- ثبت‌نام، ورود، انقضای JWT، حساب غیرفعال
- نیاز به احراز هویت در گزارش‌ها
- اعتبارسنجی بازه، interval، source و limit
- پر کردن باکت‌ها با صفر و توزیع ۲۴ ساعته
- گروه‌بندی شش نوع برتر با `OTHER`
- گروه‌بندی زمان مشاهده و میانگین وزن‌دهی‌شده
- رتبه‌بندی پرکارترین کاربران
- رتبه‌بندی TF-IDF، فراوانی اسناد، واژگان خالی و محدودیت‌ها
- رفتار HIT، MISS و BYPASS کش Redis، TTL و پاسخ‌های کش نامعتبر
- بازه و محدودیت ثابت مسیر عمومی موضوعات داغ، باکت کش مشترک و دسترسی بدون
  توکن داشبورد

`.github/workflows/analytics.yml` این مجموعه را روی تغییرات
`intelligence/analytics/**` اجرا می‌کند.

---

## نکات

- بازه پیش‌فرض گزارش‌ها هفت روز اخیر است. داده‌های خارج از بازه انتخاب‌شده
  حذف می‌شوند؛ بنابراین بازه‌ای بدون رویداد، نمودارهای خالی و KPI صفر نشان
  می‌دهد.
- همه زمان‌ها و گزارش‌های ساعت‌روز بر اساس UTC هستند و با API هماهنگ‌اند.
- گزارش موضوعات پست‌ها نزدیک به لحظه‌ای است: پاسخ کش‌شده می‌تواند تا
  `ANALYTICS_TOPICS_CACHE_TTL_SECONDS` قدیمی باشد. قطعی Redis هرگز این نقطه
  پایانی را از دسترس خارج نمی‌کند و `/health` عمداً به Redis وابسته نیست.
- `vite preview` و باز کردن مستقیم `dist/index.html` درخواست‌های `/api` را
  پروکسی نمی‌کنند؛ برای توسعه محلی از `npm run dev` استفاده کنید.

---

## وضعیت پیاده‌سازی

- گزارش‌ها: فعالیت، رویدادها، موضوعات پست‌ها، پست‌های داغ، تعامل، ساعات اوج، زمان مشاهده پست و نشست فید
  و پرکارترین کاربران پیاده‌سازی شده‌اند.
- کش: گزارش موضوعات با Redis، TTL و رفتار fail-open پیاده‌سازی شده است.
- احراز هویت: پیاده‌سازی شده (ساخت نخستین مدیر، توکن Bearer JWT)؛ فقط گزارش
  ثابت عمومی موضوعات داغ بدون احراز هویت است و فرانت‌اند اصلی آن را از مسیر
  احراز‌شده بک‌اند می‌گیرد.
- فرانت‌اند اصلی: ریل موضوعات داغ از گزارش ثابت عمومی از طریق بک‌اند استفاده
  می‌کند.
- مشاهده‌پذیری: مسیر `/metrics` و هدف اسکرپ Prometheus.
- مایگریشن‌ها: برای حساب‌های داشبورد پیاده‌سازی شده‌اند.
- استقرار: Dockerfile و سرویس‌های Compose برای API و داشبورد پیاده‌سازی
  شده‌اند.
- رابط کاربری: به‌صورت داشبورد React در `analytics-ui` پیاده‌سازی شده است،
  شامل صفحه اختصاصی موضوعات پست‌ها و نمودار موضوعات در نمای کلی.
