import { memo, type HTMLAttributes } from "react";
import { AlertCircle, Check, CheckCheck } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { cn, focusRing } from "@/components/ui/component-utils";

export type ChatMessageSender = "me" | "them" | "system";
export type ChatMessageStatus = "sending" | "sent" | "read" | "failed";

export interface ChatMessageData {
  id: string;
  sender: ChatMessageSender;
  text: string;
  timestamp?: string;
  status?: ChatMessageStatus;
  avatarUrl?: string | null;
  senderName?: string;
}

export interface ChatMessageBubbleProps extends HTMLAttributes<HTMLDivElement> {
  message: ChatMessageData;
  showAvatar?: boolean;
  /** Without it a failed message only says "Not sent". */
  onRetry?: (messageId: string) => void;
}

/** memo: typing re-renders the thread on every key, and a thread can hold hundreds of bubbles. */
export const ChatMessageBubble = memo(function ChatMessageBubble({
  message,
  showAvatar = true,
  onRetry,
  className,
  ...props
}: ChatMessageBubbleProps) {
  if (message.sender === "system") {
    return (
      <div className={cn("text-center text-caption text-ink-3", className)} {...props}>
        {message.text}
      </div>
    );
  }

  const mine = message.sender === "me";

  return (
    <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start", className)} {...props}>
      {!mine && showAvatar ? (
        <Avatar name={message.senderName ?? "Flatmate"} size="compact" src={message.avatarUrl} />
      ) : null}
      <div className={cn("flex max-w-[290px] flex-col", mine ? "items-end" : "items-start")}>
        <div
          className={cn(
            // The tail corner points at the sender: bottom-right for me, bottom-left for them.
            "rounded-cut-lg px-3.5 py-2.5 text-body-md",
            mine ? "rounded-br-cut-sm bg-clay text-on-clay shadow-sm" : "rounded-bl-cut-sm bg-surface-soft text-ink shadow-xs"
          )}
        >
          {message.text}
        </div>
        <div className="mt-1 flex items-center gap-1 text-caption tabular-nums text-ink-3">
          {message.timestamp ? <span>{message.timestamp}</span> : null}
          {mine && message.status === "sent" ? (
            <Check aria-hidden="true" className="h-3.5 w-3.5" aria-label="Sent" />
          ) : null}
          {mine && message.status === "read" ? (
            <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" aria-label="Read" />
          ) : null}
          {mine && message.status === "failed" && !onRetry ? <span className="text-error">Not sent</span> : null}
          {mine && message.status === "failed" && onRetry ? (
            <button
              type="button"
              aria-label="Retry sending message"
              className={cn("inline-flex items-center gap-1 rounded text-error hover:underline", focusRing)}
              onClick={() => onRetry(message.id)}
            >
              <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />
              Retry
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
});

