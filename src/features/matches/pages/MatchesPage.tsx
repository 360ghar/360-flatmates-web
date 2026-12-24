import { MatchesGrid } from "@/features/matches/components/MatchesGrid";
import { Page, PageHeader } from "@/components/ui/Layout";

export function MatchesPage() {
  return (
    <Page width="wide">
      <PageHeader title="Matches" description="People you matched with. Say hello." />
      <MatchesGrid />
    </Page>
  );
}
