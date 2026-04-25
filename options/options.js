// options/options.js

const PLACEHOLDERS = [
  { key: "{{subject}}",    desc: "件名" },
  { key: "{{from}}",       desc: "差出人" },
  { key: "{{to}}",         desc: "宛先" },
  { key: "{{cc}}",         desc: "CC" },
  { key: "{{bcc}}",        desc: "BCC" },
  { key: "{{date}}",       desc: "日時" },
  { key: "{{body}}",       desc: "本文" },
  { key: "{{message_id}}", desc: "Message-ID" },
  { key: "{{folder}}",     desc: "フォルダ" },
  { key: "{{headers}}",    desc: "全ヘッダ" },
];

const SAMPLE_VARS = {
  subject:    "【重要】2026年4月の定例報告について",
  from:       "田中 太郎 <tanaka@example.co.jp>",
  to:         "山田 花子 <yamada@mycompany.co.jp>",
  cc:         "佐藤 次郎 <sato@example.co.jp>",
  bcc:        "",
  date:       "2026/04/22 14:35:00",
  body:       "お世話になっております。\n4月の定例報告を添付いたします。\nご確認よろしくお願いいたします。",
  message_id: "<20260422143500.abc123@example.co.jp>",
  folder:     "受信トレイ",
  headers:    "Message-ID: <20260422143500.abc123@example.co.jp>\nX-Mailer: Thunderbird 128"
};

// ────────────────────────────────────────────
// テンプレート展開（background.jsと同じロジック）
// ────────────────────────────────────────────
function renderTemplate(template, vars) {
  let result = template;

  result = result.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, key, content) => {
    return vars[key] ? content : "";
  });

  result = result.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return vars[key] !== undefined ? vars[key] : "";
  });

  return result;
}

// ────────────────────────────────────────────
// プレビュー更新
// ────────────────────────────────────────────
function updatePreview() {
  const template = document.getElementById("template").value;
  const rendered = renderTemplate(template, SAMPLE_VARS);
  document.getElementById("preview-area").textContent = rendered;
}

// ────────────────────────────────────────────
// プレースホルダチップ生成
// ────────────────────────────────────────────
function buildPlaceholderChips() {
  const grid = document.getElementById("ph-grid");
  grid.innerHTML = "";

  PLACEHOLDERS.forEach(({ key, desc }) => {
    const chip = document.createElement("button");
    chip.className = "ph-chip";
    chip.type = "button";
    chip.textContent = key + " ";
    const descSpan = document.createElement("span");
    descSpan.className = "ph-chip-desc";
    descSpan.textContent = desc;
    chip.appendChild(descSpan);
    chip.title = `クリックでテンプレートに挿入: ${key}`;

    chip.addEventListener("click", () => {
      const ta = document.getElementById("template");
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const before = ta.value.substring(0, start);
      const after = ta.value.substring(end);
      ta.value = before + key + after;
      ta.selectionStart = ta.selectionEnd = start + key.length;
      ta.focus();
      updatePreview();
    });

    grid.appendChild(chip);
  });
}

// ────────────────────────────────────────────
// 設定の読み込み
// ────────────────────────────────────────────
async function loadSettings() {
  const settings = await browser.runtime.sendMessage({ type: "GET_SETTINGS" });

  document.getElementById("template").value   = settings.template || "";
  document.getElementById("date-format").value = settings.dateFormat || "YYYY/MM/DD HH:mm:ss";
  document.getElementById("body-type").value  = settings.bodyType || "plain";
  document.getElementById("include-headers").checked = !!settings.includeHeaders;

  updatePreview();
}

// ────────────────────────────────────────────
// 設定の保存
// ────────────────────────────────────────────
async function saveSettings() {
  const saveBtn = document.getElementById("save-btn");
  const status  = document.getElementById("status");

  saveBtn.disabled = true;

  const settings = {
    template:       document.getElementById("template").value,
    dateFormat:     document.getElementById("date-format").value,
    bodyType:       document.getElementById("body-type").value,
    includeHeaders: document.getElementById("include-headers").checked
  };

  try {
    await browser.runtime.sendMessage({ type: "SAVE_SETTINGS", settings });
    showStatus("✓ 保存しました", "success");
  } catch (e) {
    showStatus("✗ 保存に失敗しました", "error");
  } finally {
    saveBtn.disabled = false;
  }
}

// ────────────────────────────────────────────
// リセット
// ────────────────────────────────────────────
async function resetSettings() {
  if (!confirm("設定をデフォルトに戻しますか？")) return;

  try {
    const res = await browser.runtime.sendMessage({ type: "RESET_SETTINGS" });
    if (res.success) {
      await loadSettings();
      showStatus("✓ デフォルトに戻しました", "success");
    }
  } catch (e) {
    showStatus("✗ リセット失敗", "error");
  }
}

// ────────────────────────────────────────────
// ステータス表示
// ────────────────────────────────────────────
let statusTimer = null;
function showStatus(msg, type) {
  const el = document.getElementById("status");
  el.textContent = msg;
  el.className = type;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    el.textContent = "";
    el.className = "";
  }, 3000);
}

// ────────────────────────────────────────────
// イベント登録・初期化
// ────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  buildPlaceholderChips();
  loadSettings();

  document.getElementById("template").addEventListener("input", updatePreview);
  document.getElementById("save-btn").addEventListener("click", saveSettings);
  document.getElementById("reset-btn").addEventListener("click", resetSettings);
});
