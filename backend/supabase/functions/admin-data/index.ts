import { corsHeaders, handleOptions } from "../_shared/cors.ts";
import { createAdminClient, getUserFromRequest, isAdminUser } from "../_shared/supabase.ts";

// Admin panelinin gösterdiği TÜM gerçek veri burada üretilir. Çağıran kişinin
// admin olup olmadığı burada, HER istekte yeniden kontrol edilir - admin.html
// sayfasındaki JS kontrolüne veya check-admin fonksiyonuna güvenilmez. Bu
// yüzden yetkisiz biri sayfanın HTML'ini görse bile hiçbir gerçek veriye
// ulaşamaz.
Deno.serve(async (req) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  const user = await getUserFromRequest(req);
  if (!user) return json({ error: "Oturum açmanız gerekiyor." }, 401);

  if (!(await isAdminUser(user.id))) {
    return json({ error: "Yetkiniz yok." }, 403);
  }

  const admin = createAdminClient();

  const { data: users } = await admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  const { data: videos } = await admin.from("videos").select("*");

  const stats = {
    totalUsers: users?.length || 0,
    totalVideos: videos?.length || 0,
    done: videos?.filter((v: any) => v.status === "done").length || 0,
    insufficient: videos?.filter((v: any) => v.status === "insufficient").length || 0,
    error: videos?.filter((v: any) => v.status === "error").length || 0,
    processing:
      videos?.filter((v: any) => v.status === "pending" || v.status === "processing").length || 0
  };

  return json({ users, stats });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
