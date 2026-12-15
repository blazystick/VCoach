import { supabase, callFunction } from "./supabaseClient.js";

export async function initChat(videoId) {
  const panel = document.getElementById("chatPanel");
  panel.style.display = "flex";

  const messagesEl = document.getElementById("chatMessages");
  const inputEl = document.getElementById("chatInput");
  const sendBtn = document.getElementById("chatSendBtn");

  const { data: history } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("video_id", videoId)
    .order("created_at", { ascending: true });

  let messages = history || [];
  renderMessages(messagesEl, messages);

  async function send() {
    const text = inputEl.value.trim();
    if (!text) return;
    inputEl.value = "";
    sendBtn.disabled = true;

    messages = [...messages, { role: "user", content: text }];
    renderMessages(messagesEl, messages, true);

    try {
      const data = await callFunction("chat", { videoId, message: text });
      messages = [...messages, { role: "assistant", content: data.reply }];
    } catch (err) {
      messages = [...messages, { role: "assistant", content: `Hata: ${err.message}` }];
    } finally {
      sendBtn.disabled = false;
      renderMessages(messagesEl, messages);
    }
  }

  sendBtn.addEventListener("click", send);
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") send();
  });
}

function renderMessages(el, messages, sending) {
  if (messages.length === 0) {
    el.innerHTML = `<p class="chat-hint">Örneğin: "İkinci maddedeki pozisyon hatasını nasıl düzeltirim?"</p>`;
  } else {
    el.innerHTML = messages
      .map((m) => `<div class="chat-bubble ${m.role}">${escapeHtml(m.content)}</div>`)
      .join("");
  }
  if (sending) {
    el.innerHTML += `<p class="chat-hint">Koç yazıyor...</p>`;
  }
  el.scrollTop = el.scrollHeight;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
