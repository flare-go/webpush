# WebPush Server

Push-уведомления через Web Push API. Два сервера: API (порт 3000) и клиентский (порт 3001). Все данные хранятся в JSON-файлах.

## Запуск

```bash
npm install
```

```bash
# Оба сервера
test.bat

# Или по отдельности
npm run panel
npm run client
```

При первом запуске генерируются:
- `vapid.json` — VAPID ключи
- `token.json` — API токен

Токен отображается в консоли при старте API сервера.

## Структура

```
WebPush/
├── panel.js              API сервер (порт 3000)
├── client.js             Клиентский сервер (порт 3001)
├── public/
│   ├── client.html       Страница подписки (чёрный фон + спиннер)
│   └── sw.js             Service Worker
├── vapid.json            VAPID ключи (auto-gen)
├── token.json            API токен (auto-gen)
├── links.json            Реегистрационные ссылки
└── subscriptions.json    Подписки устройств
```

## Как это работает

```
1. Твой бэкенд создаёт ссылку:
   POST /api/link { "device_id": "user_123_phone" }
   → { "code": "x7k2", "url": "http://domain:3001/x7k2" }

2. Ссылка отправляется клиенту (в приложение, на почту и т.д.)

3. Клиент открывает ссылку:
   → чёрный экран, белый спиннер
   → браузер запрашивает разрешение на уведомления
   → автоматическая подписка с привязкой к device_id
   → "Ready"

4. Теперь можно слать push по device_id:
   POST /api/send { "title": "Привет", "body": "Уведомление", "deviceId": "user_123_phone" }
```

## API

Все запросы к `/api/*` требуют заголовок:

```
Authorization: Bearer <token>
```

Токен можно получить через `GET /api/token`.

---

### Ссылки

#### Создать ссылку

```
POST /api/link
```

Тело:
```json
{ "device_id": "user_123_phone" }
```

Ответ:
```json
{ "code": "x7k2", "url": "http://localhost:3001/x7k2", "device_id": "user_123_phone" }
```

Если ссылка на этот `device_id` уже существует — вернёт существующую.

#### Список ссылок

```
GET /api/links
```

Ответ:
```json
[
  { "code": "x7k2", "url": "http://localhost:3001/x7k2", "device_id": "user_123_phone", "created": "2026-06-28T..." }
]
```

#### Удалить ссылку

```
DELETE /api/link/:code
```

---

### Устройства

#### Список подписанных устройств

```
GET /api/subscriptions
```

Ответ:
```json
[
  { "id": "uuid", "device_id": "user_123_phone", "created": "2026-06-28T..." }
]
```

#### Удалить устройство

```
DELETE /api/subscribe/:id
```

---

### Отправка

#### Push-уведомление

```
POST /api/send
```

Тело:
```json
{
  "title": "Заголовок",
  "body": "Текст уведомления",
  "icon": "https://example.com/icon.png",
  "url": "https://example.com/page",
  "deviceId": "user_123_phone"
}
```

| Поле | Обязательно | Описание |
|------|-------------|----------|
| `title` | да | Заголовок уведомления |
| `body` | да | Текст уведомления |
| `icon` | нет | URL иконки |
| `url` | нет | Ссылка при клике на уведомление |
| `deviceId` | нет | ID устройства. Если не указан — broadcast на все |

Ответ:
```json
{
  "results": [
    { "id": "uuid", "device_id": "user_123_phone", "status": "sent" }
  ]
}
```

Статусы: `sent`, `not_found`, `removed_stale`, `error`.

#### Email push

```
POST /api/send-email
```

Тело:
```json
{
  "subject": "Тема письма",
  "from": "sender@example.com",
  "text": "Текст письма",
  "html": "<p>HTML версия</p>",
  "deviceId": "user_123_phone"
}
```

| Поле | Обязательно | Описание |
|------|-------------|----------|
| `subject` | да | Тема (отображается как title) |
| `text` | да | Текст письма |
| `from` | нет | Адрес отправителя |
| `html` | нет | HTML-версия |
| `deviceId` | нет | ID устройства. Если не указан — broadcast |

---

### Утилиты

#### Получить VAPID публичный ключ

```
GET /api/vapidPublicKey
```

Не требует токена.

#### Получить API токен

```
GET /api/token
```

Не требует токена.

## Примеры

```bash
TOKEN="your_token_here"

# Создать ссылку
curl -X POST http://localhost:3000/api/link \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"device_id":"user_123_phone"}'

# Список устройств
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/subscriptions

# Отправить push
curl -X POST http://localhost:3000/api/send \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Привет","body":"Hello!","deviceId":"user_123_phone"}'

# Broadcast всем
curl -X POST http://localhost:3000/api/send \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Важно","body":"Обновление"}'

# Удалить устройство
curl -X DELETE http://localhost:3000/api/subscribe/DEVICE_UUID \
  -H "Authorization: Bearer $TOKEN"
```

## Переменные окружения

| Переменная | По умолчанию | Описание |
|------------|-------------|----------|
| `PORT` | `3000` | Порт API сервера |
| `CLIENT_PORT` | `3001` | Порт клиентского сервера |
| `VAPID_EMAIL` | `admin@example.com` | Email для VAPID |
