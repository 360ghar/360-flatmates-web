import { expect, it } from "vitest";
import { formatFeature } from "../format";

it.each([
  ["power_backup", "Power backup"],
  ["wifi", "WiFi"],
  ["ac", "AC"],
  ["tv", "TV"],
  ["cctv", "CCTV"],
  ["WiFi", "WiFi"],
  ["Air Conditioning", "Air Conditioning"]
])("shows the stored feature %s as %s", (value, label) => {
  expect(formatFeature(value)).toBe(label);
});
