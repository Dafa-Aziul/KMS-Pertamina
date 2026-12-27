"""Shared configuration helpers for Google Gemini (google-genai 3.x) and Anthropic model defaults."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from pydantic import BaseModel

from app.core import config

if TYPE_CHECKING:
    from google.genai import types


def resolve_gemini_model() -> str:
    return config.LLM_MODEL if "gemini" in config.LLM_MODEL.lower() else config.DEFAULT_GEMINI_MODEL


def resolve_anthropic_model() -> str:
    return config.LLM_MODEL if "claude" in config.LLM_MODEL.lower() else config.DEFAULT_ANTHROPIC_MODEL


def build_gemini_thinking_config(
    model_name: str,
    budget_25: int = 2048,
) -> Optional[types.ThinkingConfig]:
    from google.genai import types

    lower = (model_name or "").strip().lower()
    if lower.startswith("gemini-3"):
        return types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW)
    if lower.startswith("gemini-2.5-"):
        return types.ThinkingConfig(thinking_budget=budget_25)
    return None


def build_gemini_json_config(
    *,
    model_name: str,
    system_instruction: str,
    schema_cls: type[BaseModel],
    max_output_tokens: int,
    temperature: float = 0.1,
    thinking_budget_25: int = 2048,
) -> types.GenerateContentConfig:
    from google.genai import types

    kwargs: dict = {
        "system_instruction": system_instruction,
        "response_mime_type": "application/json",
        "response_json_schema": schema_cls.model_json_schema(),
        "temperature": temperature,
        "max_output_tokens": max_output_tokens,
    }
    thinking_cfg = build_gemini_thinking_config(model_name, budget_25=thinking_budget_25)
    if thinking_cfg is not None:
        kwargs["thinking_config"] = thinking_cfg
    return types.GenerateContentConfig(**kwargs)
