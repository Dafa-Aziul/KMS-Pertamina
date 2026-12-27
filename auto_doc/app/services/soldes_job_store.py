"""Persistent SQLite Job Store untuk SolDes Parse Staging.

Pola identik dengan `app/services/job_store.py`:
- Satu koneksi sqlite3 per operasi (aman untuk threadpool FastAPI BackgroundTasks).
- `DB_PATH` di level modul agar unit test dapat mengarahkannya ke `tmp_path`.
- Mendukung `owner` isolation, `reap_stale_jobs` (503 bila proses mati tengah jalan),
  dan `purge_expired_jobs` (410 + pembersihan folder gambar staging di disk).
"""

from __future__ import annotations

import json
import logging
import shutil
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from app.core import config

logger = logging.getLogger(__name__)

DB_PATH = Path(config.DATABASE_PATH)

STATUS_QUEUED = "queued"
STATUS_RUNNING = "running"
STATUS_DONE = "done"
STATUS_FAILED = "failed"

STALE_JOB_SECONDS = 30 * 60
PARSE_JOB_TTL_SECONDS = 60 * 60  # 1 hour staging TTL

_STALE_ERROR = (
    "Job ekstraksi SolDes berhenti sebelum selesai — proses server kemungkinan "
    "di-restart saat job berjalan. Silakan unggah ulang berkas SolDes."
)
_STALE_STATUS = 503

_EXPIRED_ERROR = (
    "Hasil staging ekstraksi SolDes sudah kedaluwarsa (> 1 jam) dan dibersihkan. "
    "Silakan unggah ulang berkas SolDes."
)
_EXPIRED_STATUS = 410

_SCHEMA = """
CREATE TABLE IF NOT EXISTS soldes_parse_jobs (
    id                    TEXT PRIMARY KEY,
    status                TEXT NOT NULL,
    filename              TEXT NOT NULL,
    owner                 TEXT,
    progress              TEXT,
    is_scanned_pdf        INTEGER NOT NULL DEFAULT 0,
    parsed_json           TEXT,
    extracted_images_json TEXT,
    image_paths_json      TEXT,
    error                 TEXT,
    error_status          INTEGER,
    created_at            TEXT NOT NULL,
    updated_at            TEXT NOT NULL
);
"""


def staging_dir_for(job_id: str) -> Path:
    """Direktori staging gambar hasil ekstrak SolDes per job."""
    return DB_PATH.parent / "soldes_staging" / job_id


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Inisialisasi tabel `soldes_parse_jobs` (idempoten, aman dipanggil berulang)."""
    with _connect() as conn:
        conn.executescript(_SCHEMA)


def create_job(filename: str, owner: Optional[str] = None) -> str:
    job_id = uuid.uuid4().hex
    now = _now()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO soldes_parse_jobs "
            "(id, status, filename, owner, progress, is_scanned_pdf, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, 0, ?, ?)",
            (
                job_id,
                STATUS_QUEUED,
                filename,
                owner,
                "Menunggu antrean ekstraksi SolDes...",
                now,
                now,
            ),
        )
    return job_id


def _update(job_id: str, **fields: Any) -> None:
    fields["updated_at"] = _now()
    assignments = ", ".join(f"{col} = ?" for col in fields)
    values = [*fields.values(), job_id]
    with _connect() as conn:
        conn.execute(f"UPDATE soldes_parse_jobs SET {assignments} WHERE id = ?", values)


def mark_running(job_id: str) -> None:
    _update(job_id, status=STATUS_RUNNING)


def set_progress(job_id: str, progress: str) -> None:
    _update(job_id, progress=progress)


def mark_done(
    job_id: str,
    *,
    is_scanned_pdf: bool,
    parsed_data: dict[str, Any],
    extracted_images: list[dict[str, Any]],
    image_paths: dict[str, str],
) -> None:
    _update(
        job_id,
        status=STATUS_DONE,
        progress="Ekstraksi SolDes selesai dan siap ditinjau.",
        is_scanned_pdf=1 if is_scanned_pdf else 0,
        parsed_json=json.dumps(parsed_data, ensure_ascii=False),
        extracted_images_json=json.dumps(extracted_images, ensure_ascii=False),
        image_paths_json=json.dumps(image_paths, ensure_ascii=False),
    )


def mark_failed(job_id: str, error: str, error_status: int) -> None:
    _update(job_id, status=STATUS_FAILED, error=error, error_status=error_status)


def get_job(job_id: str) -> Optional[dict[str, Any]]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM soldes_parse_jobs WHERE id = ?",
            (job_id,),
        ).fetchone()
    if row is None:
        return None
    data = dict(row)
    data["is_scanned_pdf"] = bool(data.get("is_scanned_pdf"))
    data["parsed_data"] = json.loads(data["parsed_json"]) if data.get("parsed_json") else None
    data["extracted_images"] = (
        json.loads(data["extracted_images_json"]) if data.get("extracted_images_json") else []
    )
    data["image_paths"] = (
        json.loads(data["image_paths_json"]) if data.get("image_paths_json") else {}
    )
    return data


def reap_stale_jobs(max_age_seconds: float = STALE_JOB_SECONDS) -> int:
    """Tandai job queued/running yang macet melewati batas waktu sebagai failed (503)."""
    cutoff = (datetime.now(timezone.utc) - timedelta(seconds=max_age_seconds)).isoformat()
    now = _now()
    with _connect() as conn:
        cursor = conn.execute(
            "UPDATE soldes_parse_jobs "
            "SET status = ?, error = ?, error_status = ?, updated_at = ? "
            "WHERE status IN (?, ?) AND updated_at < ?",
            (
                STATUS_FAILED,
                _STALE_ERROR,
                _STALE_STATUS,
                now,
                STATUS_QUEUED,
                STATUS_RUNNING,
                cutoff,
            ),
        )
        return cursor.rowcount


def purge_expired_jobs(max_age_seconds: float = PARSE_JOB_TTL_SECONDS) -> int:
    """Hapus folder staging gambar berumur > TTL dan tandai job sebagai expired (410)."""
    cutoff = (datetime.now(timezone.utc) - timedelta(seconds=max_age_seconds)).isoformat()
    now = _now()
    with _connect() as conn:
        rows = conn.execute(
            "SELECT id FROM soldes_parse_jobs WHERE status = ? AND updated_at < ?",
            (STATUS_DONE, cutoff),
        ).fetchall()
        expired_ids = [r["id"] for r in rows]
        if not expired_ids:
            return 0
        placeholders = ",".join("?" for _ in expired_ids)
        conn.execute(
            f"UPDATE soldes_parse_jobs "
            f"SET status = ?, error = ?, error_status = ?, "
            f"parsed_json = NULL, extracted_images_json = NULL, image_paths_json = NULL, "
            f"updated_at = ? "
            f"WHERE id IN ({placeholders})",
            (STATUS_FAILED, _EXPIRED_ERROR, _EXPIRED_STATUS, now, *expired_ids),
        )

    for jid in expired_ids:
        stage_dir = staging_dir_for(jid)
        if stage_dir.exists():
            shutil.rmtree(stage_dir, ignore_errors=True)
    return len(expired_ids)
