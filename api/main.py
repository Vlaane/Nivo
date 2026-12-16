from groups import router as communities
from core import app
from social import router

app.include_router(router)

app.include_router(communities)
