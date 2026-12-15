import { supabase, callFunction } from "./supabaseClient.js";

const MAX_CLIP_MB = 150;
const MAX_FULL_MB = 500;

export function initUploader(userId) {
  let videoType = "clip";
  let file = null;

  const clipBtn = document.getElementById("typeClipBtn");
  const fullBtn = document.getElementById("typeFullBtn");
  const fileInput = document.getElementById("videoFile");
  const uploadBtn = document.getElementById("uploadBtn");
  const errorEl = document.getElementById("uploadError");
  const noteEl = document.getElementById("uploadNote");

  function setType(t) {
    videoType = t;
    clipBtn.classList.toggle("active", t === "clip");
    fullBtn.classList.toggle("active", t === "full_match");
  }
  setType("clip");

  clipBtn.addEventListener("click", () => setType("clip"));
  fullBtn.addEventListener("click", () => setType("full_match"));

  fileInput.addEventListener("change", (e) => {
    file = e.target.files?.[0] || null;
  });

  uploadBtn.addEventListener("click", async () => {
    errorEl.textContent = "";
    noteEl.textContent = "";

    if (!file) {
      errorEl.textContent = "Önce bir video dosyası seç.";
      return;
    }

    const maxMb = videoType === "clip" ? MAX_CLIP_MB : MAX_FULL_MB;
    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > maxMb) {
      errorEl.textContent = `Dosya çok büyük. ${
        videoType === "clip" ? "Kısa klip" : "Tam maç"
      } için limit ${maxMb}MB.`;
      return;
    }

    uploadBtn.disabled = true;
    uploadBtn.textContent = "İşleniyor...";

    try {
      noteEl.textContent = "Video yükleniyor...";
      const path = `${userId}/${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from("match-videos")
        .upload(path, file);
      if (uploadError) throw uploadError;

      noteEl.textContent = "Kayıt oluşturuluyor...";
      const { data: row, error: insertError } = await supabase
        .from("videos")
        .insert({
          user_id: userId,
          storage_path: path,
          video_type: videoType,
          original_filename: file.name,
          status: "pending"
        })
        .select()
        .single();
      if (insertError) throw insertError;

      noteEl.textContent = "Gemini ile analiz başlatıldı, bu biraz sürebilir...";
      await callFunction("analyze-video", { videoId: row.id });

      window.location.href = `analysis.html?id=${row.id}`;
    } catch (err) {
      errorEl.textContent = err.message || "Bir şeyler ters gitti, tekrar dene.";
      uploadBtn.disabled = false;
      uploadBtn.textContent = "Yükle ve analiz et";
      noteEl.textContent = "";
    }
  });
}
