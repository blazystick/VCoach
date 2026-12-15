import { supabase } from "./supabaseClient.js";
import { renderNavbar, requireAuth } from "./nav.js";
import { initChat } from "./chat.js";

function getVideoId() {
  return new URLSearchParams(window.location.search).get("id");
}

async function init() {
  await renderNavbar();
  const user = await requireAuth();
  if (!user) return;

  const videoId = getVideoId();
  if (!videoId) {
    document.getElementById("analysisContent").innerHTML =
      `<div class="insufficient-box">Geçersiz analiz bağlantısı.</div>`;
    return;
  }

  await loadVideo(videoId);
}

async function loadVideo(videoId) {
  const { data: video, error } = await supabase
    .from("videos")
    .select("*")
    .eq("id", videoId)
    .single();

  if (error || !video) {
    document.getElementById("analysisContent").innerHTML =
      `<div class="insufficient-box">Analiz bulunamadı.</div>`;
    return;
  }

  document.getElementById("videoTitle").textContent = video.original_filename || "Video";
  document.getElementById("videoDate").textContent = new Date(video.created_at).toLocaleString("tr-TR");

  renderResult(video);

  if (video.status === "pending" || video.status === "processing") {
    setTimeout(() => loadVideo(videoId), 5000);
  }

  if (video.status === "done") {
    await initChat(videoId);
  }
}

function renderResult(video) {
  const el = document.getElementById("analysisContent");

  if (video.status === "pending" || video.status === "processing") {
    el.innerHTML = `
      <div class="hud-border card">
        Video analiz ediliyor, bu videonun uzunluğuna göre birkaç dakika sürebilir.
        Sayfa birkaç saniyede bir otomatik kontrol ediyor.
      </div>`;
    return;
  }

  if (video.status === "error") {
    el.innerHTML = `<div class="insufficient-box">Analiz sırasında bir hata oluştu: ${escapeHtml(
      video.error_message || "Bilinmeyen hata."
    )}</div>`;
    return;
  }

  if (video.status === "insufficient") {
    el.innerHTML = `
      <div class="insufficient-box">
        <p class="title" style="font-size:18px;margin-bottom:8px;">Video yetersiz</p>
        <p style="color:var(--ink-muted);font-size:14px;">${escapeHtml(video.summary || "")}</p>
      </div>`;
    return;
  }

  const mistakes = (video.key_mistakes || [])
    .map(
      (m) => `
    <div class="mistake-card">
      <div class="title">${escapeHtml(m.title)}</div>
      <div class="detail">${escapeHtml(m.detail)}</div>
    </div>`
    )
    .join("");

  const tips = (video.improvement_tips || [])
    .map(
      (t) => `
    <div class="tip-card">
      <div class="title">${escapeHtml(t.title)}</div>
      <div class="detail">${escapeHtml(t.detail)}</div>
    </div>`
    )
    .join("");

  el.innerHTML = `
    <div class="hud-border card" style="margin-bottom:32px;">
      <p style="color:var(--signal);font-size:14px;margin-bottom:8px;">Genel özet</p>
      <p>${escapeHtml(video.summary || "")}</p>
    </div>

    <h3 style="font-size:18px;margin-bottom:12px;">En büyük hatalar</h3>
    <div style="margin-bottom:32px;">${mistakes}</div>

    <h3 style="font-size:18px;margin-bottom:12px;">Geliştirme önerileri</h3>
    <div>${tips}</div>
  `;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

init();
