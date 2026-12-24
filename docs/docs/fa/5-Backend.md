# بک‌اند اصلی (Core Backend)

این مستند پیاده‌سازی سرویس بک‌اند اصلی را شرح می‌دهد؛ سرویسی که نقطه ورود تمامی درخواست‌های کاربران است و منطق اصلی کسب‌وکار پلتفرم را اجرا می‌کند.

مستند شامل پشته فناوری، ساختار پروژه، مرجع API، احراز هویت، ذخیره‌سازی رسانه، ثبت رویداد، مدیریت خطا، پیکربندی و تست است و **وضعیت فعلی پیاده‌سازی** را بازتاب می‌دهد. بخش‌هایی که طراحی شده‌اند ولی هنوز ساخته نشده‌اند در انتهای مستند، در بخش «وضعیت پیاده‌سازی» آمده‌اند.

---

## نمای کلی

بک‌اند اصلی یک برنامه سمت سرور است که با Java و Spring Boot نوشته شده و مسئولیت‌های زیر را بر عهده دارد:

- مدیریت کاربران، پروفایل‌ها و احراز هویت
- پست‌ها و تعاملات کاربران (واکنش، کامنت، بازنشر، نقل‌قول، دنبال‌کردن)
- آپلود و ارائه فایل‌های رسانه‌ای
- ثبت رویدادهای رفتاری کاربران برای تحلیل و پیشنهاددهی
- ارتباط با سرویس پیشنهاددهی (رتبه‌بندی فید با تخریب مهربانانه)

همه درخواست‌ها از طریق REST API ارائه می‌شوند و با احراز هویت مبتنی بر JWT محافظت می‌شوند.

---

## پشته فناوری

| موضوع | فناوری |
|---------|------------|
| زبان / زمان اجرا | Java 25 |
| فریم‌ورک | Spring Boot 4.1 (MVC, Data JPA, Security, Validation, AOP) |
| پایگاه داده | PostgreSQL با Spring Data JPA / Hibernate |
| مهاجرت‌ها | Flyway (`spring-boot-starter-flyway`) |
| احراز هویت | JWT (JJWT 0.13) و هش رمز عبور با BCrypt |
| مستندات API | springdoc-openapi (Swagger UI) |
| ذخیره‌سازی رسانه | فایل‌سیستم محلی (`LocalStorageService`) |
| ابزار کمکی | Lombok |
| تست | JUnit 5، MockMvc و Testcontainers Postgres |

---

## ساختار پروژه

بک‌اند از معماری لایه‌ای پیروی می‌کند. ریشه سورس در `backend/src/main/java/com/github/ferigeek/sarv/` قرار دارد:

```
controller/   نقاط پایانی REST (Auth, User, Follow, Post, Reaction, Media, Feed, Topic)
service/      منطق کسب‌وکار (Auth, User, Follow, Post, Reaction, Media, Feed,
              CustomUserDetails, LocalStorage, واسط ObjectStorage)
repository/   مخزن‌های Spring Data JPA
entity/       موجودیت‌های JPA (User, Post, Media, Follow, Reaction, EventLog)
entity/type/  Enum ها (PostCategory, EventType, Gender, UserStatus)
dto/          اشیای انتقال داده request/ و response/
security/     SecurityConfig, JwtUtil, JwtAuthFilter, OpenApiConfig
exception/    استثناهای سفارشی + GlobalExceptionHandler
client/       RecommendationClient + AnalyticsClient (رتبه‌بندی فید و موضوعات داغ)
config/       RestClientConfig (کلاینت‌های HTTP توصیه‌گر و تحلیل داده)
```

درخواست‌های HTTP ابتدا در لایه کنترلر پردازش می‌شوند؛ جایی که احراز هویت، اعتبارسنجی و کنترل دسترسی انجام می‌گیرد. منطق کسب‌وکار در لایه سرویس و ذخیره‌سازی و بازیابی داده‌ها از طریق لایه مخزن انجام می‌شود.

---

## مرجع API

همه نقاط پایانی با پیشوند `/api` شروع می‌شوند. به جز مواردی که با **عمومی** مشخص شده‌اند، هر نقطه پایانی به هدر `Authorization: Bearer <token>` نیاز دارد و در صورت نبود یا نامعتبر بودن JWT پاسخ `401` برمی‌گرداند. مصرف‌کننده اصلی وب‌کلاینت فرانت‌اند است (به [7-Frontend.md](./7-Frontend.md) مراجعه کنید) که این اندپوینت‌ها را به‌صورت هم‌مبدأ از طریق پراکسی `/api` خود صدا می‌زند.

### احراز هویت (`/api/auth`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| POST | `/api/auth/register` | عمومی | ثبت‌نام کاربر جدید و بازگرداندن پروفایل به همراه توکن JWT |
| POST | `/api/auth/login` | عمومی | احراز هویت کاربر و بازگرداندن `{"token": "<jwt>"}` |

فیلدهای ثبت‌نام: `username` (حداقل ۲ کاراکتر)، `password` (۸ تا ۵۰ کاراکتر)، `confirmPassword` (باید با `password` مطابقت داشته باشد)، `email`، `displayName` (حداقل ۲ کاراکتر)، `gender` (`MALE`, `FEMALE`, `RATHER_NOT_TO_SAY`). نام کاربری تکراری با `409 Conflict` رد می‌شود. در هر ورود موفق رویداد `LOGIN` ثبت می‌شود؛ ثبت‌نام نیز ورود خودکار انجام می‌دهد و بنابراین هم رویداد `LOGIN` و هم رویداد `REGISTER` تولید می‌کند.

### کاربران و پروفایل (`/api/users`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| GET | `/api/users/{userId}` | bearer | بازگرداندن پروفایل یک کاربر؛ ثبت رویداد `VIEW_PROFILE` |
| GET | `/api/users/me` | bearer | بازگرداندن پروفایل کاربر احراز هویت‌شده؛ ثبت رویداد `VIEW_PROFILE` |
| GET | `/api/users/me/summary` | bearer | بازگرداندن شناسه، نام کاربری، نام نمایشی و شناسه آواتار کاربر احراز هویت‌شده (`UserSummaryResponse`)؛ رویداد `VIEW_PROFILE` ثبت نمی‌شود تا واکشی کاربر نشست، آمار بازدید پروفایل را آلوده نکند |
| PUT | `/api/users/me` | bearer | به‌روزرسانی پروفایل کاربر احراز هویت‌شده |
| GET | `/api/users?query=` | bearer | جست‌وجوی کاربران بر اساس نام کاربری یا نام نمایشی (بدون حساسیت به بزرگی/کوچکی حروف، تطبیق جزئی)، صفحه‌بندی‌شده |
| GET | `/api/users/{userId}/posts` | bearer | پست‌های صفحه‌بندی‌شده یک کاربر، از جدید به قدیم (`size=10, sort=createdAt,DESC`)؛ برای کاربران ناشناس صفحه خالی |
| GET | `/api/users/{userId}/reacted-posts?filter=` | bearer | پست‌های صفحه‌بندی‌شده‌ای که کاربر به آن‌ها واکنش نشان داده، از جدیدترین واکنش؛ `filter` برابر `ALL` (پیش‌فرض)، `LIKE` یا `DISLIKE` است؛ پارامتر `sort` کلاینت نادیده گرفته می‌شود؛ پست‌های حذف نرم‌شده کنار گذاشته می‌شوند |
| GET | `/api/users/{userId}/stats` | bearer | تعداد دنبال‌کننده‌ها و دنبال‌شونده‌ها (`{userId, followerCount, followingCount}`)، جداگانه از پروفایل سرو می‌شود تا محاسبه شمارش‌ها هیچ‌وقت نمایش پروفایل را متوقف نکند |

فیلدهای به‌روزرسانی پروفایل: `displayName` (الزامی، حداقل ۲ کاراکتر)، `bio` (اختیاری)، `location` (اختیاری)، `gender` (الزامی)، `profilePictureId` (شناسه رسانه، اختیاری). از معنای `PUT` استفاده می‌شود: فیلدهایی که `null` یا خالی ارسال شوند پاک می‌شوند، به جز `displayName` و `gender` که الزامی هستند.

### دنبال‌کردن (`/api/users/{userId}/followers`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| GET | `/api/users/{userId}/followers` | bearer | فهرست صفحه‌بندی‌شده دنبال‌کننده‌های کاربر |
| GET | `/api/users/{userId}/following` | bearer | فهرست صفحه‌بندی‌شده کاربرانی که کاربر دنبال می‌کند |
| POST | `/api/users/{userId}/followers` | bearer | دنبال‌کردن کاربر؛ پاسخ `201 Created`؛ ثبت رویداد `FOLLOW_USER` |
| DELETE | `/api/users/{userId}/followers` | bearer | لغو دنبال‌کردن؛ پاسخ `204 No Content`؛ ثبت رویداد `UNFOLLOW_USER` |

دنبال‌کردن خود با یک محدودیت چک در پایگاه داده جلوگیری می‌شود.

### پست‌ها (`/api/posts`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| GET | `/api/posts/{postId}` | bearer | بازگرداندن پست و افزایش `view_count` آن؛ ثبت رویداد `VIEW_POST` (هدر اختیاری `X-Session-Id` روی ردیف رویداد ذخیره می‌شود؛ UUID نامعتبر با `400` رد می‌شود) |
| POST | `/api/posts/{postId}/dwell` | bearer | گزارش زمان مشاهده پست؛ پاسخ `204 No Content` و بدون افزایش `view_count`؛ ثبت رویداد `VIEW_POST` با `metadata {duration_ms, source}` |
| GET | `/api/posts/{postId}/author` | bearer | بازگرداندن شناسه، نام کاربری، نام نمایشی و شناسه آواتار نویسنده پست (`UserSummaryResponse`)؛ رویداد `VIEW_PROFILE` ثبت نمی‌شود تا سربرگ کارت‌های فید، آمار بازدید پروفایل را آلوده نکند |
| GET | `/api/posts/search?query=` | bearer | جست‌وجوی متن پست‌ها (بدون حساسیت به بزرگی/کوچکی حروف، تطبیق جزئی)، صفحه‌بندی‌شده؛ `query` خالی با `400` رد می‌شود؛ پیش‌فرض `size=10, sort=createdAt,DESC` |
| POST | `/api/posts` | bearer | ایجاد پست؛ پاسخ `201 Created` با هدر `Location`؛ ثبت رویداد `CREATE_POST` |
| GET | `/api/posts/{postId}/comments?sortBy=` | bearer | کامنت‌های صفحه‌بندی‌شده یک پست؛ `sortBy` برابر `NEWEST` (پیش‌فرض، `createdAt DESC`) یا `MOST_LIKED` (`likeCount DESC`) است؛ پارامتر `sort` کلاینت نادیده گرفته می‌شود |
| PUT | `/api/posts/{postId}` | bearer | به‌روزرسانی محتوا/رسانه پست؛ فقط مالک (در غیر این صورت `403`) |
| DELETE | `/api/posts/{postId}` | bearer | حذف نرم پست؛ فقط مالک |

پست با این فیلدها ساخته می‌شود: `postCategory`، `content` (حداکثر ۲۸۰ کاراکتر)، `mediaId`، `parentId`، `repostOfId`. دسته پست تعیین می‌کند کدام فیلدها معتبر هستند:

| دسته | محتوا/رسانه | `parentId` | `repostOfId` |
|----------|---------------|------------|--------------|
| NORMAL | حداقل یکی الزامی | ممنوع | ممنوع |
| COMMENT | حداقل یکی الزامی | الزامی | اختیاری (کامنت به سبک نقل‌قول) |
| QUOTE | حداقل یکی الزامی | ممنوع | الزامی |
| REPOST | هر دو ممنوع | ممنوع | الزامی |

ترکیب‌های نامعتبر با `400 Bad Request` (`PostNotValidException`) رد می‌شوند. ایجاد `COMMENT` به‌صورت اتمیک `comment_count` پست والد را افزایش می‌دهد. به‌روزرسانی پست از معنای `PUT` استفاده می‌کند تا فیلد با `null` صریحاً پاک شود. حذف پست `deleted_at` را تنظیم می‌کند و ارجاع اجباری نویسنده را حفظ می‌کند؛ پست حذف‌شده از خواندن‌ها و فیدها کنار گذاشته می‌شود (حذف نرم).

### واکنش‌ها (`/api/posts/{postId}/reactions`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| POST | `/api/posts/{postId}/reactions` | bearer | افزودن یا تغییر واکنش (`reactionType`: `1` = لایک، `-1` = دیسلایک)؛ ثبت رویداد `LIKE_POST` برای لایک و `DISLIKE_POST` برای دیسلایک |
| GET | `/api/posts/{postId}/reactions` | bearer | بازگرداندن تعداد لایک/دیسلایک و واکنش فعلی کاربر (`0` = بدون واکنش) |
| DELETE | `/api/posts/{postId}/reactions` | bearer | حذف واکنش کاربر؛ پاسخ `204 No Content` |

هر کاربر حداکثر یک واکنش برای هر پست دارد (محدودیت یکتا روی `post_id + user_id`). افزودن واکنش از نوع مخالف، واکنش قبلی را تغییر می‌دهد و شمارنده‌های `like_count` / `dislike_count` پست متناسباً به‌روزرسانی می‌شوند. لایک رویداد `LIKE_POST` و دیسلایک رویداد `DISLIKE_POST` ثبت می‌کند؛ حذف واکنش ثبت نمی‌شود.

### فید (`/api/feed`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| GET | `/api/feed/chronological` | bearer | فید زمانی عمومی — `deletedAt IS NULL` مرتب `createdAt DESC, id DESC`. پیش‌فرض `page=0,size=20`؛ پارامتر `sort` کلاینت نادیده گرفته می‌شود |
| GET | `/api/feed/following` | bearer | پست‌های کاربران دنبال‌شده، مرتب `createdAt DESC, id DESC`؛ صفحه‌بندی‌شده و با ثبت `feed_type=following` |
| GET | `/api/feed/recommended` | bearer | فید شخصی‌سازی‌شده — ارسال `page/size` به سرویس توصیه‌گر، ترتیب `score desc`، نادیده گرفتن `sort` کلاینت و تخریب مهربانانه به فید زمانی در خطا |
| POST | `/api/feed/dwell` | bearer | ثبت زمان مشاهده کل نشست فید (`durationMs` بین ۱ تا ۱٬۸۰۰٬۰۰۰، `feedType` و شناسه نشست اختیاری) به‌صورت `FEED_DWELL`؛ پاسخ `204` |

هر دو نقطه پایانی به `Authorization: Bearer <token>` نیاز دارند و `Page<PostResponse>` با شکل یکسان برمی‌گردانند:

```json
{
  "content": [
    {
      "id": 1,
      "userId": 10,
      "postCategory": "NORMAL",
      "content": "hello world",
      "createdAt": "2026-09-02T10:00:00+00:00",
      "updatedAt": "2026-09-02T10:00:00+00:00",
      "mediaId": 5,
      "repostOfId": null,
      "parentId": null,
      "viewCount": 5,
      "likeCount": 2,
      "dislikeCount": 1,
      "commentCount": 0
    }
  ],
  "page": { "size": 20, "number": 0, "totalElements": 100, "totalPages": 5 }
}
```

**درخواست:**
`GET /api/feed/chronological?page=0&size=20`، `GET /api/feed/following?page=0&size=20` و `GET /api/feed/recommended?page=1&size=10` (`sort` در هر سه نادیده گرفته می‌شود). فید خالی `content: []` با `totalElements: 0` برمی‌گرداند.

**قوانین کسب‌وکار:**
- فیلتر حذف نرم — هر دو `findChronologicalFeed` و `findAllByIdsFiltered` روی `deletedAt IS NULL` فیلتر می‌کنند.
- شمارش بازدید — هر پستی که از هر یک از دو نقطه پایانی فید سرو شود، یک بازدید می‌گیرد (افزایش اتمیک دسته‌ای با `incrementViewCounts`) و `PostResponse` برگردانده‌شده از قبل آن را نشان می‌دهد؛ پست‌های حذف‌شده/یافت‌نشده هیدراته از افزایش کنار گذاشته می‌شوند.
- حفظ ترتیب رتبه — recommended از طریق `findAllByIdsFiltered` هیدراته و در حافظه به ترتیب `score desc` دوباره مرتب می‌شود؛ `post_id` نامعتبر نادیده گرفته می‌شود، پست‌های حذف‌شده/یافت‌نشده حذف می‌شوند اما `total` همچنان `total` توصیه‌گر را نشان می‌دهد (ممکن است در صفحه آخر حفره صفحه‌بندی ایجاد شود).
- صفحه‌بندی — `total` زمانی = شمارش DB؛ `total` پیشنهادی = `total` سرویس توصیه‌گر قبل از فیلتر (در صورت قدیمی بودن به `content.size()` می‌افتد).

**خطاها:**
`403 Forbidden` بدون احراز هویت، `404 Not Found` `User not found with username: <ghost>` فقط در recommended (جست‌وجوی نام کاربری)، `405 Method Not Allowed` برای `POST/PUT/DELETE` روی همان مسیر، `400 Bad Request` برای `?page=abc` (`MethodArgumentTypeMismatchException`)، `500 Internal Server Error` فقط وقتی هم recommended و هم fallback زمانی خطا دهند. تایم‌اوت/۵۰۰/بدنه خالی/خطای تجزیه توصیه‌گر هیچ‌وقت ۵۰۰ برنمی‌گرداند — `WARN` ثبت کرده و صفحه زمانی را شفاف برمی‌گرداند.

**وابستگی‌ها:**
`recommendation.base-url` (متغیر `RECOMMENDATION_URL`، پیش‌فرض `http://recommendation:8000` از طریق `RestClientConfig`) و `recommendation.timeout-ms` (`RECOMMENDATION_TIMEOUT_MS`، پیش‌فرض `1500`، در تست `500`) با `SimpleClientHttpRequestFactory` برای تایم‌اوت connect/read و بررسی سلامت `GET /health` (docker-compose `interval 10s`).

هر دو نقطه پایانی `REQUEST_FEED` را با `metadata {feed_type: chronological|recommended}` برای تحلیل ثبت می‌کنند؛ به بخش ثبت رویداد مراجعه کنید.

### موضوعات (`/api/topics`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| GET | `/api/topics/hot` | bearer | پنج عبارت مهم پست‌ها از Analytics همراه با تعداد پست‌های هر عبارت |

```json
{
  "topics": [
    { "term": "python", "documentFrequency": 17 }
  ]
}
```

این نقطه پایانی برای همه کاربران احراز هویت‌شده پلتفرم در دسترس است.
`AnalyticsClient` مسیر `GET /api/analytics/public/topics` را درخواست می‌کند؛
محدودیت پنج موضوع، بازه هفت‌روزه، محاسبه TF-IDF و کش Redis متعلق به Analytics
است. بک‌اند جزئیات داخلی کش را نمی‌خواند و تکرار نمی‌کند. تایم‌اوت یا خطای
سرویس بالادستی `502 Bad Gateway` برمی‌گرداند و بقیه برنامه در دسترس می‌ماند.

### رسانه (`/api/media`)

| متد | مسیر | احراز هویت | توضیح |
|--------|------|------|-------------|
| POST | `/api/media` | bearer | آپلود فایل (`multipart/form-data`، فیلد `file`، حداکثر ۵۰ مگابایت)؛ بازگرداندن `{id, url}` |
| GET | `/api/media/{mediaId}` | bearer | ارسال فایل ذخیره‌شده با نوع MIME آن |
| GET | `/api/media/{mediaId}/metadata` | bearer | بازگرداندن فراداده: `id`, `size`, `name`, `mimeType`, `createdAt` |

آپلودها با SHA-256 آدرس‌دهی محتوا می‌شوند؛ بنابراین محتوای یکسان فقط یک بار ذخیره می‌شود. آپلود مجدد بایت‌هایی که قبلاً وجود دارند، به‌جای خطا همان `{id, url}` موجود را با `201 Created` برمی‌گرداند — ردیف `Media` تکراری ساخته نمی‌شود (در حالت مسابقه هم‌زمان، به ردیف برنده ارجاع داده می‌شود).

---

## احراز هویت و مجوز

1. `POST /api/auth/register` کاربر را می‌سازد (رمز عبور با BCrypt هش می‌شود) و بلافاصله JWT برمی‌گرداند. `POST /api/auth/login` اعتبارنامه را از طریق `AuthenticationManager` اسپرینگ سکیوریتی بررسی و توکن جدید صادر می‌کند.
2. JWT با HS256 امضا می‌شود و شامل `sub` (نام کاربری)، `iat` و `exp` است. کلید امضا از متغیر محیطی `JWT_SECRET` خوانده می‌شود و باید حداقل ۳۲ بایت باشد؛ `JWT_EXPIRATION` طول عمر توکن را به میلی‌ثانیه مشخص می‌کند.
3. هر درخواست از `JwtAuthFilter` عبور می‌کند؛ این فیلتر توکن را از هدر `Authorization: Bearer <token>` استخراج، اعتبار آن را بررسی، کاربر را بارگذاری و زمینه امنیتی را تنظیم می‌کند. نشست‌ها بدون حالت (stateless) هستند و CSRF غیرفعال است.
4. مسیرهای عمومی: `/api/auth/login`، `/api/auth/register`، `/actuator/**`، `/swagger-ui.html`، `/swagger-ui/**`، `/v3/api-docs/**`. بقیه نقاط پایانی نیازمند احراز هویت هستند.
5. `CustomUserDetailsService` وضعیت کاربر را به حالت حساب نگاشت می‌کند: فقط کاربران `ACTIVE` فعال هستند و کاربران `SUSPENDED` حساب قفل‌شده دارند.

مشخصات OpenAPI با طرح امنیتی سراسری `bearerAuth` در `/swagger-ui.html` در دسترس است.

---

## ذخیره‌سازی رسانه

فایل‌های رسانه‌ای روی **فایل‌سیستم محلی** ذخیره می‌شوند — در پیاده‌سازی فعلی از Object Storage استفاده نمی‌شود.

- `ObjectStorageService` یک واسط کوچک (`uploadObject`, `download`, `delete`) است که جریان رسانه را از پیاده‌سازی مشخص جدا می‌کند.
- `LocalStorageService` پیاده‌سازی فعلی است. فایل‌ها در دایرکتوری مشخص‌شده توسط `STORAGE_DIR` (پیش‌فرض `uploads`) نوشته می‌شوند. نام فایل، هش SHA-256 محتواست که هم حذف داده تکراری (deduplication) و هم کلیدهای پایدار فراهم می‌کند.
- عملیات دانلود و حذف بررسی می‌کنند که مسیر نهایی داخل دایرکتوری ذخیره‌سازی بماند تا از حملات مسیرگذاری (path traversal) جلوگیری شود.
- پایگاه داده فقط فراداده را نگه می‌دارد: `size`, `name`, `mime_type`, `sha_256` (یکتا), `created_at`, `owner_id`. رسانه از پست‌ها (`media_id`) و پروفایل کاربران (`profile_picture`) ارجاع داده می‌شود.

---

## ثبت رویداد

رفتار کاربران با فراخوانی‌های صریح و بهترین‌تلاش (best-effort) به `EventLogService` از لایه سرویس ثبت می‌شود:

- متدهای سرویس `eventLogService.logX(...)` را صدا می‌زنند (مثل `logLogin`، `logProfileView`، `logFeedRequest`) که داخل کمک‌متدهای `logXSafely` پیچیده شده‌اند و خطاها را می‌بلعند تا تحلیل هیچ‌وقت درخواست را خراب نکند.
- متدهای `EventLogService` با `@Async` اجرا می‌شوند: رویدادها خارج از مسیر درخواست در نخی جدا ذخیره می‌شوند.
- اسکیمای `event_logs` شامل `session_id` (گروه‌بندی کنش‌های یک نشست کاربری؛ بی‌رابطه با JWT) و `metadata` (JSONB، برای اطلاعات خاص هر رویداد) نیز هست. شناسه نشست متعلق به فرانت‌اند است (یک UUID برای هر زبانه مرورگر) و با هدر `X-Session-Id` می‌آید و بدنه dwell جایگزین آن است. قرارداد `metadata` برای هر نوع رویداد: `REQUEST_FEED` برابر `{feed_type: chronological|recommended}` و گزارش‌های dwell برابر `{duration_ms, source: DETAIL|FEED}` است.
- در نتیجه `VIEW_POST` دو شکل دارد: ردیف‌های بازدید خام (از `GET /api/posts/{postId}`) و ردیف‌های dwell (از `POST /api/posts/{postId}/dwell` با اعتبارسنجی `durationMs` در بازه `1..1800000`). شمارش بازدیدها باید ردیف‌های dwell را کنار بگذارد (`metadata ? 'duration_ms'`)؛ درگیری کاربر با میانگین `(metadata->>'duration_ms')::bigint` روی ردیف‌های dwell سنجیده می‌شود. ردیف‌های یک بازدید با `(user_id, post_id, session_id)` و ترتیب `created_at` به هم جفت می‌شوند.

انواع رویداد: `VIEW_POST`, `LIKE_POST`, `DISLIKE_POST`, `CREATE_COMMENT`, `REPOST_POST`, `QUOTE_POST`, `FOLLOW_USER`, `UNFOLLOW_USER`, `VIEW_PROFILE`, `CREATE_POST`, `REQUEST_FEED`, `LOGIN`, `REGISTER`, `FEED_DWELL`. `REQUEST_FEED` توسط فیدهای زمانی، دنبال‌شده‌ها و پیشنهادی تولید می‌شود. `FEED_DWELL` دارای `{feed_type, duration_ms}` است و زمان مشاهده کل نشست فید را نگه می‌دارد.

---

## مدیریت خطا

همه خطاها توسط `GlobalExceptionHandler` به پاسخ‌های `ProblemDetail` (RFC 9457) تبدیل می‌شوند:

| وضعیت | کد HTTP |
|-----------|-------------|
| موجودیت یافت نشد (کاربر، پست، رسانه) | `404 Not Found` |
| خطای اعتبارسنجی، JSON نامعتبر، درخواست بد | `400 Bad Request` |
| تغییر بدون مجوز (غیر از مالک) | `403 Forbidden` |
| نام کاربری تکراری | `409 Conflict` |
| مسابقه ایجاد منبع تکراری (نقض یکپارچگی داده) | `409 Conflict` |
| اعتبارنامه نادرست / شکست احراز هویت | `401 Unauthorized` |
| متد HTTP اشتباه روی مسیر موجود | `405 Method Not Allowed` |
| خطای فرارکرده سرویس توصیه‌گر پایین‌دستی | `502 Bad Gateway` |
| در دسترس نبودن Analytics هنگام بارگذاری موضوعات داغ | `502 Bad Gateway` |
| خطای ذخیره‌سازی و استثناهای غیرمنتظره | `500 Internal Server Error` |

هر `ProblemDetail` شامل `status`, `title`, `detail` و `instance` (URI درخواست) است. نکته‌ها: نوع رسانه پشتیبانی‌نشده به `400` نگاشت می‌شود (نه `415` معمول)؛ مسیر `502` در حال حاضر از نقاط پایانی فید دست‌نیافتنی است چون `FeedService` خطاهای پایین‌دستی را گرفته و به فید زمانی برمی‌گردد.

---

## صفحه‌بندی

نقاط پایانی فهرستی، اشیای `Page` اسپرینگ دیتا را با `page`, `size`, `totalElements` و `totalPages` برمی‌گردانند. اندازه پیش‌فرض صفحه ۲۰ است؛ مرتب‌سازی پیش‌فرض: جست‌وجوی کاربران بر اساس `username`، پست‌های کاربر و جست‌وجوی پست بر اساس `createdAt DESC`، کامنت‌های پست با `sortBy` سمت سرور (`NEWEST`/`MOST_LIKED`)، دنبال‌کننده‌ها بر اساس `follower.username`، دنبال‌شونده‌ها بر اساس `followed.username`، فید زمانی بر اساس `createdAt DESC`؛ پست‌های واکنش‌نشان‌داده‌شده و فید پیشنهادی **بدون مرتب‌سازی** هستند (به ترتیبِ تاریخ واکنش از جدید به قدیم و `score desc` سمت سرور، هر `sort` کلاینت نادیده گرفته می‌شود). کلاینت‌ها می‌توانند با پارامترهای استاندارد `page`, `size`, `sort` آن را تغییر دهند، مگر جایی که ترتیب سمت سرور تعیین می‌شود؛ recommended مقدار `page/size` را به سرویس توصیه‌گر (`size` ۱ تا ۱۰۰) ارسال کرده و `total` آن را برای فراداده صفحه استفاده می‌کند.

---

## پایگاه داده و مهاجرت‌ها

- اسکیما منحصراً با مهاجرت‌های Flyway در `backend/src/main/resources/db/migration/` مدیریت می‌شود (`V1` تا `V10`). نسخه ۹ قیدهای یکپارچگی واکنش/شمارنده، ایندکس ترتیب فید و نوع `FEED_DWELL` را اضافه می‌کند؛ نسخه ۱۰ یکتایی فراداده رسانه را به `(sha_256, owner_id)` محدود می‌کند.
- Hibernate با `ddl-auto=validate` پیکربندی شده است؛ بنابراین نگاشت موجودیت‌ها هنگام راه‌اندازی با اسکیمای مهاجرت‌شده بررسی می‌شود.
- اسکیمای کامل در [4-Database.md](./4-Database.md) شرح داده شده است.

---

## پیکربندی و متغیرهای محیطی

متغیرهای محیطی مورد نیاز (به `.env.example` در ریشه مخزن مراجعه کنید):

| متغیر | توضیح |
|----------|-------------|
| `DB_URL` | آدرس JDBC پایگاه داده PostgreSQL |
| `DB_USERNAME` | نام کاربری پایگاه داده |
| `DB_PASSWORD` | رمز عبور پایگاه داده |
| `JWT_SECRET` | کلید امضای JWT (حداقل ۳۲ بایت) |
| `JWT_EXPIRATION` | طول عمر توکن به میلی‌ثانیه |
| `STORAGE_DIR` | دایرکتوری ذخیره‌سازی رسانه (پیش‌فرض `uploads`) |
| `RECOMMENDATION_URL` | آدرس پایه سرویس توصیه‌گر (پیش‌فرض `http://recommendation:8000`؛ به‌صورت محلی `http://localhost:8000`) |
| `RECOMMENDATION_TIMEOUT_MS` | تایم‌اوت HTTP فراخوانی توصیه‌گر به میلی‌ثانیه (پیش‌فرض `1500`؛ در تست `500`) |
| `ANALYTICS_URL` | آدرس پایه API تحلیل داده (پیش‌فرض `http://analytics_api:8001`؛ Compose از همان میزبان استفاده می‌کند) |
| `ANALYTICS_TIMEOUT_MS` | تایم‌اوت HTTP فراخوانی Analytics به میلی‌ثانیه (پیش‌فرض `2000`؛ در تست `500`) |

آپلود فایل به ۵۰ مگابایت در هر درخواست محدود شده است (`spring.servlet.multipart`).

---

## تست

مجموعه تست شامل موارد زیر است:

- **تست‌های کنترلر** با MockMvc برای همه کنترلرها از جمله `FeedController` (زمانی و پیشنهادی: صفحه‌بندی، احراز هویت، ۴۰۴، ۴۰۵، شکل یکسان `Page<PostResponse>`، نادیده‌گرفتن sort)، `TopicController` (احراز هویت، شکل پاسخ، داده خالی، خطای Analytics) و `PostController` (پست‌های کاربر، کامنت‌های پست با `sortBy`، پست‌های واکنش‌نشان‌داده‌شده با `filter`، جست‌وجوی پست، اعتبارسنجی، احراز هویت، فراداده صفحه‌بندی).
- **تست‌های واحد سرویس** برای Auth, User, Follow, Post, Reaction, Media و `Feed` (زمانی: نگاشت مستقل از رتبه، ثبت تعداد بازدید؛ پیشنهادی: هیدراته با حفظ ترتیب رتبه، fallback خالی/استثنا به زمانی، نادیده‌گرفتن `post_id` نامعتبر، فیلتر حذف‌شده، افزایش بازدید فقط پست‌های قابل‌مشاهده، انتشار `UserNotFound`، فراداده total) به‌علاوه `CustomUserDetailsService`. `AnalyticsClientTest` نگاشت فیلدهای بالادستی، فهرست خالی و تبدیل خطا را بررسی می‌کند.
- **تست‌های مخزن** برای فهرست‌های پست (پست‌های کاربر، کامنت‌ها با مرتب‌سازی، پست‌های واکنش‌نشان‌داده‌شده با فیلتر نوع واکنش، جست‌وجوی محتوا)، افزایش شمارنده‌های بازدید/کامنت و صفحه‌بندی.
- H2 از وابستگی‌های تست حذف شده است. تست‌های JPA روی PostgreSQL واقعی با Testcontainers اجرا می‌شوند: کلاس پایه مشترک `PostgresContainerBase` (در `support/`، ایمیج `postgres:18-alpine`، اتصال با `@ServiceConnection`) برای هر کلاس تست یک کانتینر بالا می‌آورد، Flyway مهاجرت‌های واقعی `V1` تا `V10` را اجرا می‌کند و Hibernate با `ddl-auto=validate` کار می‌کند. اجرای تست‌های بک‌اند به Docker نیاز دارد. `recommendation.base-url=http://localhost:8000` در `src/test/resources/application.properties` شبیه‌سازی شده است.

اجرای تست‌ها از دایرکتوری `backend/`:

```
./mvnw test
```

---

## اجرای سرویس

سرویس کانتینری شده است. از ریشه مخزن:

```
docker compose up --build
```

این دستور PostgreSQL، بک‌اند اصلی (پورت `8080`)، سرویس پیشنهاددهی (پورت `8000`) و وب‌کلاینت فرانت‌اند (پورت `3000`؛ به [7-Frontend.md](./7-Frontend.md) مراجعه کنید) را به‌علاوه پشته مانیتورینگ راه‌اندازی می‌کند: Prometheus (پورت `9090`؛ اسکرپ `core-backend:8080/actuator/prometheus` و موارد دیگر مطابق `monitoring/prometheus.yml`)، Grafana (پورت `3001`؛ داشبوردهای آماده در `monitoring/grafana/`) و اکسپورترهای Postgres/Redis. یک volume نام‌گذاری‌شده (`uploads`) فایل‌های رسانه را در طول راه‌اندازی مجدد کانتینرها حفظ می‌کند. همچنین می‌توانید با `./mvnw spring-boot:run` پس از تنظیم متغیرهای محیطی بالا، به‌صورت محلی اجرا کنید.

---

## وضعیت پیاده‌سازی

وضعیت فعلی:

- **تولید فید:** ✅ پیاده‌سازی‌شده — فید زمانی عمومی، فید کاربران دنبال‌شده و فید پیشنهادی با صفحه‌بندی قطعی؛ فیدهای زمانی و دنبال‌شده‌ها زمان مشاهده نشست را نیز ثبت می‌کنند.
- **یکپارچه‌سازی با سرویس پیشنهاددهی:** ✅ پیاده‌سازی‌شده — به [سرویس توصیه‌گر](./6-Recommendation.md) مراجعه کنید.
- **یکپارچه‌سازی با Analytics:** ✅ پیاده‌سازی‌شده — مسیر احراز‌شده `GET /api/topics/hot` گزارش ثابت عمومی موضوعات داغ را با تایم‌اوت محدود و رفتار خطای مستقل پروکسی می‌کند.
- **مانیتورینگ:** ✅ پیاده‌سازی‌شده — Actuator نقاط `health,metrics,prometheus` را اکسپوز می‌کند؛ Prometheus بک‌اند، اکسپورترها، توصیه‌گر و تحلیل داده را اسکرپ می‌کند، Grafana داشبورد دارد و قواعد هشدار فعال‌اند.
- **یکپارچگی نوشتن:** ✅ پیاده‌سازی‌شده — حذف نرم نویسنده را حفظ می‌کند، پست پنهان قابل تغییر نیست، واکنش‌ها/شمارنده‌ها محدود شده‌اند، ثبت‌نام تراکنشی است و توکن حساب غیرفعال رد می‌شود.
- **Redis:** API تحلیل داده گزارش موضوعات را کش می‌کند، بک‌اند شناسه‌های صفحات فید زمانی/دنبال‌شده‌ها را برای ۱۵ ثانیه با نسخه‌بندی کش می‌کند و محدودسازی نرخ ورود/ثبت‌نام/آپلود بر پایه Redis است. خطای Redis باعث fail-open می‌شود.