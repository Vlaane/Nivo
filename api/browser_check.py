"""Run against the local demo with Chrome installed."""

from playwright.sync_api import sync_playwright
from uuid import uuid4
from pathlib import Path
from PIL import Image
import tempfile
import os
import re
import httpx

surname = "Соколова" + uuid4().hex[:5]
errors = []
scheme = os.getenv("NIVO_THEME", "light")
if scheme not in ("light", "dark"):
    raise ValueError("NIVO_THEME must be light or dark")
light = scheme == "light"
default_dir = Path("docs/lean-mvp/screens")
out = Path(os.getenv("NIVO_SCREENS", default_dir if light else default_dir / "dark"))
url = os.getenv("NIVO_URL", "http://127.0.0.1:8000")
out.mkdir(parents=True, exist_ok=True)


def click(p, label):
    if label in ("Лента", "Друзья", "Группы", "Профиль"):
        p.get_by_role("tab", name=label, exact=True).click()
    else:
        p.get_by_text(label, exact=True).first.click()


def pull_up(p):
    p.get_by_test_id("page-scroll").evaluate("el => el.scrollTop = el.scrollHeight")
    p.wait_for_timeout(250)
    session = p.context.new_cdp_session(p)
    try:
        for i in range(9):
            session.send("Input.dispatchTouchEvent", {
                "type": "touchMove" if i else "touchStart",
                "touchPoints": [{"x": 145, "y": 400 - i * 18}],
            })
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    finally:
        session.detach()


def shot(p, name):
    if name != "time":
        p.wait_for_timeout(500)
    print("Screenshot", name, flush=True)
    p.screenshot(path=str(out / (name + ".png")))


def check_theme(p, expected):
    p.wait_for_function(
        "scheme => document.documentElement.style.colorScheme === scheme",
        arg=expected,
    )


def register(browser, name):
    p = browser.new_page(
        viewport=dict(width=390, height=844), is_mobile=True, has_touch=True,
        color_scheme=scheme,
    )
    p.set_default_timeout(25000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(url)
    p.get_by_placeholder("Email").wait_for()
    # Check the app at this address before writing any test data.
    assert p.get_by_text("Nivo", exact=True).is_visible()
    assert p.get_by_role(
        "tab", name="Регистрация", exact=True, selected=True
    ).is_visible()
    if name == "Анна":
        check_theme(p, "light")
        shot(p, "login")
        opposite = "dark" if light else "light"
        p.emulate_media(color_scheme=opposite)
        check_theme(p, "light")
        p.emulate_media(color_scheme=scheme)
        check_theme(p, "light")
        assert p.get_by_text("Создать аккаунт").bounding_box()["y"] < 795
    email = str(uuid4()) + "@example.org"
    p.get_by_placeholder("Email").fill(email)
    p.get_by_placeholder("От 8 символов").fill("example-123")
    click(p, "Создать аккаунт")
    p.get_by_placeholder("6 цифр").wait_for()
    inbox = "http://127.0.0.1:8025/api/v1"
    messages = httpx.get(inbox + "/messages", trust_env=False).json()["messages"]
    message = next(m for m in messages if m["To"][0]["Address"] == email)
    body = httpx.get(inbox + "/message/" + message["ID"], trust_env=False).json()[
        "Text"
    ]
    code = re.search(r"\b[0-9]{6}\b", body).group()
    p.get_by_placeholder("6 цифр").fill(code)
    click(p, "Подтвердить")
    p.get_by_test_id("entry-rings").wait_for()
    assert not p.get_by_test_id("entry-rings").inner_text()
    p.get_by_test_id("entry-rings").wait_for(state="hidden")
    check_theme(p, "light")
    assert not p.get_by_role("button", name="Открыть профиль", exact=True).count()
    assert not p.get_by_role("button", name="Обновить", exact=True).count()
    click(p, "Профиль")
    click(p, "Редактировать профиль")
    p.wait_for_function("document.querySelector('input')?.value==='Участник'")
    p.get_by_placeholder("Имя", exact=True).fill(name)
    p.get_by_placeholder("Фамилия").fill(surname if name == "Анна" else "Лесной")
    p.get_by_placeholder("Город").fill("Калининград")
    p.get_by_placeholder("Профессия или занятие").fill("Дизайнер")
    p.get_by_placeholder("Музыка, книги, путешествия").fill("Кино")
    click(p, "Сохранить")
    p.get_by_text("Сохранено").wait_for()
    click(p, "Свернуть профиль")
    click(p, "Настройки")
    switch = p.get_by_label("Светлая тема", exact=True)
    for target in (not light, light):
        if switch.is_checked() != target:
            with p.expect_response(lambda r: r.url.endswith("/settings")):
                switch.click()
        check_theme(p, "light" if target else "dark")
        assert switch.is_checked() == target
        assert p.get_by_role("tab", name="Профиль", selected=True).is_visible()
    click(p, "Свернуть настройки")
    if name == "Анна":
        p.get_by_test_id("page-scroll").evaluate("el=>el.scrollTo(0,0)")
        shot(p, "profile")
    return p, email


with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(channel="chrome")
    a, email = register(browser, "Анна")
    click(a, "Лента")
    assert a.get_by_role("tab", name="Карточка").count() == 0
    assert not a.get_by_placeholder("Что нового?").count()
    assert a.get_by_text("Запись", exact=True).evaluate(
        "el => getComputedStyle(el).color === 'rgb(255, 255, 255)'"
    )
    click(a, "Запись")
    assert not a.get_by_text("Nivo", exact=True).count()
    click(a, "Конструктор постов")
    a.get_by_role("radio", name="Кипарисы").click()
    a.get_by_role("button", name="Вставить в запись").wait_for()
    with a.expect_file_chooser() as picker:
        click(a, "Выбрать фото")
    picker.value.set_files("mobile/assets/coast.png")
    a.get_by_text("Заменить фото").wait_for()
    click(a, "Текст")
    a.get_by_placeholder("Подпись к фото").fill("Моя первая прогулка")
    a.get_by_placeholder("Место").fill("Балтийск")
    click(a, "Эффект")
    click(a, "Закат")
    click(a, "Стикеры")
    a.get_by_role("button", name="Стикер ✨").click()
    target = a.get_by_label("Переместить стикер")
    target.evaluate("el=>el.scrollIntoView({block:'center'})")
    target.click(position={"x": 75, "y": 80})
    sticker = a.get_by_test_id("post-sticker-0").bounding_box()
    assert (
        abs(sticker["x"] + sticker["width"] / 2 - target.bounding_box()["x"] - 75) < 3
    ), sticker
    click(a, "Стиль")
    click(a, "Арка")
    a.get_by_role("radio", name="Кипарисы", checked=True).wait_for()
    a.get_by_test_id("postcard-editor").evaluate(
        "el=>el.scrollIntoView({block:'start'})"
    )
    shot(a, "cover")
    a.get_by_role("radio", name="Нет", exact=True).click()
    assert not a.get_by_text("Плёнка").count()
    assert a.get_by_role("radio", name="Кремовый", checked=True).is_visible()
    # Graphite is an explicit choice in this test, never a theme override.
    if not light:
        a.get_by_role("radio", name="Графит").click()
        assert a.get_by_role("radio", name="Графит", checked=True).is_visible()
    a.get_by_test_id("postcard-editor").evaluate("el=>el.scrollIntoView({block:'start'})")
    shot(a, "card")
    with a.expect_download() as download:
        click(a, "Скачать PNG")
    path = Path(tmp) / "photo.png"
    download.value.save_as(path)
    with Image.open(path) as card:
        assert card.width > 400 and card.height > 400 and card.format == "PNG"
        paper = (255, 248, 236) if light else (32, 29, 43)
        assert card.getpixel((1, 1))[:3] == paper

    click(a, "Вставить в запись")
    a.get_by_text("Убрать", exact=True).wait_for()
    assert a.get_by_placeholder("Что нового?").input_value() == "Моя первая прогулка"
    click(a, "Конструктор постов")
    assert a.get_by_role("radio", name="Арка", checked=True).is_visible()
    a.get_by_role("button",name="Закрыть конструктор").click()
    click(a, "Опубликовать")
    a.get_by_text("Моя первая прогулка", exact=True).wait_for()
    click(a, "Запись")
    a.get_by_placeholder("Что нового?").fill("Сегодня гуляли у моря")
    with a.expect_file_chooser() as picker:
        click(a, "Фото")
    picker.value.set_files(path)
    a.get_by_text("Убрать").wait_for()
    click(a, "Друзья")
    click(a, "Лента")
    click(a, "Черновик")
    assert a.get_by_placeholder("Что нового?").input_value() == "Сегодня гуляли у моря"
    a.get_by_text("Убрать", exact=True).wait_for()
    click(a, "Опубликовать")
    a.get_by_text("Сегодня гуляли у моря").wait_for()
    b, _ = register(browser, "Илья")
    click(b, "Лента")
    click(b, "Добавить друга")
    b.get_by_placeholder("Email друга").fill(email)
    click(b, "Отправить заявку")
    b.get_by_text("Заявка отправлена").wait_for()
    click(b, "Отменить")
    b.get_by_text("Заявка отправлена").wait_for(state="hidden")
    click(b, "Добавить друга")
    b.get_by_placeholder("Email друга").fill(email)
    click(b, "Отправить заявку")
    b.get_by_text("Заявка отправлена").wait_for()
    click(a, "Друзья")
    a.get_by_role("tab", name="Друзья").get_by_text("1", exact=True).wait_for()
    click(a, "Отклонить")
    a.get_by_text("Отклонить").wait_for(state="hidden")
    click(b, "Друзья")
    b.get_by_text("Заявка отправлена").wait_for(state="hidden")
    search = b.get_by_placeholder("Имя или фамилия")
    with b.expect_response(lambda r: "/people?q=" in r.url) as first:
        search.fill("А")
    assert first.value.status == 200
    search.fill(surname + " Анн")
    b.get_by_text("Анна " + surname, exact=True).wait_for()
    link = b.get_by_role("button", name="Профиль · Анна " + surname, exact=True).first
    link.click()
    b.get_by_text("Закрытый профиль.", exact=False).wait_for()
    assert not b.get_by_text("Сегодня гуляли у моря").count()
    click(b, "Назад")
    click(a, "Профиль")
    click(a, "Настройки")
    assert a.get_by_label("Светлая тема", exact=True).is_checked() == light
    with a.expect_response(lambda r: r.url.endswith("/settings")):
        a.get_by_label("Открытый профиль", exact=True).click()
    a.get_by_text("Профиль и стену видят", exact=False).wait_for()
    a.get_by_label("Светлая тема", exact=True).evaluate(
        "el=>el.scrollIntoView({block:'center'})"
    )
    shot(a, "settings")
    link.click()
    b.get_by_text("Сегодня гуляли у моря").wait_for()
    shot(b, "visitor")
    click(b, "Добавить в друзья")
    b.get_by_text("Отменить заявку").wait_for()
    click(b, "Назад")
    a.get_by_label("Открытый профиль", exact=True).click()
    a.get_by_text("Сведения и стену", exact=False).wait_for()
    click(a, "Друзья")
    search.fill("")
    b.get_by_text("Заявка отправлена").wait_for()
    click(a, "Друзья")
    a.get_by_text("Принять", exact=True).wait_for()
    shot(a, "friends")
    a.get_by_role("button", name="Профиль · Илья Лесной").click()
    a.get_by_role("dialog").get_by_role("button", name="Принять", exact=True).click()
    a.get_by_text("Стена", exact=True).wait_for()
    click(a, "Назад")
    a.get_by_role("dialog").wait_for(state="hidden")
    a.get_by_text("Вы друзья").wait_for()
    click(b, "Лента")
    b.get_by_text("Сегодня гуляли у моря").wait_for()
    link.click()
    b.get_by_text("Стена", exact=True).wait_for()
    b.get_by_text("Вы друзья", exact=True).wait_for()
    click(b, "Назад")
    b.get_by_role("dialog").wait_for(state="hidden")
    click(b, "Профиль")
    b.get_by_text("Здесь будут ваши публикации.").wait_for()
    assert not b.get_by_text("Сегодня гуляли у моря").count()
    click(b, "Лента")
    b.get_by_role("button", name="Поставить лайк").first.click()
    b.get_by_role("button", name="Убрать лайк").wait_for()
    assert b.get_by_role("button", name="Убрать лайк", pressed=True).is_visible()
    assert not b.get_by_role("button", name="Удалить запись").count()
    assert not b.get_by_text("Написать комментарий", exact=True).count()
    assert not b.get_by_placeholder("Написать комментарий").count()
    b.get_by_role("button", name="Комментарии", exact=True).first.click()
    b.wait_for_function("document.activeElement.placeholder==='Написать комментарий'")
    b.set_viewport_size(dict(width=390, height=451))
    b.wait_for_function(
        """() => document.activeElement.placeholder === "Написать комментарий" &&
        document.activeElement.getBoundingClientRect().bottom <
        document.querySelector('[aria-label="Лента"]').getBoundingClientRect().top"""
    )
    b.set_viewport_size(dict(width=390, height=844))
    b.get_by_placeholder("Написать комментарий").first.fill("В следующий раз я с вами!")
    b.get_by_role("button", name="Отправить", exact=True).click()
    b.get_by_text("Комментарии · 1").wait_for()
    b.get_by_placeholder("Написать комментарий").fill("И ещё одно сообщение")
    b.get_by_role("button", name="Отправить", exact=True).click()
    b.get_by_text("Комментарии · 2", exact=True).wait_for()
    b.get_by_role("button", name="Закрыть комментарии").click()
    click(a, "Лента")
    a.get_by_role("button", name="Комментарии", exact=True).first.click()
    a.get_by_text("Комментарии · 2", exact=True).wait_for()
    a.get_by_text("В следующий раз я с вами!").wait_for()
    shot(a, "comments")
    a.get_by_role("button", name="Закрыть комментарии").click()
    a.get_by_test_id("page-scroll").evaluate("el=>el.scrollTo(0,0)")
    shot(a, "feed")
    a.get_by_role("button", name="Удалить запись").last.click()
    a.get_by_text("Вы уверены, что хотите удалить запись?").wait_for()
    click(a, "Отмена")
    a.get_by_role("button", name="Удалить запись").last.click()
    click(a, "Удалить")
    a.get_by_text("Моя первая прогулка", exact=True).wait_for(state="hidden")
    a.get_by_role("button", name="Добавить историю").click()
    with a.expect_file_chooser() as picker:
        click(a, "Фото для истории")
    picker.value.set_files("mobile/assets/coast.png")
    click(a, "Опубликовать историю")
    a.get_by_role("button", name="История · Анна " + surname).wait_for()
    with b.expect_response(lambda r: "/feed?" in r.url):
        pull_up(b)
    b.get_by_role("button", name="История · Анна " + surname).click()
    b.get_by_label("Фото истории").wait_for()
    b.get_by_text("Анна " + surname, exact=True).first.wait_for()
    shot(b, "story")
    b.get_by_role("button", name="Закрыть историю").wait_for(
        state="hidden", timeout=10000
    )
    click(a, "Группы")
    click(a, "Создать сообщество")
    title = "Прогулки у моря " + uuid4().hex[:4]
    with a.expect_file_chooser() as picker:
        click(a, "Добавить фото")
    picker.value.set_files("mobile/assets/coast.png")
    a.get_by_text("Заменить", exact=True).wait_for()
    a.get_by_placeholder("Название сообщества").fill(title)
    a.get_by_placeholder("Описание").fill("Маршруты, фотографии и встречи на Балтике")
    click(a, "Команда")
    click(a, "Создать")
    a.get_by_text("Все сообщества").wait_for()
    click(a, "Запись")
    a.get_by_placeholder("Что нового?").fill("В субботу идём к маяку")
    click(a, "Опубликовать")
    a.get_by_text("В субботу идём к маяку").wait_for()
    click(b, "Группы")
    b.get_by_placeholder("Поиск сообществ").fill(title.upper())
    b.get_by_role("button", name=title, exact=True).click()
    click(b, "Вступить")
    b.get_by_text("В субботу идём к маяку").wait_for()
    b.get_by_text("Вы можете читать", exact=False).wait_for()
    assert not b.get_by_text("Запись", exact=True).count()
    shot(b, "community")
    click(a, "Группы")
    click(a, "Подписчики · 2")
    a.get_by_role("button", name="Права · Илья Лесной").click()
    click(a, "Назначить модератором")
    a.get_by_text("Модератор", exact=True).wait_for()
    a.get_by_role("button", name="Закрыть список").click()
    click(b, "Группы")
    b.get_by_text("Запись", exact=True).wait_for()
    click(b, "Подписчики · 2")
    b.get_by_text("Администратор", exact=True).wait_for()
    b.get_by_role("button", name="Закрыть список").click()
    b.get_by_placeholder("Поиск по записям").fill("осень")
    b.get_by_text("По вашему запросу записей нет.").wait_for()
    b.get_by_placeholder("Поиск по записям").fill("МАЯК")
    b.get_by_text("В субботу идём к маяку").wait_for()
    click(b, "Покинуть")
    b.get_by_text("Создать сообщество").wait_for()
    a.get_by_role("button", name="Удалить сообщество").click()
    click(a, "Удалить")
    a.get_by_text("Создать сообщество").wait_for()
    click(a, "Лента")
    a.get_by_text("Сегодня гуляли у моря").wait_for()
    assert not a.get_by_text("В субботу идём к маяку").count()
    click(a, "Запись")
    a.get_by_placeholder("Что нового?").fill("Личный черновик")
    click(a, "Профиль")
    a.get_by_text("Сегодня гуляли у моря").wait_for()
    click(a, "Редактировать профиль")
    a.wait_for_function(
        "document.querySelector('input[placeholder=Город]')?.value==='Калининград'"
    )
    click(a, "Свернуть профиль")
    click(a, "Выйти")
    a.emulate_media(color_scheme="dark" if light else "light")
    check_theme(a, "light")
    click(a, "Войти")
    a.get_by_placeholder("Email").fill(email)
    a.get_by_placeholder("Введите пароль").fill("example-123")
    a.get_by_role("button", name="Войти", exact=True).click()
    a.get_by_test_id("entry-rings").wait_for()
    check_theme(a, scheme)
    shot(a, "time")
    a.get_by_test_id("entry-rings").wait_for(state="hidden")
    a.get_by_text("Сегодня гуляли у моря").wait_for()
    click(a, "Запись")
    assert a.get_by_placeholder("Что нового?").input_value() == ""
    click(a, "Профиль")
    click(a, "Настройки")
    assert a.get_by_label("Светлая тема", exact=True).is_checked() == light
    assert not a.get_by_label("Открытый профиль", exact=True).is_checked()
    browser.close()
    assert not errors, errors
