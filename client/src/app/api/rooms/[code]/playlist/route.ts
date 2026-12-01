import {
  authenticateRequest,
  getSupabaseAdminClient,
} from "@/lib/server/supabase-admin";
import { audioAccessErrorResponse } from "@/lib/server/route-errors";

export const runtime = "nodejs";

interface AudioAccess {
  tracks: Array<{
    round_id: string;
    storage_path: string | null;
    fallback_url: string | null;
  }>;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const user = await authenticateRequest(request);
    const { code } = await context.params;
    const client = getSupabaseAdminClient();
    const { data, error } = await client.rpc("service_game_audio_access", {
      p_code: code,
      p_user_id: user.id,
    });
    if (error) throw error;

    const access = data as unknown as AudioAccess;
    const tracks = await Promise.all(
      access.tracks.map(async (track) => {
        if (track.fallback_url) {
          return { round_id: track.round_id, audio_url: track.fallback_url };
        }
        if (!track.storage_path) throw new Error("AUDIO_NOT_READY");
        const signed = await client.storage
          .from("track-audio")
          .createSignedUrl(track.storage_path, 600);
        if (signed.error) throw signed.error;
        return {
          round_id: track.round_id,
          audio_url: signed.data.signedUrl,
        };
      }),
    );
    return Response.json({ tracks });
  } catch (error) {
    return audioAccessErrorResponse(error);
  }
}
