import { corsHeaders, handleOptions } from "../_shared/cors.ts";
import { createAdminClient, getUserFromRequest } from "../_shared/supabase.ts";
import { chatAboutAnalysis } from "../_shared/gemini.ts";

Deno.serve(async (req) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    const user = await getUserFromRequest(req);
    if (!user) return json({ error: "Oturum açmanız gerekiyor." }, 401);

    const { videoId, message } = await req.json();
    if (!videoId || !message?.trim()) {
      return json({ error: "videoId ve message gerekli." }, 400);
    }

    const admin = createAdminClient();

    const { data: video } = await admin
      .from("videos")
      .select("*")
      .eq("id", videoId)
      .eq("user_id", user.id)
      .single();

    if (!video || video.status !== "done") {
      return json({ error: "Bu analiz için sohbet kullanılamıyor." }, 404);
    }

    const { data: history } = await admin
      .from("chat_messages")
      .select("*")
      .eq("video_id", videoId)
      .order("created_at", { ascending: true });

    await admin.from("chat_messages").insert({
      video_id: videoId,
      user_id: user.id,
      role: "user",
      content: message
    });

    const analysisContext = [
      video.summary,
      "Hatalar: " + JSON.stringify(video.key_mistakes),
      "Öneriler: " + JSON.stringify(video.improvement_tips)
    ].join("\n");

    const reply = await chatAboutAnalysis(
      analysisContext,
      (history || []).map((h: any) => ({ role: h.role, content: h.content })),
      message
    );

    await admin.from("chat_messages").insert({
      video_id: videoId,
      user_id: user.id,
      role: "assistant",
      content: reply
    });

    return json({ reply });
  } catch (err) {
    console.error(err);
    return json({ error: "Mesaj gönderilemedi." }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
