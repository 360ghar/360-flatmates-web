import { useNavigate } from "react-router";
import { useIsMounted } from "@/hooks/useIsMounted";
import { useMatches, useUnmatchMutation } from "@/features/matches/hooks/useMatches";
import { profileToProfileGridCardProps } from "@/features/matches/lib/adapters";
import { PeopleGrid } from "@/features/matches/components/PeopleGrid";
import { useCreateConversation } from "@/features/chat/hooks/useConversations";
import { userMessage } from "@/lib/api/errors";
import { uiStore } from "@/lib/stores/ui-store";

/** The user's matches, with chat and unmatch. Used by /matches and the Matches tab of /likes. */
export function MatchesGrid() {
  const matchesQuery = useMatches();
  const navigate = useNavigate();
  const unmatch = useUnmatchMutation();
  const createConversation = useCreateConversation();
  const mounted = useIsMounted();

  return (
    <PeopleGrid
      query={matchesQuery}
      emptyTitle="No matches yet"
      emptyDescription="Like someone who liked you, and you match."
      ctaLabel="Chat"
      getPeerId={(match) => String(match.peer.id)}
      getProfileProps={(match) => profileToProfileGridCardProps(match.peer)}
      onCta={(match) =>
        // mutateAsync: per-call callbacks only run for the latest call, so two quick clicks
        // would lose the first conversation's navigation.
        createConversation.mutateAsync({ match_id: match.id, peer_user_id: match.peer.id }).then(
          // Open the conversation with this match, not the inbox (W22).
          (conversation) => {
            if (mounted.current) navigate(`/chats/${conversation.id}`);
          },
          (err) => {
            // A late answer must not pull the user back after they left this page.
            if (!mounted.current) return;
            uiStore.getState().pushToast({
              type: "error",
              title: "Could not open the chat",
              description: userMessage(err)
            });
            navigate("/chats");
          }
        )
      }
      onUnmatch={(match) => unmatch.mutate(match.id)}
    />
  );
}
