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
  if (!res.ok) throw new Error(`Telegram error ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export async function pushToSheet(rows, runAt) {
  const url = process.env.SHEETS_WEBHOOK_URL;
  if (!url) return console.log(`[sheets skipped] ${rows.length} rows`);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: process.env.SHEETS_SECRET, runAt, rows }),
  });
  // Apps Script answers 200 even for a wrong secret, so check the body too.
  const body = (await res.text()).trim();
  if (res.ok && body === 'ok') return console.log(`Sheet updated: ${rows.length} rows`);
  const hint = res.status === 403 ? 'Google denied access: re-authorize the Apps Script and check the web app deployment' : body.slice(0, 200);
  throw new Error(`Sheets error ${res.status}: ${hint}`);
}
