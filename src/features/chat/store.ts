import { createStore } from "zustand/vanilla";
import type { MessageOut } from "@/lib/api/types";

/** Messages the server has not answered for yet, or refused (`metadata.__failed`),
 *  per conversation. Kept outside the query cache so a refetch or leaving the
 *  chat never drops the user's text. `threadMessages` joins them to the fetched pages. */
export interface ChatStoreState {
  unsent: Record<number, MessageOut[]>;
  /** Add the message at the end, or replace the one with the same temp id. */
  putUnsent: (message: MessageOut) => void;
  removeUnsent: (conversationId: number, tempId: number) => void;
  reset: () => void;
}

export const chatStore = createStore<ChatStoreState>()((set) => ({
  unsent: {},
  putUnsent: (message) =>
    set((state) => {
      const list = (state.unsent[message.conversation_id] ?? []).filter((m) => m.id !== message.id);
      return { unsent: { ...state.unsent, [message.conversation_id]: [...list, message] } };
    }),
  removeUnsent: (conversationId, tempId) =>
    set((state) => {
      const list = state.unsent[conversationId];
      if (!list?.some((m) => m.id === tempId)) return state;
      return { unsent: { ...state.unsent, [conversationId]: list.filter((m) => m.id !== tempId) } };
    }),
  reset: () => set({ unsent: {} })
}));
