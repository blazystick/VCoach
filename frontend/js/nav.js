import { supabase } from "./supabaseClient.js";

/** Her sayfanın <div id="navbar"></div> elementini doldurur. */
export async function renderNavbar() {
  const el = document.getElementById("navbar");
  if (!el) return;

  const {
    data: { user }
  } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .single();
    isAdmin = !!profile?.is_admin;
  }

  el.innerHTML = `
    <nav class="navbar">
      <div class="navbar-inner">
        <a href="${user ? "dashboard.html" : "index.html"}" class="brand">
          <span class="brand-dot"></span>
          <span class="brand-name">NOKTA</span>
        </a>
        ${
          user
            ? `
          <div class="nav-links">
            <a href="dashboard.html">Analizlerim</a>
            ${isAdmin ? `<a href="admin.html">Admin Panel</a>` : ""}
            <span class="nav-email">${user.email}</span>
            <button class="btn-link-signal" id="signOutBtn">Çıkış yap</button>
          </div>`
            : `
          <div class="nav-links">
            <a href="login.html">Giriş yap</a>
            <a href="signup.html" class="btn-outline-signal">Kayıt ol</a>
          </div>`
        }
      </div>
    </nav>
  `;

  const signOutBtn = document.getElementById("signOutBtn");
  if (signOutBtn) {
    signOutBtn.addEventListener("click", async () => {
      await supabase.auth.signOut();
      window.location.href = "login.html";
    });
  }

  return { user, isAdmin };
}

/** Oturum yoksa login.html'e yönlendirir. dashboard/analysis sayfaları bunu çağırır. */
export async function requireAuth() {
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    window.location.href = `login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return null;
  }
  return user;
}
