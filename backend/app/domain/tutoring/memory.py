"""Bounded conversation memory selector preventing unbounded token usage."""

from app.ai.interfaces.llm_provider import ChatTurn
from app.db.models.conversation import Message


def select_conversation_window(
    messages: list[Message],
    *,
    max_messages: int,
    max_chars: int,
) -> list[ChatTurn]:
    """Keep the most recent messages within both message-count and character budgets."""
    if not messages or max_messages <= 0 or max_chars <= 0:
        return []

    selected: list[ChatTurn] = []
    used_chars = 0

    for msg in reversed(messages[-max_messages:]):
        role = "user" if msg.role == "user" else "assistant"
        content = msg.content.strip()
        if not content:
            continue
        cost = len(content)
        if selected and used_chars + cost > max_chars:
            break
        if not selected and cost > max_chars:
            content = content[:max_chars]
            cost = max_chars
        selected.append(ChatTurn(role=role, content=content))
        used_chars += cost

    selected.reverse()
    return selected
