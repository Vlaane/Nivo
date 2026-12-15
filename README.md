# SocialApp · локальный прототип

[Открыть приложение](http://127.0.0.1:8000/) · [Swagger](http://127.0.0.1:8000/docs) · [Сценарии](docs/lean-mvp/spec.md)

<img src="docs/lean-mvp/screens/login.png" width="220"> <img src="docs/lean-mvp/screens/card.png" width="220"> <img src="docs/lean-mvp/screens/feed.png" width="220">

## Быстрый старт на Mac

Нужны Node.js с npm, Python 3.13 с uv и PostgreSQL с командами initdb,
pg_ctl, createdb и psql в PATH. Для первой установки нужны сетевые доступы.

```sh
uv venv .venv
uv pip install -r api/requirements.txt
(cd mobile && npm ci)
./preview.sh
```

Повторный запуск — `./preview.sh`. Данные остаются в .localpg.
Сервер слушает 127.0.0.1 на порту 8000. Остановить API можно через Ctrl+C,
базу — командой `pg_ctl -D .localpg/data stop`. После изменения клиента
обновить веб-версию через `(cd mobile && npx expo export --platform web)`.

Зарегистрируйте два тестовых адреса в разных вкладках, укажите имена в профиле.
Отправьте заявку по email, обновите «Друзья» у получателя и примите её.
Опубликуйте текст с картинкой, обновите ленту друга. Карточка меняется по мере
ввода. В браузере PNG скачивается, на телефоне открывается меню обмена.
При перезагрузке страницы нужен повторный вход. Используйте вымышленные данные.

Для проверки с телефона в доверенной локальной сети перезапустите сервер
через `SOCIAL_HOST=0.0.0.0 ./preview.sh`. В другом терминале из mobile запустите
`EXPO_PUBLIC_API_URL=http://192.168.1.10:8000 npx expo start`, заменив IP на
LAN-адрес Mac. Нужен совместимый с SDK 54 клиент Expo. HTTP без TLS предназначен
только для локальной разработки.

## Проверки

При работающем preview.sh из корня проекта выполните команды ниже.
Для браузерного теста нужен Google Chrome. Он создаёт две записи пользователей
в локальной базе прототипа и обновляет снимки в docs/lean-mvp/screens.

```sh
export PGHOST="/tmp/socialapp-$(id -u)" PGPORT=55363
createdb social_test # только в первый раз
export DATABASE_URL=postgresql:///social_test
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f api/schema.sql
.venv/bin/pytest -q api
(cd mobile && npm test && npx expo export --platform all)
uv pip install playwright
.venv/bin/python api/browser_check.py
```

16 декабря 2026 года, локальная версия 1.0.0, коммит с этим отчётом.
Прошли два теста FastAPI с PostgreSQL, TypeScript, экспорт Expo для iOS,
Android и web, проверка ответа /docs и сценарий двух участников в Chrome
при размере окна 390 × 844. Проверены [анимация](docs/lean-mvp/screens/time.png),
переход к профилю, скачивание PNG, отправка картинки, дружба, лайк и комментарий.
Обрыв загрузки смоделирован неполным изображением и повтором запроса на API.

Приёмка на iOS и Android и проверка нативного обмена PNG остаются открытыми.
VPS, подписание и тестовые треки отложены по согласованию. Перед пилотом
нужно разобрать предупреждения npm audit (при установке 19 moderate и 3 high),
обновить зависимости и повторить проверки. Для внешнего размещения также нужны
HTTPS, ограничение частоты запросов и размера тела загрузок.
