/**
 * Apps Script API tương thích với frontend React.
 * 1) Thay SPREADSHEET_ID bằng ID Google Sheet.
 * 2) Chạy setupSheet() một lần để cấp quyền và tạo sheet Products.
 * 3) Deploy > New deployment > Web app.
 */
const SPREADSHEET_ID = 'DAN_ID_GOOGLE_SHEET_VAO_DAY';
const SHEET_NAME = 'Products';
const HEADERS = ['id', 'barcode', 'name', 'expiryDate', 'quantity', 'removed', 'createdAt', 'updatedAt'];

function doGet() {
  try {
    const products = readProducts_();
    return jsonOutput_({ success: true, products: products });
  } catch (error) {
    return jsonOutput_({ success: false, message: String(error), products: [] });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Thiếu nội dung request. Không chạy doPost trực tiếp trong Apps Script Editor.');
    }

    const payload = JSON.parse(e.postData.contents);
    if (payload.action !== 'replace' || !Array.isArray(payload.products)) {
      throw new Error('Payload không hợp lệ. Cần action=replace và products là một mảng.');
    }

    const products = payload.products.map(normalizeProduct_);
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sheet = getSheet_();
      sheet.clearContents();
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      if (products.length > 0) {
        const rows = products.map(function (p) {
          return [p.id, p.barcode, p.name, p.expiryDate, p.quantity, p.removed, p.createdAt, p.updatedAt];
        });
        sheet.getRange(2, 1, rows.length, HEADERS.length).setNumberFormat('@');
        sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
      }
      sheet.setFrozenRows(1);
    } finally {
      lock.releaseLock();
    }

    return jsonOutput_({ success: true, count: products.length });
  } catch (error) {
    return jsonOutput_({ success: false, message: String(error) });
  }
}

function setupSheet() {
  const sheet = getSheet_();
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  sheet.setFrozenRows(1);
  Logger.log('Đã sẵn sàng sheet: ' + sheet.getName());
}

function readProducts_() {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const header = values[0].map(String);
  const indexes = {};
  HEADERS.forEach(function (key) { indexes[key] = header.indexOf(key); });

  return values.slice(1).filter(function (row) {
    return indexes.id >= 0 && row[indexes.id] !== '';
  }).map(function (row) {
    return normalizeProduct_({
      id: row[indexes.id],
      barcode: row[indexes.barcode],
      name: row[indexes.name],
      expiryDate: row[indexes.expiryDate],
      quantity: row[indexes.quantity],
      removed: row[indexes.removed],
      createdAt: row[indexes.createdAt],
      updatedAt: row[indexes.updatedAt]
    });
  });
}

function normalizeProduct_(product) {
  return {
    id: String(product.id || ''),
    barcode: String(product.barcode || ''),
    name: String(product.name || ''),
    expiryDate: normalizeDate_(product.expiryDate),
    quantity: Math.max(1, Number(product.quantity) || 1),
    removed: product.removed === true || String(product.removed).toLowerCase() === 'true',
    createdAt: normalizeDateTime_(product.createdAt),
    updatedAt: normalizeDateTime_(product.updatedAt)
  };
}

function normalizeDate_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(value || '').slice(0, 10);
}

function normalizeDateTime_(value) {
  if (value instanceof Date) return value.toISOString();
  return String(value || '');
}

function getSheet_() {
  if (!SPREADSHEET_ID || SPREADSHEET_ID === 'DAN_ID_GOOGLE_SHEET_VAO_DAY') {
    throw new Error('Bạn chưa cấu hình SPREADSHEET_ID trong Code.gs.');
  }
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);
  return sheet;
}

function jsonOutput_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
