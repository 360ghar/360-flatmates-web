import { useState } from "react";
import { useIsMounted } from "@/hooks/useIsMounted";
import { useNavigate } from "react-router";
import { useIncomingLikesInfinite } from "@/features/matches/hooks/useMatches";
import { useSwipeAction } from "@/features/swipe/hooks/useSwipes";
import { profileToProfileGridCardProps } from "@/features/matches/lib/adapters";
import { MatchesGrid } from "@/features/matches/components/MatchesGrid";
import { PeopleGrid } from "@/features/matches/components/PeopleGrid";
import { Page, PageHeader } from "@/components/ui/Layout";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { uiStore } from "@/lib/stores/ui-store";
import { userMessage } from "@/lib/api/errors";

type Tab = "likes" | "matches";

export function LikesPage() {
  const [tab, setTab] = useState<Tab>("likes");
  const likesQuery = useIncomingLikesInfinite();
  const navigate = useNavigate();
  const swipeAction = useSwipeAction();
  const mounted = useIsMounted();

  return (
    <Page width="wide">
      <PageHeader
        title="Likes"
        description={tab === "likes" ? "People who liked you. Like them back to match." : "People you matched with. Say hello."}
        actions={
          <SegmentedControl
            ariaLabel="Show"
            options={[
              { value: "likes", label: "Liked you" },
              { value: "matches", label: "Matches" }
            ]}
            value={tab}
            onValueChange={(value) => setTab(value as Tab)}
          />
        }
      />

      {tab === "likes" ? (
        <PeopleGrid
          query={likesQuery}
          emptyTitle="No likes yet"
          emptyDescription="Likes show up here as soon as someone likes your profile."
          ctaLabel="Match"
          getPeerId={(like) => String(like.peer.id)}
          getProfileProps={(like) => profileToProfileGridCardProps(like.peer)}
          onCta={(like) =>
            // mutateAsync: per-call mutate callbacks only run for the latest call,
            // so two quick like-backs would lose the first result.
            swipeAction
              .mutateAsync({ target_type: "user", target_user_id: like.peer.id, action: "like" })
              .then(
                (result) => {
                  uiStore.getState().pushToast({
                    type: "success",
                    title: result.did_match ? `You matched with ${like.peer.full_name}` : "Liked back"
                  });
                  if (mounted.current && result.did_match && result.conversation_id) navigate(`/chats/${result.conversation_id}`);
                },
                (err) => {
                  if (!mounted.current) return;
                  uiStore.getState().pushToast({ type: "error", title: "Could not match", description: userMessage(err) });
                }
              )
          }
        />
      ) : (
        <MatchesGrid />
      )}
    </Page>
  );
}
