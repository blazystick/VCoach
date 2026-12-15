import { corsHeaders, handleOptions } from "../_shared/cors.ts";
import { getUserFromRequest, isAdminUser } from "../_shared/supabase.ts";

// admin.html sayfası açılır açılmaz bunu çağırır. Bu sadece true/false
// döndürür; gerçek admin VERİSİ (kullanıcı listesi vb.) sadece admin-data
// fonksiyonundan, o da her seferinde kendi admin kontrolünü yaparak gelir.
// Yani bu fonksiyon atlatılsa bile tek başına hiçbir veriye erişim sağlamaz.
Deno.serve(async (req) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  const user = await getUserFromRequest(req);
  if (!user) {
    return new Response(JSON.stringify({ isAdmin: false }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }

  const isAdmin = await isAdminUser(user.id);

  return new Response(JSON.stringify({ isAdmin }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
});
