// Google Sheets receiver. Setup:
// 1. Create a Google Sheet -> Extensions -> Apps Script -> paste this file.
// 2. Project Settings -> Script properties -> add SECRET = any long random string (same as SHEETS_SECRET).
// 3. Deploy -> New deployment -> Web app -> Execute as: Me, Access: Anyone -> copy URL to SHEETS_WEBHOOK_URL.

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || body.secret !== secret) {
    return ContentService.createTextOutput('forbidden');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Prices') || ss.insertSheet('Prices');
  const headers = ['store', 'title', 'variant', 'sku', 'price', 'compare_at_price', 'currency', 'change_pct', 'available', 'url'];

  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  const values = body.rows.map((r) => headers.map((h) => (r[h] === null || r[h] === undefined ? '' : r[h])));
  if (values.length) sheet.getRange(2, 1, values.length, headers.length).setValues(values);
  sheet.getRange(1, headers.length + 2).setValue('Updated: ' + body.runAt);
  sheet.setFrozenRows(1);

  return ContentService.createTextOutput('ok');
}
