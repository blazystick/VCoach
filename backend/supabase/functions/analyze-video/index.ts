import { corsHeaders, handleOptions } from "../_shared/cors.ts";
import { createAdminClient, getUserFromRequest } from "../_shared/supabase.ts";
import { analyzeVideoBytes } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return json({ error: "Oturum açmanız gerekiyor." }, 401);
    }

    const { videoId } = await req.json();
    if (!videoId) return json({ error: "videoId gerekli." }, 400);

    const admin = createAdminClient();

    // Video gerçekten bu kullanıcıya mı ait?
    const { data: video, error: videoError } = await admin
      .from("videos")
      .select("*")
      .eq("id", videoId)
      .eq("user_id", user.id)
      .single();

    if (videoError || !video) return json({ error: "Video bulunamadı." }, 404);

    await admin.from("videos").update({ status: "processing" }).eq("id", videoId);

    const { data: fileBlob, error: downloadError } = await admin.storage
      .from("match-videos")
      .download(video.storage_path);

    if (downloadError || !fileBlob) throw new Error("Video storage'dan indirilemedi.");

    const bytes = new Uint8Array(await fileBlob.arrayBuffer());
    const mimeType = fileBlob.type || "video/mp4";

    const analysis = await analyzeVideoBytes(bytes, mimeType);

    if (!analysis.sufficient) {
      await admin
        .from("videos")
        .update({ status: "insufficient", summary: analysis.reason })
        .eq("id", videoId);
      return json({ ok: true, sufficient: false });
    }

    await admin
      .from("videos")
      .update({
        status: "done",
        summary: analysis.summary,
        key_mistakes: analysis.key_mistakes,
        improvement_tips: analysis.improvement_tips
      })
      .eq("id", videoId);

    return json({ ok: true, sufficient: true });
  } catch (err) {
    console.error(err);
    // videoId biliniyorsa durumu "error" yap
    try {
      const body = await req.clone().json();
      if (body?.videoId) {
        const admin = createAdminClient();
        await admin
          .from("videos")
          .update({ status: "error", error_message: String((err as Error).message || err) })
          .eq("id", body.videoId);
      }
    } catch {
      // yoksay
    }
    return json({ error: "Analiz başarısız oldu." }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
