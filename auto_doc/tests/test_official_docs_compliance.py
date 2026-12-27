import importlib

import pytest
from google.genai import types
from pydantic import BaseModel

from app.core import config
from app.services.gemini_config import (
    build_gemini_json_config,
    build_gemini_thinking_config,
    resolve_anthropic_model,
    resolve_gemini_model,
)


class SampleSchema(BaseModel):
    title: str
    count: int


def test_thinking_config_gemini_3_uses_thinking_level():
    cfg = build_gemini_thinking_config("gemini-3.8-flash")
    assert cfg is not None
    assert cfg.thinking_level == types.ThinkingLevel.LOW
    assert cfg.thinking_budget is None


def test_thinking_config_gemini_25_uses_thinking_budget():
    cfg = build_gemini_thinking_config("gemini-2.5-flash", budget_25=2048)
    assert cfg is not None
    assert cfg.thinking_budget == 2048
    assert cfg.thinking_level is None


def test_thinking_config_non_thinking_model_returns_none():
    assert build_gemini_thinking_config("gemini-2.0-flash") is None
    assert build_gemini_thinking_config("gemini-1.5-flash") is None


def test_build_gemini_json_config_uses_response_json_schema():
    cfg_g3 = build_gemini_json_config(
        model_name="gemini-3.8-flash",
        system_instruction="sys",
        schema_cls=SampleSchema,
        max_output_tokens=1024,
    )
    assert cfg_g3.response_mime_type == "application/json"
    assert cfg_g3.response_json_schema == SampleSchema.model_json_schema()
    assert cfg_g3.thinking_config is not None
    assert cfg_g3.thinking_config.thinking_level == types.ThinkingLevel.LOW

    cfg_g20 = build_gemini_json_config(
        model_name="gemini-2.0-flash",
        system_instruction="sys",
        schema_cls=SampleSchema,
        max_output_tokens=1024,
    )
    assert cfg_g20.thinking_config is None


def test_resolve_model_defaults_and_cors_config(monkeypatch):
    monkeypatch.setattr(config, "LLM_MODEL", "claude-sonnet-5")
    assert resolve_gemini_model() == config.DEFAULT_GEMINI_MODEL
    assert resolve_anthropic_model() == "claude-sonnet-5"

    monkeypatch.setattr(config, "LLM_MODEL", "gemini-3.8-flash")
    assert resolve_gemini_model() == "gemini-3.8-flash"
    assert resolve_anthropic_model() == config.DEFAULT_ANTHROPIC_MODEL

    monkeypatch.delenv("CORS_ALLOWED_ORIGINS", raising=False)
    importlib.reload(config)
    assert config.CORS_ALLOWED_ORIGINS == ["*"]

    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "http://localhost:3000, http://localhost:5000")
    importlib.reload(config)
    assert config.CORS_ALLOWED_ORIGINS == ["http://localhost:3000", "http://localhost:5000"]


def test_fastapi_lifespan_runs_startup_and_health(monkeypatch):
    try:
        from fastapi.testclient import TestClient
        from app import main as app_main
    except ModuleNotFoundError as exc:
        pytest.skip(f"Skipping full FastAPI app test (missing sidecar runtime dependency): {exc}")

    calls: list[str] = []
    monkeypatch.setattr(app_main.job_store, "init_db", lambda: calls.append("job_init"))
    monkeypatch.setattr(app_main.soldes_job_store, "init_db", lambda: calls.append("soldes_init"))
    monkeypatch.setattr(app_main.job_store, "reap_stale_jobs", lambda: calls.append("job_reap"))
    monkeypatch.setattr(app_main.soldes_job_store, "reap_stale_jobs", lambda: calls.append("soldes_reap"))
    monkeypatch.setattr(app_main.job_store, "purge_expired_documents", lambda: calls.append("job_purge"))
    monkeypatch.setattr(app_main.soldes_job_store, "purge_expired_jobs", lambda: calls.append("soldes_purge"))

    with TestClient(app_main.app) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}

    assert calls == [
        "job_init",
        "soldes_init",
        "job_reap",
        "soldes_reap",
        "job_purge",
        "soldes_purge",
    ]
