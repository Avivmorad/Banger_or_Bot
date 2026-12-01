import "server-only";

/** Extracts a message from thrown Errors, Supabase/PostgREST errors, or values. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return String(error);
}

const AUDIO_ACCESS_ERRORS = [
  ["AUTH_REQUIRED", 401],
  ["NOT_IN_ROOM", 403],
  ["ROOM_NOT_FOUND", 404],
  ["AUDIO_NOT_READY", 409],
] as const;

/**
 * Maps an audio-access failure to a public status and error code without
 * leaking internal database or Storage error text to the browser.
 */
export function audioAccessErrorResponse(error: unknown): Response {
  const raw = errorMessage(error);
  const match = AUDIO_ACCESS_ERRORS.find(([code]) => raw.includes(code));
  const [code, status] = match ?? (["AUDIO_ACCESS_FAILED", 500] as const);
  return Response.json({ error_code: code }, { status });
}
