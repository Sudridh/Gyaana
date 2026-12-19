"""Fetch real educational diagrams and verified web sources from Wikipedia & Wikimedia Commons."""

import re
from urllib.parse import quote

import httpx

from app.core.logging import get_logger

logger = get_logger(__name__)

_USER_AGENT = "GyaanaEduTutor/0.1 (NEB AI Learning Platform; educational demo)"
_WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
_COMMONS_API = "https://commons.wikimedia.org/w/api.php"

_CASUAL_QUERIES = {
    "hi",
    "hello",
    "hey",
    "wassup",
    "sup",
    "thanks",
    "thank you",
    "ok",
    "okay",
    "bye",
    "namaste",
    "good morning",
    "good evening",
    "good afternoon",
    "core concept",
}

_EXCLUDED_IMAGE_PATTERNS = (
    "commons-logo",
    "wiki_letter",
    "ambox",
    "question_book",
    "flag_of_",
    "disambig",
    "edit-clear",
    "symbol_",
    "text_document",
    "folder_hexagonal",
    "crystal_clear",
    ".ogg",
    ".ogv",
    ".webm",
    ".pdf",
    ".djvu",
    "portrait",
    "kneller",
    "statue",
    "bust_of",
    "signature",
    "gravestone",
    "medal",
    "coin_",
)

_ALLOWED_COMMONS_MIMES = {"image/svg+xml", "image/png", "image/jpeg", "image/webp"}

_STOP_AND_GENERIC = {
    "the",
    "and",
    "for",
    "with",
    "from",
    "that",
    "this",
    "law",
    "laws",
    "rule",
    "rules",
    "principle",
    "principles",
    "theory",
    "theories",
    "theorem",
    "equation",
    "equations",
    "formula",
    "formulas",
    "first",
    "second",
    "third",
    "1st",
    "2nd",
    "3rd",
    "diagram",
    "concept",
    "physics",
    "chemistry",
    "math",
    "mathematics",
    "biology",
    "science",
    "neb",
    "grade",
    "class",
    "introduction",
    "overview",
}

_BROAD_DOMAIN_TERMS = {
    "motion",
    "force",
    "forces",
    "energy",
    "power",
    "work",
    "wave",
    "waves",
    "field",
    "fields",
    "light",
    "heat",
    "reaction",
    "reactions",
    "system",
    "systems",
    "process",
    "model",
    "method",
    "function",
    "number",
    "effect",
}

_TOKEN_RE = re.compile(r"[a-z0-9]{3,}")


def _tokenize_title(text: str) -> list[str]:
    cleaned = re.sub(r"['’]s\b", "", text.lower())
    return _TOKEN_RE.findall(cleaned)


def _tokens_match(q_tok: str, t_tok: str) -> bool:
    if q_tok == t_tok:
        return True
    if len(q_tok) >= 5 and len(t_tok) >= 5 and (q_tok.startswith(t_tok[:5]) or t_tok.startswith(q_tok[:5])):
        return q_tok[:5] == t_tok[:5]
    return False


def _is_title_relevant(query: str, title: str) -> bool:
    """Reject off-topic Wikipedia/Commons hits (e.g. Kepler's laws for Newton's 3rd law)."""
    q_tokens = _tokenize_title(query)
    t_tokens = _tokenize_title(title)
    if not q_tokens or not t_tokens:
        return False

    meaningful = [tok for tok in q_tokens if tok not in _STOP_AND_GENERIC]
    if not meaningful:
        return False

    specific = [tok for tok in meaningful if tok not in _BROAD_DOMAIN_TERMS]
    if specific:
        return any(
            _tokens_match(s_tok, t_tok) for s_tok in specific for t_tok in t_tokens
        )

    matched = sum(
        1 for m_tok in meaningful if any(_tokens_match(m_tok, t_tok) for t_tok in t_tokens)
    )
    return (matched / len(meaningful)) >= 0.6


def _clean_query(visual_query: str | None, fallback_concepts: list[str] | None) -> str | None:
    candidate = (visual_query or "").strip()
    if not candidate and fallback_concepts:
        for concept in fallback_concepts:
            c = concept.strip()
            if c and c.lower() not in _CASUAL_QUERIES:
                candidate = c
                break
    if not candidate:
        return None
    normalized = re.sub(r"\s+", " ", candidate).strip()
    if len(normalized) < 3 or normalized.lower() in _CASUAL_QUERIES:
        return None
    return normalized[:100]


def _is_usable_image_url(url: str | None, title: str = "") -> bool:
    if not url or not url.startswith("https://"):
        return False
    haystack = f"{url} {title}".lower()
    return not any(pat in haystack for pat in _EXCLUDED_IMAGE_PATTERNS)


def _trim_snippet(text: str | None, max_len: int = 220) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 1].rsplit(" ", 1)[0] + "…"


def _clean_commons_title(raw_title: str) -> str:
    title = raw_title
    if title.lower().startswith("file:"):
        title = title[5:]
    title = re.sub(r"\.[a-zA-Z0-9]{2,5}$", "", title)
    return title.replace("_", " ").strip()


async def _fetch_wikipedia(
    client: httpx.AsyncClient, query: str
) -> tuple[list[dict], list[dict]]:
    resp = await client.get(
        _WIKIPEDIA_API,
        params={
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrsearch": query,
            "gsrlimit": 3,
            "prop": "pageimages|extracts|info",
            "piprop": "thumbnail",
            "pithumbsize": 720,
            "exintro": 1,
            "explaintext": 1,
            "exsentences": 2,
            "inprop": "url",
        },
    )
    resp.raise_for_status()
    raw_pages = list((resp.json().get("query", {}).get("pages") or {}).values())
    raw_pages.sort(key=lambda p: p.get("index", 99))

    visuals: list[dict] = []
    web_sources: list[dict] = []
    seen_imgs: set[str] = set()

    for page in raw_pages:
        title = str(page.get("title") or "").strip()
        if not title or not _is_title_relevant(query, title):
            continue
        full_url = str(page.get("fullurl") or "").strip()
        snippet = _trim_snippet(page.get("extract"))
        if full_url and len(web_sources) < 3:
            web_sources.append(
                {
                    "title": title,
                    "url": full_url,
                    "snippet": snippet,
                    "domain": "en.wikipedia.org",
                }
            )

        thumb = (page.get("thumbnail") or {}).get("source")
        if (
            thumb
            and len(visuals) < 2
            and thumb not in seen_imgs
            and _is_usable_image_url(thumb, title)
        ):
            seen_imgs.add(thumb)
            visuals.append(
                {
                    "title": title,
                    "image_url": thumb,
                    "page_url": full_url
                    or f"https://en.wikipedia.org/wiki/{quote(title.replace(' ', '_'))}",
                    "caption": snippet or f"Educational diagram related to {title}.",
                    "source_name": "Wikipedia / Wikimedia Commons",
                }
            )

    return visuals, web_sources


async def _fetch_commons_diagrams(client: httpx.AsyncClient, query: str) -> list[dict]:
    resp = await client.get(
        _COMMONS_API,
        params={
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrnamespace": 6,
            "gsrsearch": f"{query} diagram filetype:bitmap|drawing",
            "gsrlimit": 4,
            "prop": "imageinfo",
            "iiprop": "url|mime",
            "iiurlwidth": 720,
        },
    )
    resp.raise_for_status()
    raw_pages = list((resp.json().get("query", {}).get("pages") or {}).values())
    raw_pages.sort(key=lambda p: p.get("index", 99))

    visuals: list[dict] = []
    seen_imgs: set[str] = set()
    for page in raw_pages:
        info_list = page.get("imageinfo") or []
        if not info_list:
            continue
        info = info_list[0]
        mime = str(info.get("mime") or "").lower()
        if mime not in _ALLOWED_COMMONS_MIMES:
            continue
        thumb_url = str(info.get("thumburl") or info.get("url") or "").strip()
        raw_title = str(page.get("title") or "")
        clean_title = _clean_commons_title(raw_title)
        if not _is_title_relevant(query, clean_title):
            continue
        if not _is_usable_image_url(thumb_url, raw_title) or thumb_url in seen_imgs:
            continue
        seen_imgs.add(thumb_url)
        page_url = str(info.get("descriptionurl") or thumb_url)
        visuals.append(
            {
                "title": clean_title or query,
                "image_url": thumb_url,
                "page_url": page_url,
                "caption": f"Diagram from Wikimedia Commons for {query}.",
                "source_name": "Wikimedia Commons",
            }
        )
        if len(visuals) >= 2:
            break

    return visuals


async def fetch_visuals_and_web_sources(
    visual_query: str | None,
    *,
    fallback_concepts: list[str] | None = None,
    timeout_seconds: float = 4.0,
) -> tuple[list[dict], list[dict]]:
    """Fetch up to 2 diagrams and 3 verified Wikipedia web sources; never raises."""
    query = _clean_query(visual_query, fallback_concepts)
    if not query:
        return [], []

    headers = {"User-Agent": _USER_AGENT}
    try:
        async with httpx.AsyncClient(
            headers=headers, timeout=timeout_seconds, follow_redirects=True
        ) as client:
            visuals, web_sources = await _fetch_wikipedia(client, query)
            if not visuals:
                visuals = await _fetch_commons_diagrams(client, query)
            return visuals, web_sources
    except (httpx.HTTPError, ValueError, TimeoutError) as exc:
        logger.warning("Visual reference fetch skipped for query=%r (%s)", query, type(exc).__name__)
        return [], []
