import { peerName } from "@/lib/api/peer-fields";
import type { ConversationSummary, MessageCursorPage, MessageOut } from "@/lib/api/types";
import type { ConversationRowData } from "@/features/chat/components/ConversationRow";
import type { ChatMessageData } from "@/features/chat/components/ChatMessageBubble";
import { formatMessageTime, formatRelativeTime } from "@/lib/utils";

/** Map API conversation to ConversationRowData for the ConversationRow component */
export function conversationToConversationRowProps(
  conversation: ConversationSummary
): ConversationRowData {
  return {
    id: String(conversation.id),
    name: peerName(conversation.peer),
    avatarUrl: conversation.peer.profile_image_url,
    mode: conversation.peer.mode ?? undefined,
    preview: conversation.last_message_preview ?? "",
    propertyPreview: conversation.context_property?.title,
    timestamp: formatRelativeTime(conversation.last_message_at ?? undefined),
    unreadCount: conversation.unread_count
  };
}

/** Map API message to ChatMessageData for the ChatMessageBubble component */
export function messageToChatBubbleProps(
  message: MessageOut,
  currentUserId: number,
  peer?: { name: string; avatarUrl?: string | null }
): ChatMessageData {
  const isOwn = message.sender_id === currentUserId;

  return {
    id: String(message.id),
    sender: isOwn ? "me" : "them",
    text: message.body ?? "",
    timestamp: formatMessageTime(message.created_at),
    status: isOwn ? (message.read_at ? "read" : "sent") : undefined,
    avatarUrl: isOwn ? undefined : peer?.avatarUrl,
    senderName: isOwn ? undefined : peer?.name
  };
}

/**
 * The messages of a thread, oldest first: the fetched pages, then the unsent ones.
 * Page 0 holds the newest messages and each next page is older. Inside a page the
 * messages run oldest to newest. An unsent message that a page already holds is
 * left out: the server stored it, but its answer is late or was lost.
 */
export function threadMessages(pages: MessageCursorPage[], unsent: MessageOut[]): MessageOut[] {
  const fetched = [...pages].reverse().flatMap((page) => page.items);
  const arrived = new Set(fetched.map((message) => message.metadata?.client_id));
  return [...fetched, ...unsent.filter((message) => !arrived.has(message.id))];
}
