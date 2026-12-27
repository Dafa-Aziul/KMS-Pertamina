from contextlib import asynccontextmanager
import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

from app.api.routes_auth import router as auth_router
from app.api.routes_document import router as document_router
from app.api.routes_ingestion import router as ingestion_router
from app.api.routes_soldes import router as soldes_router
from app.api.routes_template import router as template_router
from app.core import config
from app.services import job_store, soldes_job_store


@asynccontextmanager
async def lifespan(_app: FastAPI):
    job_store.init_db()
    soldes_job_store.init_db()
    job_store.reap_stale_jobs()
    soldes_job_store.reap_stale_jobs()
    job_store.purge_expired_documents()
    soldes_job_store.purge_expired_jobs()
    yield


app = FastAPI(title="Auto Document Generator", lifespan=lifespan)

# Konfigurasi CORS (default '*' untuk dev; batasi via CORS_ALLOWED_ORIGINS di produksi).
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(ingestion_router)
app.include_router(auth_router)
app.include_router(document_router)
app.include_router(soldes_router)
app.include_router(template_router)


@app.get("/health")
def health():
    return {"status": "ok"}


# Frontend hasil build (SPA) disajikan dari origin yang SAMA dengan API — satu
# `docker run` = aplikasi utuh, tanpa CORS. Di-mount PALING AKHIR supaya semua
# route API (/health, /documents, /templates, ...) menang lebih dulu; mount "/"
# cuma menangkap sisanya (index.html + /assets). `html=True` menyajikan
# index.html untuk "/". Hanya aktif kalau build ADA: dev (`npm run dev`) dan
# test tak punya dist, jadi baris ini no-op di sana.
_frontend_dist = Path(config.FRONTEND_DIST)
if _frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True),
              name="frontend")
