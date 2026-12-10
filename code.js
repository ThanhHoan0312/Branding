    // Mở Google Sheet → Tiện ích mở rộng → Apps Script → dán toàn bộ file này
    const HEAD = ['id', 'barcode', 'name', 'exp', 'qty', 'done'];

    function doPost(e) {
    const items = JSON.parse(e.postData.contents);
    const sh = SpreadsheetApp.getActiveSheet();
    sh.clear();
    sh.getRange(1, 1, 1, 6).setValues([HEAD]);
    if (items.length) {
        const r = sh.getRange(2, 1, items.length, 6);
        r.setNumberFormat('@'); // giữ nguyên mã vạch/ngày dạng text
        r.setValues(items.map(i => [i.id, i.barcode, i.name, i.exp, i.qty, i.done ? 'TRUE' : 'FALSE']));
    }
    return ContentService.createTextOutput('ok');
    }

    function doGet() {
    const rows = SpreadsheetApp.getActiveSheet().getDataRange().getValues().slice(1);
    const items = rows.filter(r => r[0] !== '').map(r => ({
        id: String(r[0]), barcode: String(r[1]), name: String(r[2]),
        exp: String(r[3]), qty: Number(r[4]), done: String(r[5]).toUpperCase() === 'TRUE'
    }));
    return ContentService.createTextOutput(JSON.stringify(items)).setMimeType(ContentService.MimeType.JSON);
    }