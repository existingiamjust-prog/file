function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Responses");
  const data = JSON.parse(e.postData.contents);

  sheet.appendRow([
    new Date().toISOString(),
    data.name || "",
    data.email || "",
    data.choice || "",
    data.message || "",
    data.summary || ""
  ]);

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Responses");
  const rows = sheet.getDataRange().getValues();
  const headers = rows.shift() || [];

  const records = rows.map((row) => ({
    date: row[0],
    name: row[1],
    email: row[2],
    choice: row[3],
    message: row[4],
    summary: row[5]
  }));

  return ContentService
    .createTextOutput(JSON.stringify({ headers, records }))
    .setMimeType(ContentService.MimeType.JSON);
}
