import { corsHeaders, handleOptions } from "../_shared/cors.ts";
import { createAdminClient, getUserFromRequest, isAdminUser } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  const user = await getUserFromRequest(req);
  if (!user) return json({ error: "Oturum açmanız gerekiyor." }, 401);

  if (!(await isAdminUser(user.id))) {
    return json({ error: "Yetkiniz yok." }, 403);
  }

  const { targetUserId, makeAdmin } = await req.json();
  if (!targetUserId) return json({ error: "targetUserId gerekli." }, 400);

  if (targetUserId === user.id) {
    return json({ error: "Kendi admin yetkini bu panelden değiştiremezsin." }, 400);
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ is_admin: !!makeAdmin })
    .eq("id", targetUserId);

  if (error) return json({ error: error.message }, 500);

  return json({ ok: true });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
