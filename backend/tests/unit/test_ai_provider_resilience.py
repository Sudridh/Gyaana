"""Unit tests for AI provider error handling, malformed JSON rejection, and missing API key."""

import pytest
from app.ai.providers.gemini_provider import (
    GeminiProvider,
    parse_json_payload,
    repair_latex_control_chars,
)
from app.core.config import Settings
from app.core.exceptions import AIProviderError, AIProviderUnavailableError


def test_parse_json_payload_handles_fences_and_rejects_malformed() -> None:
    valid = parse_json_payload('```json\n{"answer": "F = ma"}\n```')
    assert valid == {"answer": "F = ma"}

    with pytest.raises(AIProviderError):
        parse_json_payload("")

    with pytest.raises(AIProviderError):
        parse_json_payload("not json at all {broken")

    with pytest.raises(AIProviderError):
        parse_json_payload('["array", "not", "object"]')


def test_gemini_provider_fails_loudly_without_api_key() -> None:
    cfg = Settings(ai_provider="gemini", gemini_api_key="")
    with pytest.raises(AIProviderUnavailableError):
        GeminiProvider(cfg)


def test_parse_json_payload_recovers_unescaped_latex_backslashes() -> None:
    raw = r'{"answer": "Enthalpy is $\Delta H = \Delta U + P\Delta V$ and $dS = \frac{dQ}{T}$ in $\text{J/K}$."}'
    parsed = parse_json_payload(raw)
    assert r"\Delta H" in parsed["answer"]
    assert r"\frac{dQ}{T}" in parsed["answer"]
    assert r"\text{J/K}" in parsed["answer"]
    # Also ensure control-char repair works on already-decoded strings.
    assert repair_latex_control_chars("$\text{J/K}$ and $\frac{a}{b}$") == r"$\text{J/K}$ and $\frac{a}{b}$"


def test_repair_converts_literal_newlines_but_preserves_latex_n_commands() -> None:
    sample = r"### 1. Given\n- $a \neq 0$\n- $\nu = 5$\n- $\nabla \cdot E = 0$\n- $x \notin \mathbb{R}$\n$$x = 2$-"
    repaired = repair_latex_control_chars(sample)
    assert r"\n- $a" not in repaired
    assert repaired.count("\n") == 5
    assert r"\neq" in repaired
    assert r"\nu" in repaired
    assert r"\nabla" in repaired
    assert r"\notin" in repaired
    assert "$$x = 2$$" in repaired
