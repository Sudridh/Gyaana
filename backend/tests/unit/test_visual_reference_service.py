"""Unit tests for Wikipedia and Wikimedia Commons visual reference fetcher."""

from unittest.mock import AsyncMock, patch

import httpx
from app.services.visual_reference_service import (
    _clean_query,
    _is_title_relevant,
    _is_usable_image_url,
    fetch_visuals_and_web_sources,
)


def test_clean_query_skips_casual_greetings_and_uses_fallback() -> None:
    assert _clean_query(None, None) is None
    assert _clean_query("hello", None) is None
    assert _clean_query("wassup", ["Core Concept"]) is None
    assert _clean_query("", ["Newton's Laws of Motion"]) == "Newton's Laws of Motion"
    assert _clean_query("  First law   of thermodynamics ", None) == "First law of thermodynamics"


def test_is_usable_image_url_filters_icons_and_pdfs() -> None:
    assert _is_usable_image_url("https://upload.wikimedia.org/a/b/Carnot_heat_engine.svg.png", "First law")
    assert not _is_usable_image_url("http://insecure.example.com/img.png", "Test")
    assert not _is_usable_image_url("https://upload.wikimedia.org/a/Commons-logo.svg.png", "Logo")
    assert not _is_usable_image_url("https://upload.wikimedia.org/a/doc.pdf.jpg", "File:Book.pdf")
    assert not _is_usable_image_url("https://upload.wikimedia.org/a/GodfreyKneller-IsaacNewton.jpg", "Newton portrait")


def test_is_title_relevant_blocks_kepler_for_newton() -> None:
    assert not _is_title_relevant("Newton's third law of motion", "Kepler's laws of planetary motion")
    assert _is_title_relevant("Newton's third law of motion", "Newton's laws of motion")
    assert _is_title_relevant("First law of thermodynamics", "Thermodynamic cycle")
    assert not _is_title_relevant("First law of thermodynamics", "Conservation of momentum")
    assert _is_title_relevant("Wave motion", "Transverse wave motion")


async def test_fetch_rejects_irrelevant_kepler_thumbnail_and_falls_back() -> None:
    wiki_resp = httpx.Response(
        200,
        json={
            "query": {
                "pages": {
                    "1": {
                        "index": 1,
                        "title": "Newton's laws of motion",
                        "fullurl": "https://en.wikipedia.org/wiki/Newton%27s_laws_of_motion",
                        "extract": "Newton's laws describe the relationship between motion and forces.",
                    },
                    "2": {
                        "index": 2,
                        "title": "Kepler's laws of planetary motion",
                        "fullurl": "https://en.wikipedia.org/wiki/Kepler%27s_laws_of_planetary_motion",
                        "extract": "Kepler's laws describe planetary orbits.",
                        "thumbnail": {
                            "source": "https://upload.wikimedia.org/commons/thumb/kepler.svg/720px-kepler.svg.png"
                        },
                    },
                }
            }
        },
        request=httpx.Request("GET", "https://en.wikipedia.org/w/api.php"),
    )
    commons_resp = httpx.Response(
        200,
        json={
            "query": {
                "pages": {
                    "10": {
                        "index": 1,
                        "title": "File:Newtons_third_law_reaction.svg",
                        "imageinfo": [
                            {
                                "mime": "image/svg+xml",
                                "thumburl": "https://upload.wikimedia.org/Newtons_third_law_reaction.svg.png",
                                "descriptionurl": "https://commons.wikimedia.org/wiki/File:Newtons_third_law_reaction.svg",
                            }
                        ],
                    }
                }
            }
        },
        request=httpx.Request("GET", "https://commons.wikimedia.org/w/api.php"),
    )

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=[wiki_resp, commons_resp])
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.visual_reference_service.httpx.AsyncClient", return_value=mock_client):
        visuals, sources = await fetch_visuals_and_web_sources("Newton's third law of motion")

    assert all("Kepler" not in s["title"] for s in sources)
    assert len(sources) == 1
    assert sources[0]["title"] == "Newton's laws of motion"
    assert len(visuals) == 1
    assert "Newton" in visuals[0]["title"]
    assert "kepler" not in visuals[0]["image_url"].lower()


async def test_fetch_wikipedia_returns_visuals_and_web_sources() -> None:
    mock_resp = httpx.Response(
        200,
        json={
            "query": {
                "pages": {
                    "1": {
                        "index": 1,
                        "title": "First law of thermodynamics",
                        "fullurl": "https://en.wikipedia.org/wiki/First_law_of_thermodynamics",
                        "extract": "The first law of thermodynamics is a formulation of conservation of energy.",
                        "thumbnail": {
                            "source": "https://thumb.wikimedia.org/commons/thumb/2/22/Carnot_heat_engine_2.svg/720px-Carnot_heat_engine_2.svg.png"
                        },
                    },
                    "2": {
                        "index": 2,
                        "title": "Thermodynamics",
                        "fullurl": "https://en.wikipedia.org/wiki/Thermodynamics",
                        "extract": "Branch of physics dealing with heat and work.",
                    },
                }
            }
        },
        request=httpx.Request("GET", "https://en.wikipedia.org/w/api.php"),
    )

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(return_value=mock_resp)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.visual_reference_service.httpx.AsyncClient", return_value=mock_client):
        visuals, sources = await fetch_visuals_and_web_sources("First law of thermodynamics")

    assert len(visuals) == 1
    assert visuals[0]["title"] == "First law of thermodynamics"
    assert visuals[0]["image_url"].startswith("https://")
    assert len(sources) == 2
    assert sources[0]["domain"] == "en.wikipedia.org"


async def test_fetch_falls_back_to_commons_and_filters_pdfs() -> None:
    wiki_no_img = httpx.Response(
        200,
        json={
            "query": {
                "pages": {
                    "1": {
                        "index": 1,
                        "title": "Projectile motion",
                        "fullurl": "https://en.wikipedia.org/wiki/Projectile_motion",
                        "extract": "Motion of an object thrown into the air.",
                    }
                }
            }
        },
        request=httpx.Request("GET", "https://en.wikipedia.org/w/api.php"),
    )
    commons_resp = httpx.Response(
        200,
        json={
            "query": {
                "pages": {
                    "10": {
                        "index": 1,
                        "title": "File:Textbook.pdf",
                        "imageinfo": [
                            {
                                "mime": "application/pdf",
                                "thumburl": "https://upload.wikimedia.org/textbook.pdf.jpg",
                            }
                        ],
                    },
                    "11": {
                        "index": 2,
                        "title": "File:Projectile_motion_diagram.svg",
                        "imageinfo": [
                            {
                                "mime": "image/svg+xml",
                                "thumburl": "https://thumb.wikimedia.org/Projectile_motion_diagram.svg.png",
                                "descriptionurl": "https://commons.wikimedia.org/wiki/File:Projectile_motion_diagram.svg",
                            }
                        ],
                    },
                }
            }
        },
        request=httpx.Request("GET", "https://commons.wikimedia.org/w/api.php"),
    )

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=[wiki_no_img, commons_resp])
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.visual_reference_service.httpx.AsyncClient", return_value=mock_client):
        visuals, sources = await fetch_visuals_and_web_sources("Projectile motion")

    assert len(sources) == 1
    assert len(visuals) == 1
    assert visuals[0]["title"] == "Projectile motion diagram"
    assert visuals[0]["source_name"] == "Wikimedia Commons"


async def test_fetch_returns_empty_on_timeout_without_raising() -> None:
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=httpx.ReadTimeout("timeout"))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.visual_reference_service.httpx.AsyncClient", return_value=mock_client):
        visuals, sources = await fetch_visuals_and_web_sources("First law of thermodynamics")

    assert visuals == []
    assert sources == []
