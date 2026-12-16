import base64
from fastapi import HTTPException
from io import BytesIO
from PIL import Image, ImageOps


def normalize(photo, size=1280):
    try:
        with Image.open(
            BytesIO(base64.b64decode(photo, validate=True)), formats=["JPEG", "PNG"]
        ) as img:
            if img.width * img.height > 20000000:
                raise ValueError()
            img.thumbnail((size, size))
            out = BytesIO()
            ImageOps.exif_transpose(img).convert("RGB").save(out, "JPEG", quality=82)
            return out.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Не удалось открыть фото")


def profile_image(photo, size):
    if photo is None:
        return None
    return base64.b64encode(normalize(photo, size)).decode()
