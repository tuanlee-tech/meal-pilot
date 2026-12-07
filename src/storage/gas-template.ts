export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * MEALPILOT — GOOGLE SHEET DATABASE & WEBAPP API
 */
const SHEETS = {
  PROFILE: 'HoSo_MucTieu',
  MEALS: 'ThucDon_7Ngay',
  GROCERY: 'DanhSach_DiCho',
  METRICS: 'ChiSo_CoThe'
};

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (data.profile) {
      const s = getOrCreateSheet(ss, SHEETS.PROFILE);
      s.getRange('A1:B7').setValues([
        ['Thông số', 'Giá trị'],
        ['Mục tiêu', data.profile.goal],
        ['Cân hiện tại (kg)', data.profile.weightKg],
        ['Cân mục tiêu (kg)', data.profile.targetWeightKg || 65],
        ['Body Fat (%)', data.profile.bodyFatPct],
        ['Bước/ngày', data.profile.dailySteps],
        ['Buổi tập/tuần', data.profile.workoutsPerWeek]
      ]);
    }
    if (Array.isArray(data.metrics)) {
      const s = getOrCreateSheet(ss, SHEETS.METRICS);
      s.clear();
      const rows = [['Ngày', 'Cân (kg)', 'Eo (cm)', 'BF%', 'Ngủ (h)', 'Năng lượng', 'Nước (L)', 'Ghi chú']];
      data.metrics.forEach(m => rows.push([m.date, m.weightKg, m.waistCm, m.bodyFatPct, m.sleepHours, m.energyScore, m.waterLiters, m.note]));
      s.getRange(1, 1, rows.length, 8).setValues(rows);
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'ok' })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}`;
