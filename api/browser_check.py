"""Run against the local demo with Chrome installed."""

from playwright.sync_api import sync_playwright
from uuid import uuid4
from pathlib import Path
from PIL import Image
import tempfile

errors = []
out = Path("docs/lean-mvp/screens")
out.mkdir(exist_ok=True)


def click(p, label):
    p.get_by_text(label, exact=True).first.click()


def shot(p, name):
    p.wait_for_timeout(350)
    p.screenshot(path=str(out / (name + ".png")), full_page=True)


def register(browser, name):
    p = browser.new_page(
        viewport=dict(width=390, height=844), is_mobile=True, has_touch=True
    )
    p.set_default_timeout(6000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:8000")
    if name == "Анна":
        shot(p, "login")
    email = str(uuid4()) + "@example.org"
    p.get_by_placeholder("Email").fill(email)
    p.get_by_placeholder("Пароль").fill("example-123")
    click(p, "Создать аккаунт")
    p.get_by_text("Машина времени").wait_for()
    if name == "Анна":
        shot(p, "time")
    click(p, "Профиль")
    p.wait_for_function("document.querySelector('input')?.value==='Участник'")
    p.get_by_placeholder("Имя").fill(name)
    click(p, "Сохранить")
    p.get_by_text("Сохранено").wait_for()
    return p, email


with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(channel="chrome")
    a, email = register(browser, "Анна")
    click(a, "Карточка")
    shot(a, "card")
    with a.expect_download() as download:
        click(a, "Скачать PNG")
    path = Path(tmp) / "photo.png"
    download.value.save_as(path)
    Image.open(path).verify()
    click(a, "Лента")
    a.get_by_placeholder("Что нового?").fill("Сегодня гуляли у моря")
    with a.expect_file_chooser() as picker:
        click(a, "+ Фото")
    picker.value.set_files(path)
    a.get_by_text("Убрать").wait_for()
    click(a, "Опубликовать")
    a.get_by_text("Сегодня гуляли у моря").wait_for()
    b, _ = register(browser, "Илья")
    click(b, "Друзья")
    b.get_by_placeholder("Email друга").fill(email)
    click(b, "Отправить заявку")
    b.get_by_text("Заявка отправлена").wait_for()
    click(a, "Друзья")
    click(a, "Принять")
    a.get_by_text("Вы друзья").wait_for()
    click(b, "Лента")
    b.get_by_text("♡", exact=False).click()
    b.get_by_text("♥", exact=False).wait_for()
    b.get_by_placeholder("Комментарий").fill("В следующий раз я с вами!")
    click(b, "Отправить")
    b.get_by_text("В следующий раз я с вами!").wait_for()
    click(a, "Лента")
    a.get_by_text("В следующий раз я с вами!").wait_for()
    shot(a, "feed")
    browser.close()
    assert not errors, errors
