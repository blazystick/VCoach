import { callFunction } from "./supabaseClient.js";
import { renderNavbar, requireAuth } from "./nav.js";

async function init() {
  await renderNavbar();
  const user = await requireAuth();
  if (!user) return;

  const content = document.getElementById("adminContent");
  const loading = document.getElementById("adminLoading");

  // ÖNEMLİ: Bu sadece sayfanın kabuğunu göstermek/gizlemek için bir kontrol.
  // Gerçek güvenlik admin-data ve toggle-admin edge function'larında: onlar
  // her çağrıda isteği yapanın GERÇEKTEN admin olup olmadığını kendileri
  // tekrar doğruluyor. Yani bu kontrol atlatılsa bile hiçbir veriye
  // ulaşılamaz, çünkü aşağıdaki callFunction("admin-data") çağrısı admin
  // olmayan biri için zaten 403 döner.
  let data;
  try {
    data = await callFunction("admin-data");
  } catch (err) {
    loading.innerHTML = `<div class="denied-note">${escapeHtml(err.message)}</div>`;
    setTimeout(() => (window.location.href = "dashboard.html?denied=1"), 1500);
    return;
  }

  loading.style.display = "none";
  content.style.display = "block";
  renderStats(data.stats);
  renderUsers(data.users, user.id);
}

function renderStats(stats) {
  const el = document.getElementById("adminStats");
  const items = [
    ["Kullanıcı", stats.totalUsers],
    ["Toplam video", stats.totalVideos],
    ["Tamamlandı", stats.done],
    ["Yetersiz", stats.insufficient],
    ["Hata", stats.error]
  ];
  el.innerHTML = items
    .map(([label, value]) => `<div class="stat-card"><div class="value">${value}</div><div class="label">${label}</div></div>`)
    .join("");
}

function renderUsers(users, currentUserId) {
  const el = document.getElementById("adminUsers");
  el.innerHTML = (users || [])
    .map(
      (u) => `
    <div class="user-row" data-id="${u.id}">
      <div>
        <div class="email">${escapeHtml(u.email || "")}</div>
        <div class="joined">Katılım: ${new Date(u.created_at).toLocaleDateString("tr-TR")}</div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;">
        <span class="${u.is_admin ? "admin-tag" : "user-tag"}">${u.is_admin ? "Admin" : "Standart kullanıcı"}</span>
        <button class="btn-small toggle-btn" data-id="${u.id}" data-admin="${u.is_admin}" ${
          u.id === currentUserId ? "disabled title='Kendi yetkini buradan değiştiremezsin'" : ""
        }>
          ${u.is_admin ? "Admin yetkisini kaldır" : "Admin yap"}
        </button>
      </div>
    </div>`
    )
    .join("");

  el.querySelectorAll(".toggle-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const targetUserId = btn.dataset.id;
      const makeAdmin = btn.dataset.admin !== "true";
      try {
        await callFunction("toggle-admin", { targetUserId, makeAdmin });
        window.location.reload();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

init();
