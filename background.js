// background.js
// メッセージ情報の取得・テンプレート展開を担当

const DEFAULT_TEMPLATE = `【件名】{{subject}}
【差出人】{{from}}
【受信日時】{{date}}
【宛先】{{to}}
{{#if cc}}【CC】{{cc}}
{{/if}}
─────────────────────────────
{{body}}
─────────────────────────────
Message-ID: {{message_id}}`;

// デフォルト設定
const DEFAULT_SETTINGS = {
  template: DEFAULT_TEMPLATE,
  dateFormat: "YYYY/MM/DD HH:mm:ss",
  includeHeaders: false,
  bodyType: "plain" // "plain" | "html"
};

// 設定取得
async function getSettings() {
  const result = await browser.storage.local.get("mailCopySettings");
  return result.mailCopySettings || DEFAULT_SETTINGS;
}

// 日付フォーマット
function formatDate(dateStr, format) {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;

  const pad = (n) => String(n).padStart(2, "0");
  return format
    .replace("YYYY", d.getFullYear())
    .replace("MM", pad(d.getMonth() + 1))
    .replace("DD", pad(d.getDate()))
    .replace("HH", pad(d.getHours()))
    .replace("mm", pad(d.getMinutes()))
    .replace("ss", pad(d.getSeconds()));
}

// テンプレート展開
function renderTemplate(template, vars) {
  let result = template;

  // {{#if field}}...{{/if}} ブロック処理
  result = result.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, key, content) => {
    return vars[key] ? content : "";
  });

  // {{field}} プレースホルダ置換
  result = result.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return vars[key] !== undefined ? vars[key] : "";
  });

  return result;
}

// メッセージ情報をフォーマットしてコピー用文字列を生成
async function buildCopyText(messageId) {
  const settings = await getSettings();

  // メッセージ基本情報
  const msg = await browser.messages.get(messageId);

  // メール本文
  let bodyText = "";
  try {
    const full = await browser.messages.getFull(messageId);
    bodyText = extractBody(full, settings.bodyType);
  } catch (e) {
    bodyText = "(本文取得失敗)";
  }

  // ヘッダ情報
  let headersText = "";
  if (settings.includeHeaders) {
    try {
      const full = await browser.messages.getFull(messageId);
      headersText = buildHeadersText(full.headers);
    } catch (e) {
      headersText = "";
    }
  }

  const vars = {
    subject:    msg.subject || "(件名なし)",
    from:       formatAddressList(msg.author),
    to:         formatAddressList(msg.recipients ? msg.recipients.join(", ") : ""),
    cc:         msg.ccList ? formatAddressList(msg.ccList.join(", ")) : "",
    bcc:        msg.bccList ? formatAddressList(msg.bccList.join(", ")) : "",
    date:       msg.date ? formatDate(msg.date, settings.dateFormat) : "",
    body:       bodyText,
    headers:    headersText,
    message_id: msg.headerMessageId || "",
    folder:     msg.folder ? msg.folder.name : ""
  };

  return renderTemplate(settings.template, vars);
}

// アドレスリストの整形
function formatAddressList(str) {
  if (!str) return "";
  return str;
}

// MIMEパートから本文を取得
function extractBody(part, type) {
  if (!part) return "";

  // multipart の場合は再帰
  if (part.parts && part.parts.length > 0) {
    // plain優先
    if (type === "plain") {
      for (const p of part.parts) {
        if (p.contentType === "text/plain") return (p.body || "").trim();
      }
      for (const p of part.parts) {
        const found = extractBody(p, type);
        if (found) return found;
      }
    } else {
      for (const p of part.parts) {
        if (p.contentType === "text/html") return stripHtml(p.body || "");
      }
      for (const p of part.parts) {
        const found = extractBody(p, type);
        if (found) return found;
      }
    }
  }

  if (part.contentType === "text/plain" && type === "plain") return (part.body || "").trim();
  if (part.contentType === "text/html") return stripHtml(part.body || "");

  return "";
}

// 簡易HTMLタグ除去
function stripHtml(html) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .trim();
}

// ヘッダをテキスト化
function buildHeadersText(headers) {
  if (!headers) return "";
  return Object.entries(headers)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
    .join("\n");
}

// コンテンツスクリプト / popup からのメッセージ受信
browser.runtime.onMessage.addListener(async (message) => {
  // action popup から: タブIDを元にメッセージIDを解決してコピーテキストを返す
  if (message.type === "COPY_MESSAGE_FROM_TAB") {
    try {
      const msg = await browser.messageDisplay.getDisplayedMessage(message.tabId);
      if (!msg) return { success: false, error: "表示中のメッセージがありません" };
      const text = await buildCopyText(msg.id);
      return { success: true, text };
    } catch (e) {
      console.error("Mail Copy error:", e);
      return { success: false, error: e.message };
    }
  }

  // 旧来の messageId 直接指定（互換用）
  if (message.type === "COPY_MESSAGE") {
    try {
      const text = await buildCopyText(message.messageId);
      return { success: true, text };
    } catch (e) {
      console.error("Mail Copy error:", e);
      return { success: false, error: e.message };
    }
  }

  if (message.type === "GET_SETTINGS") {
    return getSettings();
  }

  if (message.type === "SAVE_SETTINGS") {
    await browser.storage.local.set({ mailCopySettings: message.settings });
    return { success: true };
  }

  if (message.type === "RESET_SETTINGS") {
    await browser.storage.local.set({ mailCopySettings: DEFAULT_SETTINGS });
    return { success: true, settings: DEFAULT_SETTINGS };
  }
});

// browserAction（メインツールバーアイコン）クリック → 設定を開く
browser.browserAction.onClicked.addListener(() => {
  browser.runtime.openOptionsPage();
});

// message_display_action クリック → 即コピー
browser.messageDisplayAction.onClicked.addListener(async (tab) => {
  try {
    const msg = await browser.messageDisplay.getDisplayedMessage(tab.id);
    if (!msg) return;

    const text = await buildCopyText(msg.id);

    // execCommand経由でクリップボードに書き込む
    const escaped = JSON.stringify(text);
    await browser.tabs.executeScript(tab.id, {
      code: `
        (function() {
          const ta = document.createElement('textarea');
          ta.value = ${escaped};
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        })();
      `
    });
  } catch (e) {
    console.error("Mail Copy:", e);
  }
});
