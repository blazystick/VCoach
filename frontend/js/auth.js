import { supabase } from "./supabaseClient.js";
import { renderNavbar } from "./nav.js";

export function initAuthForm(mode) {
  renderNavbar();

  const form = document.getElementById("authForm");
  const errorEl = document.getElementById("authError");
  const noticeEl = document.getElementById("authNotice");
  const submitBtn = document.getElementById("authSubmit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";
    noticeEl.textContent = "";
    submitBtn.disabled = true;
    submitBtn.textContent = "Bekleyin...";

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        errorEl.textContent = error.message;
      } else {
        noticeEl.textContent =
          "Hesabın oluşturuldu. E-postana gelen bağlantıyla doğrulama yapman gerekebilir.";
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        errorEl.textContent = "E-posta veya şifre hatalı.";
      } else {
        const params = new URLSearchParams(window.location.search);
        window.location.href = params.get("next") || "dashboard.html";
        return;
      }
    }

    submitBtn.disabled = false;
    submitBtn.textContent = mode === "login" ? "Giriş yap" : "Kayıt ol";
  });
}
