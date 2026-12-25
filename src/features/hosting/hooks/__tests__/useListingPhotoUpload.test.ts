import { act, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequest = vi.fn();

vi.mock("@/lib/api", () => ({ apiClient: { request: (...args: unknown[]) => mockRequest(...args) } }));
// Conversion fails in jsdom: the original file is uploaded.
vi.mock("@/lib/image-utils", () => ({
  convertUploadImageToDataUrl: () => Promise.reject(new Error("no canvas"))
}));

import { uploadListingPhoto, useListingPhotoUpload } from "@/features/hosting/hooks/useListingPhotoUpload";

const photo = (name: string) => new File(["x"], name, { type: "image/jpeg" });

describe("listing photo upload", () => {
  // In braces: vitest calls a returned function again as a cleanup.
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it("posts the file to /upload as a property image and returns its hosted URL", async () => {
    mockRequest.mockResolvedValue({ public_url: "https://cdn.test/a.webp" });
    await expect(uploadListingPhoto(photo("a.jpg"))).resolves.toBe("https://cdn.test/a.webp");
    const req = mockRequest.mock.calls[0][0] as { method: string; path: string; body: FormData };
    expect(req).toMatchObject({ method: "POST", path: "/upload" });
    expect(req.body.get("folder_type")).toBe("property_image");
    expect((req.body.get("file") as File).name).toBe("a.jpg");
  });

  it("keeps pick order, skips non-images and counts failures", async () => {
    mockRequest
      .mockResolvedValueOnce({ public_url: "https://cdn.test/1" })
      .mockRejectedValueOnce(new Error("503"))
      .mockResolvedValueOnce({ public_url: "https://cdn.test/3" });
    const { result } = renderHook(() => useListingPhotoUpload());
    let outcome: { urls: string[]; failed: number } | undefined;
    await act(async () => {
      outcome = await result.current.upload([
        photo("1.jpg"),
        photo("2.jpg"),
        new File(["x"], "notes.txt", { type: "text/plain" }),
        photo("3.jpg")
      ]);
    });
    expect(outcome).toEqual({ urls: ["https://cdn.test/1", "https://cdn.test/3"], failed: 1 });
    expect(mockRequest).toHaveBeenCalledTimes(3);
    expect(result.current.uploadingCount).toBe(0);
  });

  // 5c801ab: a big pick opened every conversion and request at once.
  it("runs three uploads at most and keeps the pick order, whatever finishes first", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler({ act }), fc.array(fc.boolean(), { minLength: 1, maxLength: 9 }), async (scheduler, works) => {
        let running = 0;
        let most = 0;
        mockRequest.mockImplementation(async ({ body }: { body: FormData }) => {
          most = Math.max(most, ++running);
          const { name } = body.get("file") as File;
          await scheduler.schedule(Promise.resolve(), name);
          running--;
          if (!works[Number(name)]) throw new Error("503");
          return { public_url: name };
        });
        const { result, unmount } = renderHook(() => useListingPhotoUpload());
        const upload = result.current.upload(works.map((_works, index) => photo(String(index))));
        await scheduler.waitFor(upload);

        const kept = works.flatMap((ok, index) => (ok ? [String(index)] : []));
        await expect(upload).resolves.toEqual({ urls: kept, failed: works.length - kept.length });
        expect(most).toBeLessThanOrEqual(3);
        expect(result.current.uploadingCount).toBe(0);
        unmount();
      }),
      { numRuns: 50 }
    );
  });
});
