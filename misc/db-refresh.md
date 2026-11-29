# Оновлення безкоштовної Postgres на Render

Безкоштовна база Render живе **30 днів**, після чого переходить у `suspended`
і API починає падати з помилкою `Free database expired`. Оплата не потрібна:
дані можна перенести у свіжу безкоштовну базу.

## 1. Зробити логічний бекап старої бази

```powershell
$h = @{ Authorization = 'Bearer <RENDER_API_TOKEN>' }
$id = '<OLD_POSTGRES_ID>'
$exports = Invoke-RestMethod -Uri "https://api.render.com/v1/postgres/$id/export" -Headers $h
Invoke-WebRequest -Uri $exports[0].url -OutFile db-export.tar.gz -UseBasicParsing
tar -xzf db-export.tar.gz -C db-export
```

`RENDER_API_TOKEN` беремо з Render Dashboard → Account Settings → API Keys.
Посилання на бекап коротко живе — якщо воно прострочилося, повторіть запит.

## 2. Створити нову безкоштовну базу

```powershell
$body = @{
  name = 'miston-db-next'
  plan = 'free'
  ownerId = '<OWNER_ID>'
  region = 'frankfurt'
  version = '18'
  databaseName = 'miston'
  databaseUser = 'miston_user'
  ipAllowList = @(@{ cidrBlock = '0.0.0.0/0'; description = 'everywhere' })
} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri 'https://api.render.com/v1/postgres' -Method Post -Headers $h -Body $body
```

Дочекайтеся `status = available` (зазвичай 2–5 хвилин).

## 3. Відновити дані

Потрібен `pg_restore` будь-якої сумісної версії PostgreSQL (18 підходить).
У Windows шлях розпакування може містити `_` замість `:` у назві папки.

```powershell
$restore = '<PATH_TO>\pg_restore.exe'
$dump = 'db-export\<TIMESTAMP>\miston'
$url = '<EXTERNAL_CONNECTION_STRING>'
& $restore --dbname=$url --no-owner --no-privileges --exit-on-error $dump
```

Перевірка кількості записів:

```powershell
& '<PATH_TO>\psql.exe' $url -Atc "select 'users='||count(*) from users; select 'messages='||count(*) from messages;"
```

## 4. Перемкнути сервіс на нову базу

Використовуйте **внутрішній** рядок підключення (без публічного хоста) — він
працює тільки всередині Render і швидший.

```powershell
$url = '<INTERNAL_CONNECTION_STRING>'
$body = @{ value = $url } | ConvertTo-Json
Invoke-RestMethod -Uri 'https://api.render.com/v1/services/<SERVICE_ID>/env-vars/DATABASE_URL' -Method Put -Headers $h -Body $body
Invoke-RestMethod -Uri 'https://api.render.com/v1/services/<SERVICE_ID>/deploys' -Method Post -Headers $h -Body '{"clearCache":"do_not_clear"}'
```

## 5. Перевірити

```powershell
Invoke-WebRequest -Uri 'https://miston-api.onrender.com/health' -UseBasicParsing
```

Далі перевірте вхід, стрічку й чати. Стару базу **не видаляйте**, поки все
не запрацює.

## Попередження

- `render.yaml` більше не містить `fromDatabase` — DATABASE_URL задається вручну.
- Після оновлення виставте нагадування за ~25 днів до нового терміну закінчення.
- GitHub Actions `.github/workflows/keep-alive.yml` пінгує `/health` кожні 9 хвилин,
  щоб free-сервіс не засинав і вхід не чекав на холодний старт.
