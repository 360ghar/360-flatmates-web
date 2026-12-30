import { screen } from "@testing-library/react";
import { render } from "@/test-utils";
import { PostReviewStep } from "@/features/hosting/components/post/PostReviewStep";

it("shows the picked features and amenities as words", () => {
  render(<PostReviewStep form={{ features: ["wifi", "washing_machine"], society_amenities: ["cctv", "power_backup"] }} />);
  expect(screen.getByText("WiFi, Washing machine")).toBeInTheDocument();
  expect(screen.getByText("CCTV, Power backup")).toBeInTheDocument();
});
