"""
Public website-chat API (/api/public/chat/…). Anonymous; a visitor proves they
own a conversation with the X-Chat-Token header (see logistics/chat.py).
Unknown ids and wrong tokens get the same 404.
"""

import logging
import uuid

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import chat
from .models import ChatMessage, Conversation
from .notifications import notify_team
from .references import new_chat_reference
from .serializers import ChatMessageInputSerializer, ChatStartSerializer, PublicChatMessageSerializer

log = logging.getLogger("logistics")

NO_STORE = {"Cache-Control": "no-store"}
NOT_FOUND = {"detail": "Not found."}


def _thread(conversation: Conversation, after: int | None = None) -> dict:
    messages = conversation.messages.select_related("staff", "conversation")
    if after:
        messages = messages.filter(id__gt=after)
    return {
        "id": str(conversation.pk),
        "reference": conversation.reference,
        "name": conversation.name,
        "email": conversation.email,
        "status": conversation.status,
        "online": chat.staff_online(),
        "messages": PublicChatMessageSerializer(messages, many=True).data,
    }


class ChatStatusView(APIView):
    """GET chat/status/ → {"online": bool} — is someone on the team at a desk right now?"""

    throttle_scope = "chat_poll"

    def get(self, request):
        return Response({"online": chat.staff_online()}, headers=NO_STORE)


class ChatStartView(APIView):
    """POST chat/ → start a conversation. Returns the token once; the browser keeps it."""

    throttle_scope = "chat_start"

    def post(self, request):
        serializer = ChatStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.is_spam():
            # Look successful to bots, store nothing.
            log.info("Discarded chat (honeypot)")
            fake = {"id": str(uuid.uuid4()), "reference": new_chat_reference(), "status": "open", "messages": []}
            return Response({**fake, "token": chat.new_token()[0]}, status=status.HTTP_201_CREATED, headers=NO_STORE)
        data = serializer.validated_data
        token, token_hash = chat.new_token()
        with transaction.atomic():
            conversation = Conversation.objects.create(
                token_hash=token_hash,
                name=data["name"],
                email=data["email"],
                tracking_reference=data.get("tracking_reference", ""),
                page_url=data.get("page", ""),
                staff_unread=1,
                visitor_last_seen_at=timezone.now(),
            )
            ChatMessage.objects.create(conversation=conversation, author=ChatMessage.Author.VISITOR, body=data["message"])
        notify_team("chat", conversation)
        return Response({**_thread(conversation), "token": token}, status=status.HTTP_201_CREATED, headers=NO_STORE)


class _VisitorView(APIView):
    def conversation(self, request, pk) -> Conversation | None:
        conversation = Conversation.objects.filter(pk=pk).first()
        if conversation is None or not chat.token_matches(conversation, request.headers.get("X-Chat-Token")):
            return None
        return conversation


class ChatThreadView(_VisitorView):
    """GET chat/<id>/?after=<message id> — the widget polls this while open."""

    throttle_scope = "chat_poll"

    def get(self, request, pk):
        conversation = self.conversation(request, pk)
        if conversation is None:
            return Response(NOT_FOUND, status=status.HTTP_404_NOT_FOUND, headers=NO_STORE)
        try:
            after = int(request.query_params.get("after", 0))
        except ValueError:
            after = 0
        # ?peek=1 is the closed-bubble check for new replies: it doesn't mark them read.
        if request.query_params.get("peek") != "1":
            Conversation.objects.filter(pk=pk).update(visitor_last_seen_at=timezone.now(), visitor_unread=0)
            conversation.visitor_unread = 0
        return Response({**_thread(conversation, after), "unread": conversation.visitor_unread}, headers=NO_STORE)


class ChatVisitorMessageView(_VisitorView):
    """POST chat/<id>/messages/ {"body"} — a visitor's follow-up. Reopens a closed chat."""

    throttle_scope = "chat_message"

    def post(self, request, pk):
        conversation = self.conversation(request, pk)
        if conversation is None:
            return Response(NOT_FOUND, status=status.HTTP_404_NOT_FOUND, headers=NO_STORE)
        serializer = ChatMessageInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        now = timezone.now()
        with transaction.atomic():
            message = ChatMessage.objects.create(
                conversation=conversation, author=ChatMessage.Author.VISITOR, body=serializer.validated_data["body"]
            )
            Conversation.objects.filter(pk=pk).update(
                staff_unread=F("staff_unread") + 1,
                last_message_at=now,
                visitor_last_seen_at=now,
                status=Conversation.Status.OPEN,
            )
        return Response(PublicChatMessageSerializer(message).data, status=status.HTTP_201_CREATED, headers=NO_STORE)


class ChatResumeView(APIView):
    """
    POST chat/resume/ {"key"} — the "Continue the conversation" link in a reply
    email. Issues this browser a new token; older tokens stop working.
    """

    throttle_scope = "chat_start"

    def post(self, request):
        conversation = chat.conversation_for_resume_key(str(request.data.get("key", "")))
        if conversation is None:
            return Response(
                {"detail": "This link has expired. Start a new chat and we'll pick it up from there."},
                status=status.HTTP_404_NOT_FOUND,
                headers=NO_STORE,
            )
        token, token_hash = chat.new_token()
        conversation.token_hash = token_hash
        conversation.visitor_last_seen_at = timezone.now()
        conversation.visitor_unread = 0
        conversation.save(update_fields=["token_hash", "visitor_last_seen_at", "visitor_unread"])
        return Response({**_thread(conversation), "token": token}, headers=NO_STORE)
