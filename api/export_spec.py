"""Regenerate the checked-in OpenAPI contract from the running app's route definitions."""

import json
from pathlib import Path
from main import app

destination = Path(__file__).resolve().parents[1] / "docs" / "openapi.json"

if __name__ == "__main__":
    destination.write_text(
        json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
