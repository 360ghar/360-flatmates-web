import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReportAdmin } from "@/lib/api/types";
import { ModerationReportActionModal } from "../ModerationReportActionModal";
import { ModerationReportRow } from "../ModerationReportRow";

const report: ReportAdmin = {
  id: 1,
  reporter_user_id: 2,
  reported_user_id: 3,
  conversation_id: null,
  property_id: null,
  reason: "abuse",
  status: "open",
  notes: "He asked for a deposit before the visit.",
  moderator_notes: null,
  moderated_by: null,
  moderated_at: null,
  created_at: "2026-07-01T10:00:00Z",
  updated_at: null,
  reporter: null,
  reported_user: null
};

const badges = { open: "pending", reviewed: "confirmed", dismissed: "rejected", actioned: "confirmed" } as const;

describe("a moderator reads what the reporter wrote", () => {
  it("in the list", () => {
    render(<ModerationReportRow report={report} statusBadgeMap={badges} onAction={vi.fn()} isActing={false} actionsDisabled={false} />);
    expect(screen.getByText(report.notes!)).toBeInTheDocument();
  });

  it("again while confirming an action", () => {
    render(
      <ModerationReportActionModal
        open
        action="suspend_user"
        report={report}
        notes=""
        suspendConfirmation=""
        isPending={false}
        canConfirm={false}
        isSuspend
        onClose={vi.fn()}
        onNotesChange={vi.fn()}
        onSuspendConfirmationChange={vi.fn()}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText(report.notes!)).toBeInTheDocument();
  });
});
