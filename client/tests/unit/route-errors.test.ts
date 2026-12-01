import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { audioAccessErrorResponse, errorMessage } =
  await import("@/lib/server/route-errors");

describe("route error mapping", () => {
  it("reads messages from errors, PostgREST objects, and plain values", () => {
    expect(errorMessage(new Error("NOT_IN_ROOM"))).toBe("NOT_IN_ROOM");
    expect(errorMessage({ message: "ROOM_NOT_FOUND" })).toBe("ROOM_NOT_FOUND");
    expect(errorMessage("AUDIO_NOT_READY")).toBe("AUDIO_NOT_READY");
  });

  it.each([
    ["AUTH_REQUIRED", 401],
    ["NOT_IN_ROOM", 403],
    ["ROOM_NOT_FOUND", 404],
    ["AUDIO_NOT_READY", 409],
  ])("maps %s to %i", async (code, status) => {
    const response = audioAccessErrorResponse(new Error(`P0001: ${code}`));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error_code: code });
  });

  it("hides unexpected internal error text", async () => {
    const response = audioAccessErrorResponse({
      message: 'relation "private.tracks" does not exist',
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error_code: "AUDIO_ACCESS_FAILED",
    });
  });
});
