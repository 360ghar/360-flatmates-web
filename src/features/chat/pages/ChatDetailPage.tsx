import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useStore } from "zustand";
import { useNavigate, useParams } from "react-router";
import { nextTempId, useConversation, useMessages, useSendMessage, useMarkConversationRead } from "@/features/chat/hooks/useConversations";
import { useMyProfile } from "@/hooks/queries/useProfiles";
import { useCreateVisit } from "@/features/visits/hooks/useVisits";
import { visitDateToUtcIso } from "@/features/visits/lib/schedule";
import { useReportUserMutation } from "@/hooks/queries/useReports";
import { peerName } from "@/lib/api/peer-fields";
import { userMessage } from "@/lib/api/errors";
import { useBlockUser } from "@/features/settings/hooks/useBlocks";
import { messageToChatBubbleProps, threadMessages } from "@/features/chat/lib/adapters";
import type { ChatMessageData } from "@/features/chat/components/ChatMessageBubble";
import { ChatThreadSkeleton } from "@/features/chat/components/ChatThreadSkeleton";
import { ErrorState } from "@/components/ui/StateViews";
import {
  ChatThread,
  type ChatThreadParticipant,
  type ChatReportReason
} from "@/features/chat/components/ChatThread";
import { uiStore } from "@/lib/stores/ui-store";
import { chatStore } from "@/features/chat/store";
import type { MessageOut } from "@/lib/api/types";

const NO_UNSENT: MessageOut[] = [];

export function ChatDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const conversationId = Number(id);

  const { data: conversation, isLoading: convLoading, error: convError, refetch: refetchConversation } = useConversation(conversationId);
  const {
    data: messagesData,
    isLoading: messagesLoading,
    error: messagesError,
    refetch: refetchMessages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage
  } = useMessages(conversationId);
  const { data: myProfile, error: profileError, refetch: refetchProfile } = useMyProfile();
  const sendMessage = useSendMessage();
  const createVisit = useCreateVisit();
  const reportUser = useReportUserMutation();
  const markRead = useMarkConversationRead();
  const realtimeConnected = useStore(uiStore, (s) => s.realtimeState === "connected");

  const blockUser = useBlockUser();

  const unsent = useStore(chatStore, (state) => state.unsent[conversationId] ?? NO_UNSENT);

  // Audit F6 #4: mark the conversation as read when it opens and whenever the
  // tab regains visibility. In the split view this page stays mounted between
  // chats, so opening one must not depend on an earlier chat's call.
  const markReadRef = useRef(markRead);
  useEffect(() => {
    markReadRef.current = markRead;
  });
  useEffect(() => {
    if (!Number.isFinite(conversationId) || conversationId <= 0) return;
    markReadRef.current.mutate(conversationId);

    function onVisibility() {
      if (document.visibilityState === "visible" && !markReadRef.current.isPending) {
        markReadRef.current.mutate(conversationId);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [conversationId]);

  const myUserId = myProfile?.id ?? 0;
  const peer = conversation?.peer;
  const messages = useMemo<ChatMessageData[]>(
    () =>
      threadMessages(messagesData?.pages ?? [], unsent).map((msg) => {
        const base = messageToChatBubbleProps(msg, myUserId, peer && { name: peerName(peer), avatarUrl: peer.profile_image_url });
        // A negative id is a message the server has not given an id yet.
        return msg.id < 0 ? { ...base, status: msg.metadata?.__failed ? "failed" : "sending" } : base;
      }),
    [messagesData, myUserId, unsent, peer]
  );

  const sendBody = useCallback(
    (body: string, tempId = nextTempId()) => {
      if (!myUserId) return; // Send stays disabled until the profile loads.
      sendMessage.mutate({
        conversationId,
        payload: { body },
        senderId: myUserId,
        tempId
      });
    },
    [conversationId, myUserId, sendMessage]
  );

  const handleSend = useCallback((message: string) => sendBody(message), [sendBody]);

  const handleRetryMessage = useCallback(
    (messageId: string) => {
      const tempId = Number(messageId);
      const failed = unsent.find((m) => m.id === tempId);
      if (failed?.body) sendBody(failed.body, tempId);
    },
    [unsent, sendBody]
  );

  if (Number.isNaN(conversationId) || conversationId <= 0) {
    return (
      <ThreadMessage>
        <ErrorState title="Conversation not found" description="This link does not point to a chat." />
      </ThreadMessage>
    );
  }

  if (convLoading || messagesLoading) {
    return <ChatThreadSkeleton className="h-full" />;
  }

  if (convError || messagesError) {
    return (
      <ThreadMessage>
        <ErrorState
          title="Could not load the chat"
          description="Check your connection and try again."
          onRetry={() => { refetchConversation(); refetchMessages(); }}
        />
      </ThreadMessage>
    );
  }

  if (!conversation) {
    return (
      <ThreadMessage>
        <ErrorState title="Conversation not found" />
      </ThreadMessage>
    );
  }

  // conversation is narrowed to non-null by the guard above
  const conv = conversation;
  // After an unmatch or a block the backend refuses every message and visit.
  const closed = conv.status !== "active";

  const participant: ChatThreadParticipant = {
    name: peerName(conv.peer),
    avatarUrl: conv.peer.profile_image_url,
    mode: conv.peer.mode ?? undefined,
    compatibilityScore: conv.peer.match_percentage ?? undefined
  };

  function handleScheduleVisit(data: { scheduledDate: string; specialRequirements: string }) {
    const propertyId = conv.context_property?.id;
    if (!propertyId) {
      uiStore.getState().pushToast({
        type: "info",
        title: "Cannot schedule",
        description: "No property is linked to this conversation."
      });
      return;
    }

    const scheduledDate = visitDateToUtcIso(data.scheduledDate);
    if (!scheduledDate) {
      uiStore.getState().pushToast({
        type: "error",
        title: "Pick a later date",
        description: "That day has no time left for a visit."
      });
      return;
    }

    createVisit.mutate({
      property_id: propertyId,
      scheduled_date: scheduledDate,
      conversation_id: conversationId,
      counterparty_user_id: conv.peer.id,
      special_requirements: data.specialRequirements || undefined,
      visit_context: "flatmate_meet"
    }, {
      onSuccess: () => {
        uiStore.getState().pushToast({
          type: "success",
          title: "Visit scheduled",
          description: `Visit scheduled for ${data.scheduledDate}`
        });
      },
      onError: (error) => {
        uiStore.getState().pushToast({
          type: "error",
          title: "Could not schedule the visit",
          description: userMessage(error, "Please try again.")
        });
      }
    });
  }

  function handleBlock() {
    blockUser.mutate(conv.peer.id, {
      onSuccess: () => {
        uiStore.getState().pushToast({ type: "success", title: "User blocked" });
        navigate("/chats");
      },
      onError: () => {
        uiStore.getState().pushToast({ type: "error", title: "Could not block user" });
      }
    });
  }

  function handleReport(reason: ChatReportReason, notes: string): Promise<boolean> {
    return reportUser.mutateAsync({ reported_user_id: conv.peer.id, reason, notes }).then(
      () => {
        uiStore.getState().pushToast({ type: "success", title: "Report submitted" });
        return true;
      },
      () => {
        uiStore.getState().pushToast({ type: "error", title: "Could not submit report" });
        return false;
      }
    );
  }

  return (
    <ChatThread
      onBack={() => navigate("/chats")}
      participant={participant}
      messages={messages}
      onSend={handleSend}
      onRetryMessage={handleRetryMessage}
      onBlock={handleBlock}
      onReport={handleReport}
      reporting={reportUser.isPending}
      onScheduleVisit={handleScheduleVisit}
      onLoadMore={hasNextPage ? () => fetchNextPage() : undefined}
      loadingMore={isFetchingNextPage}
      sending={sendMessage.isPending || !myUserId}
      disconnected={!realtimeConnected}
      closed={closed}
      notice={
        closed ? (
          <p role="status" className="bg-surface-soft px-4 py-2 text-body-sm text-ink-2">
            This chat is closed. You can read it, but you cannot send messages or schedule a visit.
          </p>
        ) : profileError && !myUserId ? (
          <div role="alert" className="flex items-center justify-between gap-3 bg-danger-soft px-4 py-2 text-body-sm text-ink">
            <span>Could not load your profile, so you cannot send messages yet.</span>
            <button type="button" onClick={() => void refetchProfile()} className="min-h-11 shrink-0 px-2 font-semibold text-danger">
              Retry
            </button>
          </div>
        ) : null
      }
    />
  );
}

/** A state message where the thread would be, filling the same space. */
function ThreadMessage({ children }: { children: ReactNode }) {
  return <div className="paper-grain grid h-full place-items-center bg-surface p-6 md:rounded-hand md:shadow-sm">{children}</div>;
}
