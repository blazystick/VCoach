import { supabase } from "./supabaseClient.js";
import { renderNavbar, requireAuth } from "./nav.js";
import { initUploader } from "./upload.js";

const statusLabel = {
  pending: "Sırada",
  processing: "Analiz ediliyor",
  done: "Tamamlandı",
  insufficient: "Yetersiz kayıt",
  error: "Hata"
};

const statusClass = {
  done: "status-done",
  error: "status-bad",
  insufficient: "status-bad",
  pending: "status-pending",
  processing: "status-pending"
};

async function init() {
  await renderNavbar();
  const user = await requireAuth();
  if (!user) return;

  initUploader(user.id);
  await loadVideos();
}

async function loadVideos() {
  const listEl = document.getElementById("videoList");
  const { data: videos } = await supabase
    .from("videos")
    .select("*")
    .order("created_at", { ascending: false });

  if (!videos || videos.length === 0) {
    listEl.innerHTML = `<div class="empty-state">Henüz bir video yüklemedin. Yukarıdan bir klip veya tam maç kaydı yükleyerek başla.</div>`;
    return;
  }

  listEl.innerHTML = `
    <div class="video-list">
      ${videos
        .map(
          (v) => `
        <a class="video-row" href="analysis.html?id=${v.id}">
          <div>
            <div class="fname">${escapeHtml(v.original_filename || "Video")}</div>
            <div class="fmeta">${v.video_type === "clip" ? "Kısa klip" : "Tam maç"} · ${new Date(
              v.created_at
            ).toLocaleString("tr-TR")}</div>
          </div>
          <span class="${statusClass[v.status]}">${statusLabel[v.status]}</span>
        </a>`
        )
        .join("")}
    </div>
  `;
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

init();
