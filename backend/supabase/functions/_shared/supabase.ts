import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

/** service_role key ile çalışan, RLS'yi bypass eden client. Sadece bu klasördeki
 *  (backend) fonksiyonlarda kullanılır, tarayıcıya hiçbir zaman gönderilmez. */
export function createAdminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

/** İsteğin Authorization header'ındaki access token'dan gerçek kullanıcıyı doğrular.
 *  Token sahte/süresi geçmiş ise null döner. */
export async function getUserFromRequest(req: Request) {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "");
  if (!token) return null;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function isAdminUser(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", userId)
    .single();
  return !!data?.is_admin;
}
