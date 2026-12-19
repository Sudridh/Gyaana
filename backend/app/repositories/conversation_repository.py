"""Conversation and message history repository."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.conversation import Conversation, Message


class ConversationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create_conversation(
        self,
        *,
        student_id: uuid.UUID,
        title: str,
        mode: str,
        language: str,
        subject_id: uuid.UUID | None = None,
        topic_id: uuid.UUID | None = None,
    ) -> Conversation:
        conversation = Conversation(
            student_id=student_id,
            subject_id=subject_id,
            topic_id=topic_id,
            title=title[:200],
            mode=mode,
            language=language,
        )
        self.session.add(conversation)
        await self.session.flush()
        return conversation

    async def get_conversation(
        self, conversation_id: uuid.UUID, *, include_messages: bool = True
    ) -> Conversation | None:
        stmt = (
            select(Conversation)
            .execution_options(populate_existing=True)
            .where(Conversation.id == conversation_id)
        )
        if include_messages:
            stmt = stmt.options(selectinload(Conversation.messages))
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_for_student(
        self, student_id: uuid.UUID, *, limit: int = 20, offset: int = 0
    ) -> list[Conversation]:
        stmt = (
            select(Conversation)
            .where(Conversation.student_id == student_id)
            .order_by(Conversation.updated_at.desc())
            .limit(limit)
            .offset(offset)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def list_recent_messages(
        self, conversation_id: uuid.UUID, *, limit: int = 10
    ) -> list[Message]:
        stmt = (
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.desc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        messages = list(result.scalars().all())
        messages.reverse()
        return messages

    async def add_message(
        self,
        *,
        conversation_id: uuid.UUID,
        role: str,
        content: str,
        mode: str,
        language: str,
        curriculum_grounded: bool = False,
        provider_mode: str | None = None,
        citations_json: list[dict] | None = None,
        visual_references_json: list[dict] | None = None,
        web_sources_json: list[dict] | None = None,
        has_image: bool = False,
        image_metadata: dict | None = None,
    ) -> Message:
        message = Message(
            conversation_id=conversation_id,
            role=role,
            content=content,
            mode=mode,
            language=language,
            curriculum_grounded=curriculum_grounded,
            provider_mode=provider_mode,
            citations_json=citations_json or [],
            visual_references_json=visual_references_json or [],
            web_sources_json=web_sources_json or [],
            has_image=has_image,
            image_metadata=image_metadata,
        )
        self.session.add(message)
        await self.session.flush()
        return message

    async def delete_conversation(self, conversation: Conversation) -> None:
        await self.session.delete(conversation)
        await self.session.commit()

    async def delete_all_for_student(self, student_id: uuid.UUID) -> int:
        stmt = (
            select(Conversation)
            .options(selectinload(Conversation.messages))
            .where(Conversation.student_id == student_id)
        )
        result = await self.session.execute(stmt)
        conversations = list(result.scalars().all())
        for conv in conversations:
            await self.session.delete(conv)
        await self.session.commit()
        return len(conversations)
