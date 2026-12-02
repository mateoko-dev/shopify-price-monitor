// Telegram alerts and Google Sheets export (via an Apps Script web app — no Google API keys in the repo).

export async function telegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return console.log('[telegram skipped]\n' + text);
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!res.ok) console.error('Telegram error', res.status, await res.text());
}

export async function pushToSheet(rows, runAt) {
  const url = process.env.SHEETS_WEBHOOK_URL;
  if (!url) return console.log(`[sheets skipped] ${rows.length} rows`);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: process.env.SHEETS_SECRET, runAt, rows }),
  });
  if (!res.ok) console.error('Sheets error', res.status, await res.text());
}
