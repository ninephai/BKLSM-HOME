const SHEET_ID = "1zY4AjiyskEonzN8R2_ShU_cgJBMXyThWIEbRbzPdjg4";
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyp1Mt1kBlDuHw-RkbWnjsixbk-hNH5f6A2YKD8PgWicqaOWmju9UC7xNHmU7eGJzfSDw/exec";
const FOLDER_ID = "12gQxodbEMOHcvpejLJGM5fErniXMneaO";
const ADMIN_USER = "ADMIN";
const ADMIN_PASSWORD = "1234";

/**
 * ============================================================================
 *  Bueng Khong Long Household Care — ระบบข้อมูลครัวเรือนและประชากร เทศบาลตำบลบึงโขงหลง
 *  "ปักหมุดครัวเรือน เชื่อมโยงข้อมูลประชากร สู่การดูแลประชาชนอย่างทั่วถึง"
 *  Backend : Google Apps Script (V8) | Database : Google Sheets | Files : Google Drive
 * ----------------------------------------------------------------------------
 *  หมายเหตุความปลอดภัย
 *  - Configuration ทั้ง 5 ค่าประกาศเพียงครั้งเดียวด้านบนสุดของไฟล์นี้
 *  - รหัสผ่าน 1234 ใช้ทดลองระบบด้วยข้อมูลสมมติเท่านั้น ต้องเปลี่ยนก่อนใช้งานจริง
 *  - ฟังก์ชันภายในทั้งหมดลงท้ายด้วย "_" เพื่อไม่ให้ Client เรียกผ่าน google.script.run ได้
 *  - ฟังก์ชันที่ Client เรียกได้: doGet, setupSystem และ api* เท่านั้น
 * ============================================================================
 */

/* ============================== ค่าคงที่ระบบ ============================== */
const APP = Object.freeze({
  NAME: 'ระบบครัวเรือนและประชากร เทศบาลตำบลบึงโขงหลง',
  SHORT_NAME: 'BKLSM Household Care',
  TZ: 'Asia/Bangkok',
  SESSION_IDLE_SEC: 2 * 60 * 60,          // หมดอายุเมื่อไม่ใช้งาน 2 ชั่วโมง
  SESSION_MAX_MS: 12 * 60 * 60 * 1000,    // อายุสูงสุดของ Session 12 ชั่วโมง
  MAX_LOGIN_FAIL: 5,                      // จำนวนครั้งที่ผิดได้
  LOGIN_LOCK_SEC: 15 * 60,                // ล็อก 15 นาที
  MAX_IMAGE_BYTES: 6 * 1024 * 1024,
  PW_ITER: 300,
  ROLES: ['admin', 'executive', 'officer'],
  FU_STATUS: ['รอดำเนินการ', 'กำลังดำเนินการ', 'นัดหมายติดตาม', 'ช่วยเหลือเรียบร้อย', 'ติดตามต่อเนื่อง'],
  FU_DONE: 'ช่วยเหลือเรียบร้อย'
});

const SCHEMA = Object.freeze({
  Settings: ['Key', 'Value', 'UpdatedAt', 'UpdatedBy'],
  Users: ['UserId', 'Username', 'PasswordHash', 'Salt', 'DisplayName', 'Email', 'Role', 'OfficerId', 'CommunityIds', 'Active', 'LastLoginAt', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  Officers: ['OfficerId', 'Prefix', 'FirstName', 'LastName', 'Position', 'Department', 'Phone', 'Email', 'Active', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  Communities: ['CommunityId', 'Zone', 'Moo', 'Name', 'DisplayName', 'FiscalYear', 'ResponsibleOfficerId', 'Active', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  Households: ['HouseholdId', 'HouseCode', 'HouseNo', 'HeadPrefix', 'HeadFirstName', 'HeadLastName', 'HeadCitizenId', 'PhotoId', 'CommunityId', 'FiscalYear', 'OfficerId',
    'ContactName', 'ContactRelation', 'HeadOccupation', 'Phone', 'Address', 'MemberCount', 'VulnerableTags',
    'Latitude', 'Longitude', 'GpsAccuracy', 'LocationSource', 'LocationUpdatedAt', 'LocationUpdatedBy',
    'VisitStatus', 'LastVisitDate', 'Note', 'Status', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  Residents: ['ResidentId', 'HouseholdId', 'HouseNo', 'CommunityId', 'CitizenId', 'Prefix', 'FirstName', 'LastName', 'Gender', 'BirthDate',
    'RelationToHead', 'Occupation', 'MonthlyIncome', 'Education', 'HealthStatus', 'WelfareRights', 'Phone', 'Note',
    'Status', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  HomeVisits: ['VisitId', 'HouseholdId', 'FiscalYear', 'SurveyRound', 'VisitDate', 'VisitTime', 'OfficerId', 'VisitorName', 'InformantName', 'InformantRelation',
    'FamilyData', 'HousingData', 'WelfareData', 'HealthNote', 'NeedsNote', 'Observation', 'Strengths', 'Problems', 'HelpPlan',
    'Result', 'FollowUpDate', 'FollowUpOwner', 'Latitude', 'Longitude', 'GpsAccuracy', 'LocationSource', 'PlanItemId',
    'Status', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  Photos: ['PhotoId', 'FileId', 'FileName', 'MimeType', 'Size', 'Kind', 'HouseholdId', 'VisitId', 'FollowUpId', 'CommunityId', 'FiscalYear', 'Caption', 'Status', 'UploadedAt', 'UploadedBy', 'UpdatedAt'],
  VisitPlans: ['PlanId', 'Title', 'PlanDate', 'PlanTime', 'OfficerId', 'StartType', 'Note', 'Status', 'FiscalYear', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  VisitPlanItems: ['ItemId', 'PlanId', 'HouseholdId', 'Seq', 'ItemStatus', 'VisitId', 'CreatedAt', 'UpdatedAt'],
  FollowUps: ['FollowUpId', 'HouseholdId', 'VisitId', 'Problem', 'HelpType', 'Owner', 'Approach', 'NextDate', 'Status', 'Logs', 'FiscalYear', 'CreatedAt', 'UpdatedAt', 'CreatedBy', 'UpdatedBy'],
  AuditLogs: ['LogId', 'Timestamp', 'Username', 'Role', 'Action', 'Entity', 'EntityId', 'Detail', 'Result']
});
const NUMERIC_COLS = ['Latitude', 'Longitude', 'GpsAccuracy', 'MemberCount', 'MonthlyIncome', 'Seq', 'Size'];

/* ============================== Web App ============================== */
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('ระบบครัวเรือนและประชากร | เทศบาลตำบลบึงโขงหลง')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/**
 * สร้าง/ตรวจสอบ Sheet และหัวตาราง (เรียกซ้ำได้ ไม่ลบ ไม่เขียนทับข้อมูลเดิม)
 * เรียกใช้จาก Apps Script Editor โดยเจ้าของโปรเจกต์
 */
function setupSystem() {
  let active = '', effective = '';
  try { active = Session.getActiveUser().getEmail(); } catch (e) { }
  try { effective = Session.getEffectiveUser().getEmail(); } catch (e) { }
  if (!active || !effective || active !== effective) {
    throw new Error('setupSystem() อนุญาตเฉพาะเจ้าของโปรเจกต์ผ่าน Apps Script Editor หรือผู้ดูแลระบบผ่านหน้าตั้งค่า');
  }
  const r = setup_();
  Logger.log(JSON.stringify(r, null, 2));
  return r;
}

/* ============================== Core helpers ============================== */
let SS_ = null;
const MEMO_ = {};
const HEAD_ = {};

function appErr_(msg, code) { const e = new Error(msg); e.isApp = true; e.code = code || 'ERR'; return e; }

function handle_(fn) {
  try {
    const data = fn();
    return { ok: true, data: data === undefined ? null : data };
  } catch (e) {
    if (e && e.isApp) return { ok: false, code: e.code, error: e.message };
    console.error(e && e.stack ? e.stack : e);
    return { ok: false, code: 'SERVER', error: 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง' };
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw appErr_('ระบบกำลังบันทึกข้อมูลจากผู้ใช้อื่น กรุณาลองใหม่อีกครั้ง', 'BUSY');
  try { return fn(); } finally { lock.releaseLock(); }
}

function ss_() { if (!SS_) SS_ = SpreadsheetApp.openById(SHEET_ID); return SS_; }
function sheet_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) throw appErr_('ฐานข้อมูลยังไม่พร้อมใช้งาน กรุณาให้ผู้ดูแลระบบรัน setupSystem()', 'SETUP');
  return sh;
}
function headers_(name) {
  if (HEAD_[name]) return HEAD_[name];
  const sh = sheet_(name);
  const lastCol = Math.max(sh.getLastColumn(), 1);
  HEAD_[name] = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  return HEAD_[name];
}
function table_(name) {
  if (MEMO_[name]) return MEMO_[name];
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const headers = (values.shift() || []).map(String);
  HEAD_[name] = headers;
  const key = headers[0];
  const rows = [];
  values.forEach(function (r, i) {
    if (r[0] === '' || r[0] === null) return;
    const o = { _row: i + 2 };
    headers.forEach(function (h, j) { if (h) o[h] = cellOut_(r[j]); });
    rows.push(o);
  });
  MEMO_[name] = { headers: headers, rows: rows, sh: sh, key: key };
  return MEMO_[name];
}
function rows_(name) { return table_(name).rows; }
function cellOut_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, APP.TZ, "yyyy-MM-dd'T'HH:mm:ss");
  return v;
}
function cellIn_(h, v) {
  if (v === null || v === undefined) return '';
  if (NUMERIC_COLS.indexOf(h) >= 0) { if (v === '') return ''; const n = Number(v); return isFinite(n) ? n : ''; }
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // ป้องกัน Formula Injection
  return s;
}
function clean_(o) { const c = {}; Object.keys(o).forEach(function (k) { if (k.charAt(0) !== '_') c[k] = o[k]; }); return c; }
function findBy_(name, key, val) {
  const v = String(val);
  return rows_(name).find(function (r) { return String(r[key]) === v; }) || null;
}
function insert_(name, objs) {
  objs = Array.isArray(objs) ? objs : [objs];
  if (!objs.length) return;
  const sh = sheet_(name);
  const headers = headers_(name);
  const data = objs.map(function (o) { return headers.map(function (h) { return cellIn_(h, o[h]); }); });
  const start = sh.getLastRow() + 1;
  sh.getRange(start, 1, data.length, headers.length).setValues(data);
  if (MEMO_[name]) {
    objs.forEach(function (o, i) {
      const r = { _row: start + i };
      headers.forEach(function (h) { r[h] = o[h] === undefined ? '' : o[h]; });
      MEMO_[name].rows.push(r);
    });
  }
}
function update_(name, obj) {
  if (!obj || !obj._row) throw appErr_('ไม่พบแถวข้อมูลที่ต้องการแก้ไข');
  const headers = headers_(name);
  sheet_(name).getRange(obj._row, 1, 1, headers.length).setValues([headers.map(function (h) { return cellIn_(h, obj[h]); })]);
}
function updateMany_(name, objs) {
  if (!objs.length) return;
  if (objs.length <= 15) { objs.forEach(function (o) { update_(name, o); }); return; }
  const t = table_(name);
  const sh = t.sh;
  const lastRow = sh.getLastRow();
  const values = sh.getRange(2, 1, lastRow - 1, t.headers.length).getValues();
  objs.forEach(function (o) { values[o._row - 2] = t.headers.map(function (h) { return cellIn_(h, o[h]); }); });
  sh.getRange(2, 1, values.length, t.headers.length).setValues(values);
}

function str_(v, max, required, label) {
  let s = (v === null || v === undefined) ? '' : String(v);
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (max && s.length > max) s = s.slice(0, max);
  if (required && !s) throw appErr_('กรุณากรอก' + (label || 'ข้อมูลที่จำเป็น'));
  return s;
}
function id_(v, label) {
  const s = String(v === undefined || v === null ? '' : v);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(s)) throw appErr_('รหัสอ้างอิงไม่ถูกต้อง' + (label ? ' (' + label + ')' : ''));
  return s;
}
function optId_(v) { return (v === undefined || v === null || v === '') ? '' : id_(v); }
function date_(v, required, label) {
  const s = String(v || '').slice(0, 10);
  if (!s) { if (required) throw appErr_('กรุณาระบุ' + (label || 'วันที่')); return ''; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(new Date(s + 'T00:00:00').getTime())) throw appErr_((label || 'วันที่') + 'ไม่ถูกต้อง');
  return s;
}
function time_(v) { const s = String(v || ''); return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : ''; }
function enum_(v, list, def) { return list.indexOf(v) >= 0 ? v : def; }
function bool_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function int_(v, min, max, def) { const n = parseInt(v, 10); if (!isFinite(n)) return def; return Math.min(max, Math.max(min, n)); }
function numVal_(v, min, max, def) { if (v === '' || v === null || v === undefined) return def; const n = Number(v); if (!isFinite(n)) return def; return Math.min(max, Math.max(min, n)); }
function loc_(l) {
  if (!l || typeof l !== 'object') throw appErr_('ไม่พบข้อมูลพิกัด');
  const lat = Number(l.lat), lng = Number(l.lng);
  if (l.lat === '' || l.lng === '' || !isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) throw appErr_('พิกัด Latitude/Longitude ไม่ถูกต้อง');
  if (lat === 0 && lng === 0) throw appErr_('พิกัด 0,0 ไม่ถูกต้อง');
  let acc = (l.accuracy === '' || l.accuracy === null || l.accuracy === undefined) ? '' : Number(l.accuracy);
  if (acc !== '' && (!isFinite(acc) || acc < 0)) acc = '';
  if (acc !== '') acc = Math.round(acc * 10) / 10;
  return { lat: Math.round(lat * 1e7) / 1e7, lng: Math.round(lng * 1e7) / 1e7, accuracy: acc, source: enum_(l.source, ['map', 'gps', 'manual', 'import', 'drag'], 'manual') };
}
function hasLoc_(o) {
  const a = Number(o.Latitude), b = Number(o.Longitude);
  return o.Latitude !== '' && o.Longitude !== '' && isFinite(a) && isFinite(b) && !(a === 0 && b === 0);
}
function json_(v, maxLen) {
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    Object.keys(v).slice(0, 60).forEach(function (k) {
      if (!/^[A-Za-z0-9_]{1,40}$/.test(k)) return;
      const x = v[k];
      if (Array.isArray(x)) out[k] = x.slice(0, 30).map(function (y) { return str_(y, 200); });
      else out[k] = str_(x, 1500);
    });
  }
  const s = JSON.stringify(out);
  if (s.length > (maxLen || 30000)) throw appErr_('ข้อมูลยาวเกินกำหนด');
  return s;
}
function parseJson_(s, def) { try { return s ? JSON.parse(s) : def; } catch (e) { return def; } }
function newId_(p) { return p + '-' + Utilities.formatDate(new Date(), APP.TZ, 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }
function now_() { return Utilities.formatDate(new Date(), APP.TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function today_() { return Utilities.formatDate(new Date(), APP.TZ, 'yyyy-MM-dd'); }
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function sha_(s) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)); }
function safeEq_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function hashPw_(pw, salt) { let h = salt + '|' + pw; for (let i = 0; i < APP.PW_ITER; i++) h = sha_(h + '|' + salt); return h; }
function randToken_() {
  const raw = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random();
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw)).replace(/=+$/, '') + Utilities.getUuid().replace(/-/g, '');
}
function fiscalDefault_() {
  const d = new Date();
  const m = Number(Utilities.formatDate(d, APP.TZ, 'M'));
  const y = Number(Utilities.formatDate(d, APP.TZ, 'yyyy')) + 543;
  // ปีงบประมาณไทยเริ่ม 1 ตุลาคม
  return { year: String(m >= 10 ? y + 1 : y), round: (m >= 10 || m <= 3) ? '1' : '2' };
}
function appUrl_() {
  if (/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)$/.test(WEB_APP_URL)) return WEB_APP_URL;
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/* ============================== Setup ============================== */
const DEFAULT_ZONES_ = [
  { zone: 'เขตตำบลบึงโขงหลง', villages: ['หมู่ 1 บ้านบึงโขงหลง', 'หมู่ 2 บ้านโนนสว่าง', 'หมู่ 3 บ้านดอนกลาง', 'หมู่ 4 บ้านหนองสิม', 'หมู่ 5 บ้านโนนหนามแท่ง', 'หมู่ 6 บ้านบึงเจริญ', 'หมู่ 7 บ้านดงบัง', 'หมู่ 8 บ้านหนองหิ้ง', 'หมู่ 9 บ้านสุขสำราญ', 'หมู่ 10 บ้านคำสมบูรณ์', 'หมู่ 11 บ้านบึงโขงหลงเหนือ', 'หมู่ 12 บ้านใหม่พัฒนา'] },
  { zone: 'เขตตำบลโพธิ์หมากแข้ง', villages: ['หมู่ 1 บ้านโพธิ์หมากแข้ง', 'หมู่ 2 บ้านดอนเสียด', 'หมู่ 3 บ้านโนนสมบูรณ์', 'หมู่ 4 บ้านคำไผ่', 'หมู่ 5 บ้านดงสว่าง'] }
];

function setup_() {
  return withLock_(function () {
    const ss = ss_();
    const created = [], updated = [];
    Object.keys(SCHEMA).forEach(function (name) {
      const headers = SCHEMA[name];
      let sh = ss.getSheetByName(name);
      if (!sh) { sh = ss.insertSheet(name); created.push(name); }
      const lastCol = sh.getLastColumn();
      const existing = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
      const nonEmpty = existing.filter(String);
      if (!nonEmpty.length) {
        sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      } else {
        const missing = headers.filter(function (h) { return existing.indexOf(h) < 0; });
        if (missing.length) {
          sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
          updated.push(name + ' (+' + missing.join(', ') + ')');
        }
      }
      const cols = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
      sh.getRange(1, 1, 1, cols.length).setFontWeight('bold').setBackground('#14306b').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      const maxRows = sh.getMaxRows();
      if (maxRows > 1) {
        cols.forEach(function (h, i) {
          sh.getRange(2, i + 1, maxRows - 1, 1).setNumberFormat(NUMERIC_COLS.indexOf(h) >= 0 ? '0.########' : '@');
        });
      }
      delete HEAD_[name]; delete MEMO_[name];
    });
    const fc = fiscalDefault_();
    const defaults = {
      officeName: 'เทศบาลตำบลบึงโขงหลง',
      officeAddress: 'อำเภอบึงโขงหลง จังหวัดบึงกาฬ 38220',
      officePhone: '',
      officeLogo: '',
      fiscalYear: fc.year,
      surveyRound: fc.round,
      defaultZoom: '15',
      defaultMapType: 'street',
      mapCenterMode: 'office',
      mapCenterLat: '',
      mapCenterLng: '',
      zones: JSON.stringify(DEFAULT_ZONES_),
      reportHeader: 'รายงานระบบข้อมูลครัวเรือนและประชากร',
      reportSigner1: 'เจ้าหน้าที่ผู้รับผิดชอบ',
      reportSigner1Name: '',
      reportSigner2: 'นายกเทศมนตรีตำบลบึงโขงหลง',
      reportSigner2Name: '',
      googleAuthOnly: 'FALSE',
      lowAccuracyMeters: '50',
      officeLat: '17.9612',
      officeLng: '104.0538',
      officeAccuracy: '',
      officeLocationSource: 'manual',
      officeLocationUpdatedAt: '',
      officeLocationUpdatedBy: ''
    };
    const have = {};
    rows_('Settings').forEach(function (r) { have[r.Key] = true; });
    const add = Object.keys(defaults).filter(function (k) { return !have[k]; })
      .map(function (k) { return { Key: k, Value: defaults[k], UpdatedAt: now_(), UpdatedBy: 'setup' }; });
    if (add.length) insert_('Settings', add);
    CacheService.getScriptCache().remove('bkl_settings');
    let driveOk = true, driveName = '';
    try { driveName = DriveApp.getFolderById(FOLDER_ID).getName(); } catch (e) { driveOk = false; }
    return { created: created, updated: updated, settingsAdded: add.length, driveOk: driveOk, driveFolder: driveName, at: now_() };
  });
}

/* ============================== Settings ============================== */
const SETTING_RULES_ = {
  officeName: { max: 200 }, officeAddress: { max: 500 }, officePhone: { max: 50 },
  officeLogo: { type: 'logo' },
  fiscalYear: { type: 'year' }, surveyRound: { type: 'enum', list: ['1', '2', '3'] },
  defaultZoom: { type: 'int', min: 3, max: 20 },
  defaultMapType: { type: 'enum', list: ['street', 'satellite', 'hybrid'] },
  mapCenterMode: { type: 'enum', list: ['office', 'custom'] },
  mapCenterLat: { type: 'coord', min: -90, max: 90 }, mapCenterLng: { type: 'coord', min: -180, max: 180 },
  zones: { type: 'zones' },
  reportHeader: { max: 300 }, reportSigner1: { max: 100 }, reportSigner1Name: { max: 100 },
  reportSigner2: { max: 100 }, reportSigner2Name: { max: 100 },
  googleAuthOnly: { type: 'bool' }, lowAccuracyMeters: { type: 'int', min: 5, max: 5000 }
};

function getSettings_() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('bkl_settings');
  if (c) return JSON.parse(c);
  const o = {};
  rows_('Settings').forEach(function (r) { o[String(r.Key)] = r.Value === null ? '' : String(r.Value); });
  try { cache.put('bkl_settings', JSON.stringify(o), 300); } catch (e) { }
  return o;
}
function putSettings_(obj, by) {
  const t = table_('Settings');
  const map = {};
  t.rows.forEach(function (r) { map[r.Key] = r; });
  const ins = [];
  Object.keys(obj).forEach(function (k) {
    if (map[k]) { map[k].Value = obj[k]; map[k].UpdatedAt = now_(); map[k].UpdatedBy = by; update_('Settings', map[k]); }
    else ins.push({ Key: k, Value: obj[k], UpdatedAt: now_(), UpdatedBy: by });
  });
  if (ins.length) insert_('Settings', ins);
  CacheService.getScriptCache().remove('bkl_settings');
}
function validateSetting_(k, v) {
  const r = SETTING_RULES_[k];
  if (!r) return undefined;
  switch (r.type) {
    case 'logo': {
      const s = String(v || '');
      if (!s) return '';
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) throw appErr_('ไฟล์โลโก้ไม่ถูกต้อง');
      if (s.length > 48000) throw appErr_('ไฟล์โลโก้มีขนาดใหญ่เกินไป');
      return s;
    }
    case 'year': { const s = String(v || ''); if (!/^25\d{2}$/.test(s)) throw appErr_('ปีงบประมาณต้องเป็น พ.ศ. 4 หลัก'); return s; }
    case 'enum': return enum_(String(v), r.list, r.list[0]);
    case 'int': return String(int_(v, r.min, r.max, r.min));
    case 'bool': return bool_(v) ? 'TRUE' : 'FALSE';
    case 'coord': { if (v === '' || v === null || v === undefined) return ''; const n = Number(v); if (!isFinite(n) || n < r.min || n > r.max) throw appErr_('พิกัดไม่ถูกต้อง'); return String(n); }
    case 'zones': {
      const arr = Array.isArray(v) ? v : parseJson_(v, null);
      if (!Array.isArray(arr)) throw appErr_('รูปแบบเขต/หมู่บ้านไม่ถูกต้อง');
      const out = arr.slice(0, 30).map(function (x) {
        return { zone: str_(x.zone, 80, true, 'ชื่อเขต/ตำบล'), villages: (Array.isArray(x.villages) ? x.villages : []).slice(0, 40).map(function (g) { return str_(g, 80); }).filter(String) };
      });
      return JSON.stringify(out);
    }
    default: return str_(v, r.max || 300);
  }
}

/* ============================== Session & Auth ============================== */
function sessionKey_(token) { return 'bkl_ses_' + sha_(token); }

function createSession_(u) {
  const token = randToken_();
  const s = {
    uid: u.uid, role: u.role, username: u.username, name: u.name,
    officerId: u.officerId || '', communityIds: u.communityIds || [], created: Date.now()
  };
  CacheService.getScriptCache().put(sessionKey_(token), JSON.stringify(s), APP.SESSION_IDLE_SEC);
  return token;
}

function auth_(token, roles) {
  if (typeof token !== 'string' || token.length < 40 || token.length > 200 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw appErr_('กรุณาเข้าสู่ระบบ', 'AUTH');
  }
  const cache = CacheService.getScriptCache();
  const key = sessionKey_(token);
  const raw = cache.get(key);
  if (!raw) throw appErr_('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่', 'AUTH');
  const s = JSON.parse(raw);
  if (Date.now() - s.created > APP.SESSION_MAX_MS) { cache.remove(key); throw appErr_('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่', 'AUTH'); }
  if (s.role !== 'admin' || s.uid !== 'ADMIN') {
    const u = userById_(s.uid);
    if (!u || !bool_(u.Active)) { cache.remove(key); throw appErr_('บัญชีถูกระงับหรือไม่พบผู้ใช้งาน', 'AUTH'); }
    s.role = enum_(u.Role, APP.ROLES, 'officer');
    s.officerId = String(u.OfficerId || '');
    s.communityIds = String(u.CommunityIds || '').split(',').map(function (x) { return x.trim(); }).filter(String);
    s.name = String(u.DisplayName || u.Username);
  }
  cache.put(key, JSON.stringify(s), APP.SESSION_IDLE_SEC);
  if (roles && roles.indexOf(s.role) < 0) throw appErr_('คุณไม่มีสิทธิ์ดำเนินการนี้', 'FORBIDDEN');
  return s;
}
function userById_(uid) {
  if (!uid) return null;
  const cache = CacheService.getScriptCache();
  const ck = 'bkl_u_' + uid;
  const c = cache.get(ck);
  if (c) return JSON.parse(c);
  const u = findBy_('Users', 'UserId', uid);
  if (!u) return null;
  const lite = { UserId: u.UserId, Username: u.Username, DisplayName: u.DisplayName, Role: u.Role, OfficerId: u.OfficerId, CommunityIds: u.CommunityIds, Active: u.Active };
  cache.put(ck, JSON.stringify(lite), 60);
  return lite;
}
function publicUser_(s) { return { name: s.name, role: s.role, username: s.username, officerId: s.officerId }; }

function failKey_(username) { return 'bkl_fail_' + sha_(String(username).toLowerCase()); }

function apiGetPublicInfo() {
  return handle_(function () {
    let st = {};
    try { st = getSettings_(); } catch (e) { st = {}; }
    return {
      appName: APP.NAME,
      officeName: st.officeName || 'เทศบาลตำบลบึงโขงหลง',
      officeLogo: st.officeLogo || '',
      googleAuthOnly: bool_(st.googleAuthOnly),
      appUrl: appUrl_()
    };
  });
}

function apiLogin(username, password) {
  return handle_(function () {
    username = str_(username, 64);
    password = (password === null || password === undefined) ? '' : String(password).slice(0, 128);
    if (!username || !password) throw appErr_('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
    const cache = CacheService.getScriptCache();
    const fk = failKey_(username);
    const fails = Number(cache.get(fk) || 0);
    if (fails >= APP.MAX_LOGIN_FAIL) {
      audit_({ username: username, role: '' }, 'LOGIN_LOCKED', 'Auth', '', 'บัญชีถูกล็อกชั่วคราว', 'denied');
      throw appErr_('เข้าสู่ระบบผิดพลาดเกินกำหนด กรุณารอ 15 นาทีแล้วลองใหม่', 'LOCKED');
    }
    let user = null;
    if (safeEq_(username, ADMIN_USER) && safeEq_(password, ADMIN_PASSWORD)) {
      user = { uid: 'ADMIN', role: 'admin', username: ADMIN_USER, name: 'ผู้ดูแลระบบเทศบาล' };
      try { sheet_('Households'); sheet_('Residents'); } catch (e) { if (e.code === 'SETUP') setup_(); else throw e; }
    } else {
      let st = {};
      try { st = getSettings_(); } catch (e) { }
      const lower = username.toLowerCase();
      const u = rows_('Users').find(function (r) { return String(r.Username).toLowerCase() === lower; });
      if (u && bool_(u.Active) && u.Salt && safeEq_(hashPw_(password, u.Salt), u.PasswordHash)) {
        if (bool_(st.googleAuthOnly)) throw appErr_('ระบบกำหนดให้เข้าสู่ระบบด้วยบัญชี Google ของหน่วยงานเท่านั้น', 'GOOGLE_ONLY');
        user = {
          uid: u.UserId, role: enum_(u.Role, APP.ROLES, 'officer'), username: u.Username, name: u.DisplayName || u.Username,
          officerId: u.OfficerId || '', communityIds: String(u.CommunityIds || '').split(',').filter(String)
        };
        u.LastLoginAt = now_(); update_('Users', u);
      }
    }
    if (!user) {
      cache.put(fk, String(fails + 1), APP.LOGIN_LOCK_SEC);
      audit_({ username: username, role: '' }, 'LOGIN_FAIL', 'Auth', '', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'failed');
      Utilities.sleep(700);
      const left = APP.MAX_LOGIN_FAIL - fails - 1;
      throw appErr_('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' + (left > 0 ? ' (เหลืออีก ' + left + ' ครั้ง)' : ' บัญชีถูกล็อกชั่วคราว 15 นาที'), 'LOGIN');
    }
    cache.remove(fk);
    const token = createSession_(user);
    audit_({ username: user.username, role: user.role }, 'LOGIN', 'Auth', user.uid, 'เข้าสู่ระบบด้วยชื่อผู้ใช้', 'success');
    return { token: token, user: { name: user.name, role: user.role, username: user.username, officerId: user.officerId || '' }, idleMinutes: APP.SESSION_IDLE_SEC / 60 };
  });
}

function apiLoginGoogle() {
  return handle_(function () {
    let email = '', owner = '';
    try { email = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { }
    try { owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { }
    if (!email) throw appErr_('ไม่สามารถยืนยันตัวตนด้วยบัญชี Google ได้ (บัญชีอาจอยู่นอกโดเมน หรือยังไม่ได้ลงชื่อเข้าใช้ Google)', 'GOOGLE');
    let user = null;
    if (owner && email === owner) {
      user = { uid: 'ADMIN', role: 'admin', username: ADMIN_USER, name: 'ผู้ดูแลระบบ (' + email + ')' };
    } else {
      const u = rows_('Users').find(function (r) { return String(r.Email).toLowerCase() === email; });
      if (!u || !bool_(u.Active)) {
        audit_({ username: email, role: '' }, 'LOGIN_FAIL', 'Auth', '', 'บัญชี Google ไม่ได้รับอนุญาต', 'denied');
        throw appErr_('บัญชี Google นี้ยังไม่ได้รับอนุญาตให้ใช้งานระบบ กรุณาติดต่อผู้ดูแลระบบ', 'GOOGLE');
      }
      user = { uid: u.UserId, role: enum_(u.Role, APP.ROLES, 'officer'), username: u.Username, name: u.DisplayName || u.Username, officerId: u.OfficerId || '', communityIds: String(u.CommunityIds || '').split(',').filter(String) };
      u.LastLoginAt = now_(); update_('Users', u);
    }
    const token = createSession_(user);
    audit_({ username: user.username, role: user.role }, 'LOGIN', 'Auth', user.uid, 'เข้าสู่ระบบด้วยบัญชี Google', 'success');
    return { token: token, user: { name: user.name, role: user.role, username: user.username, officerId: user.officerId || '' }, idleMinutes: APP.SESSION_IDLE_SEC / 60 };
  });
}

function apiLogout(token) {
  return handle_(function () {
    if (typeof token === 'string' && token.length >= 40 && token.length <= 200) {
      const cache = CacheService.getScriptCache();
      const raw = cache.get(sessionKey_(token));
      if (raw) { const s = JSON.parse(raw); audit_(s, 'LOGOUT', 'Auth', s.uid, 'ออกจากระบบ', 'success'); }
      cache.remove(sessionKey_(token));
    }
    return true;
  });
}

/* ============================== Scope / Authorization ============================== */
function scope_(s) {
  if (s._scope) return s._scope;
  if (s.role !== 'officer') { s._scope = { all: true }; return s._scope; }
  const com = {};
  (s.communityIds || []).forEach(function (c) { com[c] = true; });
  if (s.officerId) rows_('Communities').forEach(function (c) { if (String(c.ResponsibleOfficerId) === s.officerId && bool_(c.Active)) com[c.CommunityId] = true; });
  s._scope = { all: false, com: com, officerId: s.officerId };
  return s._scope;
}
function inScope_(s, hh) {
  const sc = scope_(s);
  if (sc.all) return true;
  return (!!sc.officerId && String(hh.OfficerId) === sc.officerId) || !!sc.com[hh.CommunityId];
}
function canWrite_(s) { if (s.role === 'executive') throw appErr_('ผู้บริหารมีสิทธิ์ดูข้อมูลเท่านั้น', 'FORBIDDEN'); }
function householdsScoped_(s) { return rows_('Households').filter(function (hh) { return hh.Status !== 'archived' && inScope_(s, hh); }); }
function householdFor_(s, id, write) {
  id_(id, 'ครัวเรือน');
  const hh = findBy_('Households', 'HouseholdId', id);
  if (!hh || hh.Status === 'archived') throw appErr_('ไม่พบข้อมูลครัวเรือน', 'NOTFOUND');
  if (!inScope_(s, hh)) throw appErr_('คุณไม่มีสิทธิ์เข้าถึงข้อมูลครัวเรือนนี้', 'FORBIDDEN');
  if (write) canWrite_(s);
  return hh;
}
function communityAllowed_(s, communityId) {
  if (s.role === 'admin') return true;
  const sc = scope_(s);
  return !!sc.com[communityId];
}
function residentsScoped_(s) {
  const allowed = {};
  householdsScoped_(s).forEach(function (hh) { allowed[hh.HouseholdId] = true; });
  return rows_('Residents').filter(function (r) { return r.Status !== 'archived' && allowed[r.HouseholdId]; }).map(clean_);
}

/* ============================== Status / Stats ============================== */
function enrich_(list, settings) {
  const year = String(settings.fiscalYear || '');
  const byHH = {};
  rows_('HomeVisits').forEach(function (v) {
    if (v.Status === 'void') return;
    const x = byHH[v.HouseholdId] || (byHH[v.HouseholdId] = { count: 0, yearCount: 0, last: '', lastId: '' });
    x.count++;
    if (!year || String(v.FiscalYear) === year) x.yearCount++;
    const d = String(v.VisitDate) + 'T' + String(v.VisitTime || '00:00');
    if (d > x.last) { x.last = d; x.lastId = v.VisitId; }
  });
  const resCount = {};
  rows_('Residents').forEach(function (r) {
    if (r.Status === 'archived') return;
    resCount[r.HouseholdId] = (resCount[r.HouseholdId] || 0) + 1;
  });
  const openFU = {};
  rows_('FollowUps').forEach(function (f) { if (f.Status !== APP.FU_DONE) openFU[f.HouseholdId] = (openFU[f.HouseholdId] || 0) + 1; });
  const plans = {};
  rows_('VisitPlans').forEach(function (p) { if (p.Status === 'planned' || p.Status === 'in_progress') plans[p.PlanId] = p; });
  const sched = {};
  rows_('VisitPlanItems').forEach(function (it) {
    const p = plans[it.PlanId];
    if (p && it.ItemStatus === 'pending') { if (!sched[it.HouseholdId] || String(p.PlanDate) < sched[it.HouseholdId]) sched[it.HouseholdId] = String(p.PlanDate); }
  });
  return list.map(function (hh) {
    const o = clean_(hh);
    const v = byHH[hh.HouseholdId] || { count: 0, yearCount: 0, last: '', lastId: '' };
    o.visitCount = v.count;
    o.yearVisitCount = v.yearCount;
    o.lastVisitDate = v.last ? v.last.slice(0, 10) : '';
    o.lastVisitId = v.lastId;
    o.residentCount = resCount[hh.HouseholdId] || 0;
    o.openFollowUps = openFU[hh.HouseholdId] || 0;
    o.scheduledDate = sched[hh.HouseholdId] || '';
    o.visitStatus = o.openFollowUps ? 'followup' : (v.yearCount ? 'visited' : (o.scheduledDate ? 'scheduled' : 'pending'));
    o.hasLocation = hasLoc_(hh);
    return o;
  });
}
function stats_(list, residents) {
  const s = { total: list.length, totalResidents: (residents || []).length, pinned: 0, unpinned: 0, visited: 0, pending: 0, scheduled: 0, followup: 0, successPct: 0 };
  list.forEach(function (x) {
    if (x.hasLocation) s.pinned++; else s.unpinned++;
    if (x.yearVisitCount > 0) s.visited++;
    if (x.visitStatus === 'pending') s.pending++;
    if (x.visitStatus === 'scheduled') s.scheduled++;
    if (x.visitStatus === 'followup') s.followup++;
  });
  s.successPct = s.total ? Math.round(s.visited / s.total * 1000) / 10 : 0;
  return s;
}
function syncHouseholdStatus_(householdIds, settings) {
  const ids = {};
  householdIds.forEach(function (i) { ids[i] = true; });
  const list = rows_('Households').filter(function (hh) { return ids[hh.HouseholdId]; });
  const en = enrich_(list, settings);
  const changed = [];
  en.forEach(function (e, i) {
    const hh = list[i];
    if (hh.VisitStatus !== e.visitStatus || String(hh.LastVisitDate) !== e.lastVisitDate || (e.residentCount > 0 && Number(hh.MemberCount || 0) !== e.residentCount)) {
      hh.VisitStatus = e.visitStatus; hh.LastVisitDate = e.lastVisitDate;
      if (e.residentCount > 0) hh.MemberCount = e.residentCount;
      changed.push(hh);
    }
  });
  updateMany_('Households', changed);
}

/* ============================== Bootstrap ============================== */
function plansScoped_(s) {
  const items = {};
  rows_('VisitPlanItems').forEach(function (it) {
    if (it.ItemStatus === 'removed') return;
    (items[it.PlanId] = items[it.PlanId] || []).push({ ItemId: it.ItemId, HouseholdId: it.HouseholdId, Seq: Number(it.Seq) || 0, ItemStatus: it.ItemStatus, VisitId: it.VisitId });
  });
  return rows_('VisitPlans').filter(function (p) {
    return s.role !== 'officer' || String(p.OfficerId) === s.officerId || String(p.CreatedBy) === s.username;
  }).map(function (p) {
    const o = clean_(p);
    o.items = (items[p.PlanId] || []).sort(function (a, b) { return a.Seq - b.Seq; });
    return o;
  });
}
function followUpsScoped_(s) {
  const allowed = {};
  householdsScoped_(s).forEach(function (hh) { allowed[hh.HouseholdId] = true; });
  return rows_('FollowUps').filter(function (f) { return allowed[f.HouseholdId]; }).map(function (f) {
    const o = clean_(f); o.Logs = parseJson_(f.Logs, []); return o;
  });
}
function officersLite_() {
  return rows_('Officers').map(function (t) {
    return { OfficerId: t.OfficerId, Prefix: t.Prefix, FirstName: t.FirstName, LastName: t.LastName, Position: t.Position, Department: t.Department, Phone: t.Phone, Email: t.Email, Active: bool_(t.Active) };
  });
}
function communitiesAll_() { return rows_('Communities').map(function (c) { const o = clean_(c); o.Active = bool_(c.Active); return o; }); }

function apiBootstrap(token) {
  return handle_(function () {
    const s = auth_(token);
    const settings = getSettings_();
    const households = enrich_(householdsScoped_(s), settings);
    const residents = residentsScoped_(s);
    return {
      user: publicUser_(s),
      settings: settings,
      appUrl: appUrl_(),
      households: households,
      residents: residents,
      stats: stats_(households, residents),
      communities: communitiesAll_(),
      officers: officersLite_(),
      plans: plansScoped_(s),
      followUps: followUpsScoped_(s),
      serverTime: now_()
    };
  });
}

/* ============================== Households ============================== */
function apiSaveHousehold(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const settings = getSettings_();
      const houseNo = str_(d.HouseNo, 40, true, 'บ้านเลขที่');
      const code = str_(d.HouseCode, 40) || houseNo;
      const communityId = id_(d.CommunityId, 'ชุมชน/หมู่บ้าน');
      const cm = findBy_('Communities', 'CommunityId', communityId);
      if (!cm) throw appErr_('ไม่พบชุมชน/หมู่บ้านที่เลือก');
      if (!communityAllowed_(s, communityId)) throw appErr_('คุณไม่มีสิทธิ์เพิ่ม/แก้ไขครัวเรือนในชุมชนนี้', 'FORBIDDEN');
      const year = str_(d.FiscalYear || settings.fiscalYear, 4);
      const dup = rows_('Households').find(function (r) {
        return r.Status !== 'archived' && String(r.HouseNo) === houseNo && String(r.CommunityId) === communityId && r.HouseholdId !== d.HouseholdId;
      });
      if (dup) throw appErr_('บ้านเลขที่ ' + houseNo + ' ใน ' + cm.DisplayName + ' มีอยู่แล้วในระบบ', 'DUPLICATE');
      const tags = Array.isArray(d.VulnerableTags) ? d.VulnerableTags.map(function (x) { return str_(x, 60); }).filter(String).join(', ') : str_(d.VulnerableTags, 400);
      const fields = {
        HouseCode: code, HouseNo: houseNo,
        HeadPrefix: str_(d.HeadPrefix, 30), HeadFirstName: str_(d.HeadFirstName, 100, true, 'ชื่อเจ้าบ้าน'), HeadLastName: str_(d.HeadLastName, 100, true, 'นามสกุลเจ้าบ้าน'),
        HeadCitizenId: str_(d.HeadCitizenId, 20).replace(/[^0-9-]/g, ''),
        CommunityId: communityId, FiscalYear: year,
        OfficerId: s.role === 'admin' ? optId_(d.OfficerId || cm.ResponsibleOfficerId) : (s.officerId || String(cm.ResponsibleOfficerId || '')),
        ContactName: str_(d.ContactName, 150), ContactRelation: str_(d.ContactRelation, 50), HeadOccupation: str_(d.HeadOccupation, 100),
        Phone: str_(d.Phone, 30).replace(/[^0-9+\-, ]/g, ''), Address: str_(d.Address, 500),
        MemberCount: d.MemberCount === '' || d.MemberCount === undefined ? 1 : int_(d.MemberCount, 1, 99, 1),
        VulnerableTags: tags, Note: str_(d.Note, 1000)
      };
      let hh;
      if (d.HouseholdId) {
        hh = householdFor_(s, d.HouseholdId, true);
        Object.assign(hh, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        update_('Households', hh);
        audit_(s, 'UPDATE', 'Household', hh.HouseholdId, houseNo, 'success');
      } else {
        hh = Object.assign({ HouseholdId: newId_('HH'), PhotoId: '', Latitude: '', Longitude: '', GpsAccuracy: '', LocationSource: '', LocationUpdatedAt: '', LocationUpdatedBy: '', VisitStatus: 'pending', LastVisitDate: '', Status: 'active', CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username }, fields);
        if (d.location) {
          const l = loc_(d.location);
          Object.assign(hh, { Latitude: l.lat, Longitude: l.lng, GpsAccuracy: l.accuracy, LocationSource: l.source, LocationUpdatedAt: now_(), LocationUpdatedBy: s.username });
        }
        insert_('Households', hh);
        // เพิ่มเจ้าบ้านเข้าทะเบียนประชากรอัตโนมัติ (ถ้าเปิดเลือก)
        if (d.addHeadAsResident !== false) {
          insert_('Residents', {
            ResidentId: newId_('RES'), HouseholdId: hh.HouseholdId, HouseNo: hh.HouseNo, CommunityId: hh.CommunityId,
            CitizenId: hh.HeadCitizenId, Prefix: hh.HeadPrefix, FirstName: hh.HeadFirstName, LastName: hh.HeadLastName,
            Gender: (hh.HeadPrefix === 'นาย' || hh.HeadPrefix === 'เด็กชาย') ? 'ชาย' : ((hh.HeadPrefix === 'นาง' || hh.HeadPrefix === 'นางสาว' || hh.HeadPrefix === 'เด็กหญิง') ? 'หญิง' : ''),
            BirthDate: '', RelationToHead: 'เจ้าบ้าน', Occupation: hh.HeadOccupation, MonthlyIncome: '', Education: '',
            HealthStatus: 'ปกติ', WelfareRights: '', Phone: hh.Phone, Note: '', Status: 'active',
            CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
          });
        }
        audit_(s, 'CREATE', 'Household', hh.HouseholdId, houseNo, 'success');
      }
      return enrich_([hh], settings)[0];
    });
  });
}

function apiDeleteHousehold(token, id) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    return withLock_(function () {
      const hh = householdFor_(s, id, true);
      hh.Status = 'archived'; hh.UpdatedAt = now_(); hh.UpdatedBy = s.username;
      update_('Households', hh);
      audit_(s, 'ARCHIVE', 'Household', hh.HouseholdId, hh.HouseNo, 'success');
      return true;
    });
  });
}

function apiImportHouseholds(token, list) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!Array.isArray(list) || !list.length) throw appErr_('ไม่พบข้อมูลสำหรับนำเข้า');
    if (list.length > 2000) throw appErr_('นำเข้าได้ไม่เกิน 2,000 รายการต่อครั้ง');
    return withLock_(function () {
      const settings = getSettings_();
      const coms = {};
      rows_('Communities').forEach(function (c) {
        if (bool_(c.Active)) {
          coms[c.CommunityId] = c;
          coms['name:' + String(c.DisplayName).replace(/\s/g, '')] = c;
          if (c.Moo) coms['moo:' + String(c.Moo).replace(/\s/g, '')] = c;
        }
      });
      const exists = {};
      rows_('Households').forEach(function (r) { if (r.Status !== 'archived') exists[r.CommunityId + '|' + r.HouseNo] = true; });
      const ins = [], resIns = [], skipped = [];
      list.forEach(function (d, i) {
        try {
          const houseNo = str_(d.HouseNo, 40, true, 'บ้านเลขที่');
          const comKey = String(d.CommunityName || '').replace(/\s/g, '');
          const cm = coms[d.CommunityId] || coms['name:' + comKey] || coms['moo:' + comKey];
          if (!cm) throw appErr_('ไม่พบชุมชน/หมู่บ้าน');
          if (!communityAllowed_(s, cm.CommunityId)) throw appErr_('ไม่มีสิทธิ์ในชุมชนนี้');
          if (exists[cm.CommunityId + '|' + houseNo]) throw appErr_('บ้านเลขที่ซ้ำในชุมชนเดียวกัน');
          const year = str_(d.FiscalYear || settings.fiscalYear, 4);
          const hh = {
            HouseholdId: newId_('HH'), HouseCode: str_(d.HouseCode, 40) || houseNo, HouseNo: houseNo,
            HeadPrefix: str_(d.HeadPrefix, 30), HeadFirstName: str_(d.HeadFirstName, 100, true, 'ชื่อเจ้าบ้าน'), HeadLastName: str_(d.HeadLastName, 100, true, 'นามสกุลเจ้าบ้าน'),
            HeadCitizenId: str_(d.HeadCitizenId, 20).replace(/[^0-9-]/g, ''), PhotoId: '', CommunityId: cm.CommunityId, FiscalYear: year,
            OfficerId: s.role === 'admin' ? String(cm.ResponsibleOfficerId || '') : s.officerId,
            ContactName: str_(d.ContactName, 150), ContactRelation: str_(d.ContactRelation, 50), HeadOccupation: str_(d.HeadOccupation, 100),
            Phone: str_(d.Phone, 30).replace(/[^0-9+\-, ]/g, ''), Address: str_(d.Address, 500),
            MemberCount: d.MemberCount === '' || d.MemberCount === undefined ? 1 : int_(d.MemberCount, 1, 99, 1),
            VulnerableTags: str_(d.VulnerableTags, 400),
            Latitude: '', Longitude: '', GpsAccuracy: '', LocationSource: '', LocationUpdatedAt: '', LocationUpdatedBy: '',
            VisitStatus: 'pending', LastVisitDate: '', Note: str_(d.Note, 1000), Status: 'active',
            CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
          };
          if (d.Latitude !== undefined && d.Latitude !== '' && d.Longitude !== undefined && d.Longitude !== '') {
            const l = loc_({ lat: d.Latitude, lng: d.Longitude, source: 'import' });
            Object.assign(hh, { Latitude: l.lat, Longitude: l.lng, LocationSource: 'import', LocationUpdatedAt: now_(), LocationUpdatedBy: s.username });
          }
          exists[cm.CommunityId + '|' + houseNo] = true;
          ins.push(hh);
          resIns.push({
            ResidentId: newId_('RES'), HouseholdId: hh.HouseholdId, HouseNo: hh.HouseNo, CommunityId: hh.CommunityId,
            CitizenId: hh.HeadCitizenId, Prefix: hh.HeadPrefix, FirstName: hh.HeadFirstName, LastName: hh.HeadLastName,
            Gender: (hh.HeadPrefix === 'นาย' || hh.HeadPrefix === 'เด็กชาย') ? 'ชาย' : ((hh.HeadPrefix === 'นาง' || hh.HeadPrefix === 'นางสาว' || hh.HeadPrefix === 'เด็กหญิง') ? 'หญิง' : ''),
            BirthDate: '', RelationToHead: 'เจ้าบ้าน', Occupation: hh.HeadOccupation, MonthlyIncome: '', Education: '',
            HealthStatus: 'ปกติ', WelfareRights: '', Phone: hh.Phone, Note: '', Status: 'active',
            CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
          });
        } catch (e) { skipped.push({ row: i + 1, code: d && d.HouseNo, reason: e.isApp ? e.message : 'ข้อมูลไม่ถูกต้อง' }); }
      });
      insert_('Households', ins);
      insert_('Residents', resIns);
      audit_(s, 'IMPORT', 'Household', '', 'นำเข้า ' + ins.length + ' ข้าม ' + skipped.length, 'success');
      return { inserted: ins.length, skipped: skipped };
    });
  });
}

/* ============================== Residents (ข้อมูลประชากร) ============================== */
function apiSaveResident(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const hh = householdFor_(s, d.HouseholdId, true);
      const welfare = Array.isArray(d.WelfareRights) ? d.WelfareRights.map(function (x) { return str_(x, 60); }).filter(String).join(', ') : str_(d.WelfareRights, 300);
      const fields = {
        HouseholdId: hh.HouseholdId, HouseNo: hh.HouseNo, CommunityId: hh.CommunityId,
        CitizenId: str_(d.CitizenId, 20).replace(/[^0-9-]/g, ''),
        Prefix: str_(d.Prefix, 30), FirstName: str_(d.FirstName, 100, true, 'ชื่อ'), LastName: str_(d.LastName, 100, true, 'นามสกุล'),
        Gender: enum_(d.Gender, ['ชาย', 'หญิง', 'อื่น ๆ', ''], ''),
        BirthDate: date_(d.BirthDate, false, 'วันเดือนปีเกิด'),
        RelationToHead: str_(d.RelationToHead, 50) || 'สมาชิก',
        Occupation: str_(d.Occupation, 100),
        MonthlyIncome: numVal_(d.MonthlyIncome, 0, 10000000, ''),
        Education: str_(d.Education, 80),
        HealthStatus: str_(d.HealthStatus, 100) || 'ปกติ',
        WelfareRights: welfare,
        Phone: str_(d.Phone, 30).replace(/[^0-9+\-, ]/g, ''),
        Note: str_(d.Note, 500)
      };
      let r;
      if (d.ResidentId) {
        r = findBy_('Residents', 'ResidentId', id_(d.ResidentId));
        if (!r || r.Status === 'archived') throw appErr_('ไม่พบข้อมูลประชากร', 'NOTFOUND');
        householdFor_(s, r.HouseholdId, true);
        Object.assign(r, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        update_('Residents', r);
        audit_(s, 'UPDATE', 'Resident', r.ResidentId, fields.FirstName + ' ' + fields.LastName, 'success');
      } else {
        r = Object.assign({ ResidentId: newId_('RES'), Status: 'active', CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username }, fields);
        insert_('Residents', r);
        audit_(s, 'CREATE', 'Resident', r.ResidentId, fields.FirstName + ' ' + fields.LastName, 'success');
      }
      syncHouseholdStatus_([hh.HouseholdId], getSettings_());
      return clean_(r);
    });
  });
}

function apiDeleteResident(token, id) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    return withLock_(function () {
      const r = findBy_('Residents', 'ResidentId', id_(id));
      if (!r || r.Status === 'archived') throw appErr_('ไม่พบข้อมูลประชากร', 'NOTFOUND');
      householdFor_(s, r.HouseholdId, true);
      r.Status = 'archived'; r.UpdatedAt = now_(); r.UpdatedBy = s.username;
      update_('Residents', r);
      syncHouseholdStatus_([r.HouseholdId], getSettings_());
      audit_(s, 'ARCHIVE', 'Resident', r.ResidentId, r.FirstName + ' ' + r.LastName, 'success');
      return true;
    });
  });
}

function apiImportResidents(token, list) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!Array.isArray(list) || !list.length) throw appErr_('ไม่พบข้อมูลสำหรับนำเข้า');
    if (list.length > 3000) throw appErr_('นำเข้าได้ไม่เกิน 3,000 รายการต่อครั้ง');
    return withLock_(function () {
      const hhByKey = {}, hhByCode = {};
      const comByName = {};
      rows_('Communities').forEach(function (c) { comByName[String(c.DisplayName).replace(/\s/g, '')] = c.CommunityId; if (c.Moo) comByName[String(c.Moo).replace(/\s/g, '')] = c.CommunityId; });
      householdsScoped_(s).forEach(function (hh) {
        hhByKey[hh.CommunityId + '|' + String(hh.HouseNo).trim()] = hh;
        hhByKey['no:' + String(hh.HouseNo).trim()] = hh;
        if (hh.HouseCode) hhByCode[String(hh.HouseCode).trim()] = hh;
      });
      const ins = [], skipped = [], touchedHH = {};
      list.forEach(function (d, i) {
        try {
          const cid = d.CommunityId || comByName[String(d.CommunityName || '').replace(/\s/g, '')] || '';
          const hno = str_(d.HouseNo, 40);
          const hh = (d.HouseholdId && findBy_('Households', 'HouseholdId', d.HouseholdId)) ||
            (cid && hno && hhByKey[cid + '|' + hno]) ||
            (d.HouseCode && hhByCode[String(d.HouseCode).trim()]) ||
            (hno && hhByKey['no:' + hno]);
          if (!hh || hh.Status === 'archived') throw appErr_('ไม่พบครัวเรือน (บ้านเลขที่ ' + (hno || '-') + ')');
          if (!inScope_(s, hh)) throw appErr_('ไม่มีสิทธิ์ในครัวเรือนนี้');
          const r = {
            ResidentId: newId_('RES'), HouseholdId: hh.HouseholdId, HouseNo: hh.HouseNo, CommunityId: hh.CommunityId,
            CitizenId: str_(d.CitizenId, 20).replace(/[^0-9-]/g, ''),
            Prefix: str_(d.Prefix, 30), FirstName: str_(d.FirstName, 100, true, 'ชื่อ'), LastName: str_(d.LastName, 100, true, 'นามสกุล'),
            Gender: enum_(d.Gender, ['ชาย', 'หญิง', 'อื่น ๆ', ''], ''),
            BirthDate: date_(d.BirthDate, false),
            RelationToHead: str_(d.RelationToHead, 50) || 'สมาชิก',
            Occupation: str_(d.Occupation, 100),
            MonthlyIncome: numVal_(d.MonthlyIncome, 0, 10000000, ''),
            Education: str_(d.Education, 80),
            HealthStatus: str_(d.HealthStatus, 100) || 'ปกติ',
            WelfareRights: str_(d.WelfareRights, 300),
            Phone: str_(d.Phone, 30).replace(/[^0-9+\-, ]/g, ''),
            Note: str_(d.Note, 500), Status: 'active',
            CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
          };
          ins.push(r);
          touchedHH[hh.HouseholdId] = true;
        } catch (e) { skipped.push({ row: i + 1, name: (d && d.FirstName) || '', reason: e.isApp ? e.message : 'ข้อมูลไม่ถูกต้อง' }); }
      });
      insert_('Residents', ins);
      syncHouseholdStatus_(Object.keys(touchedHH), getSettings_());
      audit_(s, 'IMPORT', 'Resident', '', 'นำเข้าประชากร ' + ins.length + ' ข้าม ' + skipped.length, 'success');
      return { inserted: ins.length, skipped: skipped };
    });
  });
}

/* ============================== Locations ============================== */
function apiSaveHouseholdLocation(token, householdId, loc) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    const l = loc_(loc);
    return withLock_(function () {
      const hh = householdFor_(s, householdId, true);
      const old = hasLoc_(hh) ? (hh.Latitude + ',' + hh.Longitude) : '-';
      Object.assign(hh, { Latitude: l.lat, Longitude: l.lng, GpsAccuracy: l.accuracy, LocationSource: l.source, LocationUpdatedAt: now_(), LocationUpdatedBy: s.username, UpdatedAt: now_(), UpdatedBy: s.username });
      update_('Households', hh);
      audit_(s, 'SET_LOCATION', 'Household', hh.HouseholdId, 'จาก ' + old + ' เป็น ' + l.lat + ',' + l.lng + ' (' + l.source + (l.accuracy !== '' ? ' ±' + l.accuracy + 'm' : '') + ')', 'success');
      return enrich_([hh], getSettings_())[0];
    });
  });
}

function apiClearHouseholdLocation(token, householdId) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    return withLock_(function () {
      const hh = householdFor_(s, householdId, true);
      const old = hh.Latitude + ',' + hh.Longitude;
      Object.assign(hh, { Latitude: '', Longitude: '', GpsAccuracy: '', LocationSource: '', LocationUpdatedAt: now_(), LocationUpdatedBy: s.username, UpdatedAt: now_(), UpdatedBy: s.username });
      update_('Households', hh);
      audit_(s, 'CLEAR_LOCATION', 'Household', hh.HouseholdId, 'ลบหมุดเดิม ' + old, 'success');
      return enrich_([hh], getSettings_())[0];
    });
  });
}

function apiImportLocations(token, list) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!Array.isArray(list) || !list.length) throw appErr_('ไม่พบข้อมูลสำหรับนำเข้า');
    if (list.length > 3000) throw appErr_('นำเข้าได้ไม่เกิน 3,000 รายการต่อครั้ง');
    return withLock_(function () {
      const byCode = {}, byNo = {};
      householdsScoped_(s).forEach(function (hh) {
        if (hh.HouseCode) byCode[String(hh.HouseCode)] = hh;
        byNo[String(hh.HouseNo)] = hh;
      });
      const changed = [], notFound = [], invalid = [];
      list.forEach(function (d, i) {
        const key = str_(d.HouseCode || d.HouseNo, 40);
        const hh = byCode[key] || byNo[key];
        if (!hh) { notFound.push(key || ('แถว ' + (i + 1))); return; }
        try {
          const l = loc_({ lat: d.Latitude, lng: d.Longitude, accuracy: d.GpsAccuracy, source: 'import' });
          Object.assign(hh, { Latitude: l.lat, Longitude: l.lng, GpsAccuracy: l.accuracy, LocationSource: 'import', LocationUpdatedAt: now_(), LocationUpdatedBy: s.username, UpdatedAt: now_(), UpdatedBy: s.username });
          changed.push(hh);
        } catch (e) { invalid.push(key); }
      });
      updateMany_('Households', changed);
      audit_(s, 'IMPORT_LOCATION', 'Household', '', 'อัปเดต ' + changed.length + ' ไม่พบ ' + notFound.length + ' ผิดรูปแบบ ' + invalid.length, 'success');
      return { updated: changed.length, notFound: notFound, invalid: invalid };
    });
  });
}

function apiSaveOfficeLocation(token, loc) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    const l = loc_(loc);
    return withLock_(function () {
      putSettings_({ officeLat: String(l.lat), officeLng: String(l.lng), officeAccuracy: String(l.accuracy), officeLocationSource: l.source, officeLocationUpdatedAt: now_(), officeLocationUpdatedBy: s.username }, s.username);
      audit_(s, 'SET_OFFICE_LOCATION', 'Settings', 'office', l.lat + ',' + l.lng + ' (' + l.source + ')', 'success');
      return getSettings_();
    });
  });
}

function apiSaveSettings(token, obj) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    if (!obj || typeof obj !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    const clean = {};
    Object.keys(obj).forEach(function (k) { const v = validateSetting_(k, obj[k]); if (v !== undefined) clean[k] = v; });
    if (!Object.keys(clean).length) throw appErr_('ไม่มีข้อมูลที่ต้องบันทึก');
    return withLock_(function () {
      putSettings_(clean, s.username);
      audit_(s, 'UPDATE', 'Settings', '', Object.keys(clean).join(', '), 'success');
      return getSettings_();
    });
  });
}

function apiSetupSystem(token) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    const r = setup_();
    audit_(s, 'SETUP', 'System', '', JSON.stringify(r), 'success');
    return r;
  });
}

/* ============================== Home Visits (การลงพื้นที่เยี่ยม/สำรวจครัวเรือน) ============================== */
function visitOut_(v, full) {
  const o = clean_(v);
  if (full) {
    o.FamilyData = parseJson_(v.FamilyData, {});
    o.HousingData = parseJson_(v.HousingData, {});
    o.WelfareData = parseJson_(v.WelfareData, {});
  } else {
    delete o.FamilyData; delete o.HousingData; delete o.WelfareData;
  }
  return o;
}

function apiListVisits(token, f) {
  return handle_(function () {
    const s = auth_(token);
    f = f || {};
    const allowed = {};
    householdsScoped_(s).forEach(function (hh) { allowed[hh.HouseholdId] = hh; });
    const from = f.from ? date_(f.from) : '', to = f.to ? date_(f.to) : '';
    return rows_('HomeVisits').filter(function (v) {
      if (v.Status === 'void' || !allowed[v.HouseholdId]) return false;
      if (f.householdId && v.HouseholdId !== f.householdId) return false;
      if (f.fiscalYear && String(v.FiscalYear) !== String(f.fiscalYear)) return false;
      if (f.communityId && allowed[v.HouseholdId].CommunityId !== f.communityId) return false;
      if (from && String(v.VisitDate) < from) return false;
      if (to && String(v.VisitDate) > to) return false;
      if (f.result && v.Result !== f.result) return false;
      return true;
    }).map(function (v) { return visitOut_(v, false); })
      .sort(function (a, b) { return String(b.VisitDate + b.VisitTime).localeCompare(String(a.VisitDate + a.VisitTime)); });
  });
}

function apiGetVisit(token, visitId) {
  return handle_(function () {
    const s = auth_(token);
    id_(visitId, 'การลงพื้นที่');
    const v = findBy_('HomeVisits', 'VisitId', visitId);
    if (!v || v.Status === 'void') throw appErr_('ไม่พบข้อมูลการลงพื้นที่', 'NOTFOUND');
    householdFor_(s, v.HouseholdId, false);
    const photos = rows_('Photos').filter(function (p) { return p.VisitId === visitId && p.Status !== 'deleted'; }).map(clean_);
    const o = visitOut_(v, true);
    o.photos = photos;
    return o;
  });
}

function apiSaveVisit(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const settings = getSettings_();
      const hh = householdFor_(s, d.HouseholdId, true);
      const result = enum_(d.Result, ['visited', 'followup'], 'visited');
      const fields = {
        VisitDate: date_(d.VisitDate, true, 'วันที่ลงพื้นที่'), VisitTime: time_(d.VisitTime),
        InformantName: str_(d.InformantName, 150), InformantRelation: str_(d.InformantRelation, 50),
        FamilyData: json_(d.FamilyData), HousingData: json_(d.HousingData), WelfareData: json_(d.WelfareData),
        HealthNote: str_(d.HealthNote, 2000), NeedsNote: str_(d.NeedsNote, 2000),
        Observation: str_(d.Observation, 3000), Strengths: str_(d.Strengths, 2000), Problems: str_(d.Problems, 3000), HelpPlan: str_(d.HelpPlan, 3000),
        Result: result, FollowUpDate: date_(d.FollowUpDate, false, 'วันที่นัดหมายติดตาม'), FollowUpOwner: str_(d.FollowUpOwner, 150)
      };
      if (fields.VisitDate > today_()) throw appErr_('วันที่ลงพื้นที่ต้องไม่เกินวันปัจจุบัน');
      if (d.location) {
        const l = loc_(d.location);
        Object.assign(fields, { Latitude: l.lat, Longitude: l.lng, GpsAccuracy: l.accuracy, LocationSource: l.source });
        if (d.updateHomeLocation) {
          Object.assign(hh, { Latitude: l.lat, Longitude: l.lng, GpsAccuracy: l.accuracy, LocationSource: l.source, LocationUpdatedAt: now_(), LocationUpdatedBy: s.username });
          audit_(s, 'SET_LOCATION', 'Household', hh.HouseholdId, 'จากแบบบันทึกสำรวจครัวเรือน ' + l.lat + ',' + l.lng, 'success');
        }
      }
      let v;
      if (d.VisitId) {
        v = findBy_('HomeVisits', 'VisitId', id_(d.VisitId));
        if (!v || v.Status === 'void' || v.HouseholdId !== hh.HouseholdId) throw appErr_('ไม่พบข้อมูลการลงพื้นที่', 'NOTFOUND');
        if (s.role !== 'admin' && v.CreatedBy !== s.username && !inScope_(s, hh)) throw appErr_('ไม่มีสิทธิ์แก้ไขบันทึกนี้', 'FORBIDDEN');
        Object.assign(v, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        update_('HomeVisits', v);
        audit_(s, 'UPDATE', 'HomeVisit', v.VisitId, hh.HouseNo, 'success');
      } else {
        v = Object.assign({
          VisitId: newId_('HV'), HouseholdId: hh.HouseholdId, FiscalYear: settings.fiscalYear, SurveyRound: settings.surveyRound,
          OfficerId: s.officerId || hh.OfficerId || '', VisitorName: s.name, Latitude: '', Longitude: '', GpsAccuracy: '', LocationSource: '',
          PlanItemId: optId_(d.PlanItemId), Status: 'active', CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
        }, fields);
        insert_('HomeVisits', v);
        audit_(s, 'CREATE', 'HomeVisit', v.VisitId, hh.HouseNo, 'success');
        if (v.PlanItemId) {
          const it = findBy_('VisitPlanItems', 'ItemId', v.PlanItemId);
          if (it && it.HouseholdId === hh.HouseholdId) { it.ItemStatus = 'visited'; it.VisitId = v.VisitId; it.UpdatedAt = now_(); update_('VisitPlanItems', it); }
        }
      }
      if (result === 'followup') {
        const open = rows_('FollowUps').find(function (fu) { return fu.HouseholdId === hh.HouseholdId && fu.Status !== APP.FU_DONE; });
        if (!open) {
          insert_('FollowUps', {
            FollowUpId: newId_('FU'), HouseholdId: hh.HouseholdId, VisitId: v.VisitId, Problem: fields.Problems || 'พบจากการลงพื้นที่สำรวจครัวเรือน',
            HelpType: '', Owner: fields.FollowUpOwner || s.name, Approach: fields.HelpPlan, NextDate: fields.FollowUpDate,
            Status: fields.FollowUpDate ? 'นัดหมายติดตาม' : 'รอดำเนินการ',
            Logs: JSON.stringify([{ at: now_(), by: s.name, date: fields.VisitDate, action: 'เปิดเรื่องจากการลงพื้นที่สำรวจครัวเรือน', result: '', status: 'รอดำเนินการ' }]),
            FiscalYear: settings.fiscalYear, CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
          });
        }
      }
      hh.UpdatedAt = now_(); hh.UpdatedBy = s.username;
      update_('Households', hh);
      syncHouseholdStatus_([hh.HouseholdId], settings);
      return { VisitId: v.VisitId, household: enrich_([findBy_('Households', 'HouseholdId', hh.HouseholdId)], settings)[0] };
    });
  });
}

function apiVoidVisit(token, visitId) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    return withLock_(function () {
      const v = findBy_('HomeVisits', 'VisitId', id_(visitId));
      if (!v || v.Status === 'void') throw appErr_('ไม่พบข้อมูลการลงพื้นที่', 'NOTFOUND');
      householdFor_(s, v.HouseholdId, true);
      if (s.role !== 'admin' && v.CreatedBy !== s.username) throw appErr_('ยกเลิกได้เฉพาะบันทึกของตนเอง', 'FORBIDDEN');
      v.Status = 'void'; v.UpdatedAt = now_(); v.UpdatedBy = s.username;
      update_('HomeVisits', v);
      syncHouseholdStatus_([v.HouseholdId], getSettings_());
      audit_(s, 'VOID', 'HomeVisit', v.VisitId, '', 'success');
      return true;
    });
  });
}

/* ============================== Photos & Drive ============================== */
function safeName_(s) { return String(s || '-').replace(/[\\/:*?"<>|#%]/g, '_').slice(0, 80) || '-'; }
function subFolder_(parent, name) { const it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function rootFolder_() {
  try { return DriveApp.getFolderById(FOLDER_ID); } catch (e) { throw appErr_('ไม่สามารถเข้าถึงโฟลเดอร์ Google Drive ของระบบได้', 'DRIVE'); }
}
function inRoot_(file) {
  const cache = CacheService.getScriptCache();
  const queue = [];
  const ps = file.getParents();
  while (ps.hasNext()) queue.push({ f: ps.next(), d: 0 });
  while (queue.length) {
    const x = queue.shift();
    const id = x.f.getId();
    if (id === FOLDER_ID || cache.get('bkl_okf_' + id)) { cache.put('bkl_okf_' + id, '1', 21600); return true; }
    if (x.d < 7) { const pp = x.f.getParents(); while (pp.hasNext()) queue.push({ f: pp.next(), d: x.d + 1 }); }
  }
  return false;
}

function apiUploadPhoto(token, meta, dataUrl) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    meta = meta || {};
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    if (!m) throw appErr_('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP');
    const bytes = Utilities.base64Decode(m[2]);
    if (bytes.length > APP.MAX_IMAGE_BYTES) throw appErr_('ไฟล์รูปภาพมีขนาดเกิน 6 MB');
    const b0 = bytes[0] & 255, b1 = bytes[1] & 255;
    const okMagic = (m[1] === 'image/jpeg' && b0 === 0xFF && b1 === 0xD8) || (m[1] === 'image/png' && b0 === 0x89 && b1 === 0x50) || (m[1] === 'image/webp' && b0 === 0x52 && b1 === 0x49);
    if (!okMagic) throw appErr_('เนื้อหาไฟล์ไม่ตรงกับประเภทรูปภาพ');
    const kind = enum_(meta.Kind, ['visit', 'profile', 'followup', 'household'], 'household');
    const hh = householdFor_(s, meta.HouseholdId, true);
    const settings = getSettings_();
    const visitId = optId_(meta.VisitId), fuId = optId_(meta.FollowUpId);
    if (visitId) { const v = findBy_('HomeVisits', 'VisitId', visitId); if (!v || v.HouseholdId !== hh.HouseholdId) throw appErr_('ไม่พบบันทึกการลงพื้นที่ที่อ้างอิง'); }
    if (fuId) { const f = findBy_('FollowUps', 'FollowUpId', fuId); if (!f || f.HouseholdId !== hh.HouseholdId) throw appErr_('ไม่พบเรื่องติดตามที่อ้างอิง'); }
    const cm = findBy_('Communities', 'CommunityId', hh.CommunityId);
    const ext = m[1] === 'image/png' ? 'png' : (m[1] === 'image/webp' ? 'webp' : 'jpg');
    const photoId = newId_('IMG');
    const fileName = safeName_(hh.HouseNo) + '_' + photoId + '.' + ext;
    const leaf = kind === 'visit' ? (visitId || 'visit-misc') : kind === 'followup' ? (fuId || 'followup-misc') : 'house';
    let folder = rootFolder_();
    [safeName_(hh.FiscalYear || settings.fiscalYear), safeName_(cm ? cm.Zone : 'ไม่ระบุเขต'), safeName_(cm ? cm.DisplayName : 'ไม่ระบุชุมชน'), safeName_('บ้าน_' + hh.HouseNo), safeName_(leaf)]
      .forEach(function (n) { folder = subFolder_(folder, n); });
    const file = folder.createFile(Utilities.newBlob(bytes, m[1], fileName));
    try { file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { }
    file.setDescription(APP.SHORT_NAME + ' | บ้านเลขที่ ' + hh.HouseNo + ' | ' + kind);
    const row = {
      PhotoId: photoId, FileId: file.getId(), FileName: fileName, MimeType: m[1], Size: bytes.length, Kind: kind,
      HouseholdId: hh.HouseholdId, VisitId: visitId, FollowUpId: fuId, CommunityId: hh.CommunityId, FiscalYear: hh.FiscalYear || settings.fiscalYear,
      Caption: str_(meta.Caption, 300), Status: 'active', UploadedAt: now_(), UploadedBy: s.username, UpdatedAt: now_()
    };
    withLock_(function () {
      insert_('Photos', row);
      if (kind === 'profile') { hh.PhotoId = photoId; hh.UpdatedAt = now_(); update_('Households', hh); }
    });
    audit_(s, 'UPLOAD', 'Photo', photoId, hh.HouseNo + ' ' + kind, 'success');
    return row;
  });
}

function apiGetPhotos(token, ids, size) {
  return handle_(function () {
    const s = auth_(token);
    if (!Array.isArray(ids)) throw appErr_('ข้อมูลไม่ถูกต้อง');
    ids = ids.slice(0, 24);
    const out = {};
    ids.forEach(function (pid) {
      try {
        id_(pid);
        const p = findBy_('Photos', 'PhotoId', pid);
        if (!p || p.Status === 'deleted') return;
        const hh = findBy_('Households', 'HouseholdId', p.HouseholdId);
        if (!hh || !inScope_(s, hh)) return;
        const file = DriveApp.getFileById(p.FileId);
        if (!inRoot_(file)) return;
        let blob = null;
        if (size === 'thumb') { try { blob = file.getThumbnail(); } catch (e) { blob = null; } }
        if (!blob) { if (file.getSize() > 4 * 1024 * 1024 && size === 'thumb') return; blob = file.getBlob(); }
        out[pid] = 'data:' + (blob.getContentType() || p.MimeType) + ';base64,' + Utilities.base64Encode(blob.getBytes());
      } catch (e) { console.warn('photo ' + pid + ': ' + e); }
    });
    return out;
  });
}

function apiListPhotos(token, f) {
  return handle_(function () {
    const s = auth_(token);
    f = f || {};
    const allowed = {};
    householdsScoped_(s).forEach(function (hh) { allowed[hh.HouseholdId] = hh; });
    const from = f.from ? date_(f.from) : '', to = f.to ? date_(f.to) : '';
    const visits = {};
    rows_('HomeVisits').forEach(function (v) { visits[v.VisitId] = v.VisitDate; });
    return rows_('Photos').filter(function (p) {
      if (p.Status === 'deleted' || !allowed[p.HouseholdId]) return false;
      if (f.householdId && p.HouseholdId !== f.householdId) return false;
      if (f.visitId && p.VisitId !== f.visitId) return false;
      if (f.followUpId && p.FollowUpId !== f.followUpId) return false;
      if (f.communityId && allowed[p.HouseholdId].CommunityId !== f.communityId) return false;
      const d = String(visits[p.VisitId] || p.UploadedAt).slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    }).map(function (p) { const o = clean_(p); o.VisitDate = visits[p.VisitId] || ''; delete o.FileId; return o; })
      .sort(function (a, b) { return String(b.UploadedAt).localeCompare(String(a.UploadedAt)); });
  });
}

function photoFor_(s, photoId) {
  const p = findBy_('Photos', 'PhotoId', id_(photoId));
  if (!p || p.Status === 'deleted') throw appErr_('ไม่พบรูปภาพ', 'NOTFOUND');
  householdFor_(s, p.HouseholdId, true);
  return p;
}
function apiUpdatePhoto(token, photoId, caption) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    return withLock_(function () {
      const p = photoFor_(s, photoId);
      p.Caption = str_(caption, 300); p.UpdatedAt = now_();
      update_('Photos', p);
      audit_(s, 'UPDATE', 'Photo', p.PhotoId, 'แก้ไขคำอธิบาย', 'success');
      return clean_(p);
    });
  });
}
function apiDeletePhoto(token, photoId) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    return withLock_(function () {
      const p = photoFor_(s, photoId);
      try { const f = DriveApp.getFileById(p.FileId); if (inRoot_(f)) f.setTrashed(true); } catch (e) { }
      p.Status = 'deleted'; p.UpdatedAt = now_();
      update_('Photos', p);
      const hh = findBy_('Households', 'HouseholdId', p.HouseholdId);
      if (hh && hh.PhotoId === p.PhotoId) { hh.PhotoId = ''; update_('Households', hh); }
      audit_(s, 'DELETE', 'Photo', p.PhotoId, '', 'success');
      return true;
    });
  });
}

/* ============================== Visit Plans ============================== */
function planFor_(s, planId) {
  const p = findBy_('VisitPlans', 'PlanId', id_(planId));
  if (!p) throw appErr_('ไม่พบแผนลงพื้นที่', 'NOTFOUND');
  if (s.role === 'officer' && String(p.OfficerId) !== s.officerId && p.CreatedBy !== s.username) throw appErr_('ไม่มีสิทธิ์จัดการแผนนี้', 'FORBIDDEN');
  return p;
}
function apiSavePlan(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    const ids = Array.isArray(d.items) ? d.items.slice(0, 100) : [];
    if (!ids.length) throw appErr_('กรุณาเลือกครัวเรือนอย่างน้อย 1 หลัง');
    return withLock_(function () {
      ids.forEach(function (hid) { householdFor_(s, hid, true); });
      const fields = {
        Title: str_(d.Title, 150, true, 'ชื่อแผน'), PlanDate: date_(d.PlanDate, true, 'วันที่'), PlanTime: time_(d.PlanTime),
        OfficerId: s.role === 'admin' ? optId_(d.OfficerId) : s.officerId,
        StartType: enum_(d.StartType, ['office', 'current'], 'office'), Note: str_(d.Note, 1000)
      };
      let p;
      if (d.PlanId) {
        p = planFor_(s, d.PlanId);
        if (p.Status === 'closed' || p.Status === 'cancelled') throw appErr_('แผนนี้ปิดหรือยกเลิกแล้ว');
        Object.assign(p, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        update_('VisitPlans', p);
      } else {
        p = Object.assign({ PlanId: newId_('PLN'), Status: 'planned', FiscalYear: getSettings_().fiscalYear, CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username }, fields);
        insert_('VisitPlans', p);
      }
      const existing = {};
      rows_('VisitPlanItems').forEach(function (it) { if (it.PlanId === p.PlanId) existing[it.HouseholdId] = it; });
      const ins = [], upd = [];
      ids.forEach(function (hid, i) {
        const it = existing[hid];
        if (it) { it.Seq = i + 1; if (it.ItemStatus === 'removed') it.ItemStatus = 'pending'; it.UpdatedAt = now_(); upd.push(it); delete existing[hid]; }
        else ins.push({ ItemId: newId_('PIT'), PlanId: p.PlanId, HouseholdId: hid, Seq: i + 1, ItemStatus: 'pending', VisitId: '', CreatedAt: now_(), UpdatedAt: now_() });
      });
      Object.keys(existing).forEach(function (k) { const it = existing[k]; if (it.ItemStatus !== 'removed') { it.ItemStatus = 'removed'; it.UpdatedAt = now_(); upd.push(it); } });
      updateMany_('VisitPlanItems', upd);
      insert_('VisitPlanItems', ins);
      audit_(s, d.PlanId ? 'UPDATE' : 'CREATE', 'VisitPlan', p.PlanId, fields.Title + ' (' + ids.length + ' หลัง)', 'success');
      return p.PlanId;
    });
  });
}
function apiSetPlanStatus(token, planId, status) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    status = enum_(status, ['planned', 'in_progress', 'closed', 'cancelled'], '');
    if (!status) throw appErr_('สถานะไม่ถูกต้อง');
    return withLock_(function () {
      const p = planFor_(s, planId);
      p.Status = status; p.UpdatedAt = now_(); p.UpdatedBy = s.username;
      update_('VisitPlans', p);
      audit_(s, 'STATUS', 'VisitPlan', p.PlanId, status, 'success');
      return true;
    });
  });
}
function apiSetPlanItemStatus(token, itemId, status) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    status = enum_(status, ['pending', 'visited', 'skipped'], '');
    if (!status) throw appErr_('สถานะไม่ถูกต้อง');
    return withLock_(function () {
      const it = findBy_('VisitPlanItems', 'ItemId', id_(itemId));
      if (!it) throw appErr_('ไม่พบรายการ', 'NOTFOUND');
      planFor_(s, it.PlanId);
      it.ItemStatus = status; it.UpdatedAt = now_();
      update_('VisitPlanItems', it);
      return true;
    });
  });
}

/* ============================== Follow-ups ============================== */
function apiSaveFollowUp(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const hh = householdFor_(s, d.HouseholdId, true);
      const fields = {
        Problem: str_(d.Problem, 3000, true, 'ปัญหา/ความต้องการช่วยเหลือ'), HelpType: str_(d.HelpType, 100), Owner: str_(d.Owner, 150),
        Approach: str_(d.Approach, 3000), NextDate: date_(d.NextDate, false, 'วันนัดหมาย'), Status: enum_(d.Status, APP.FU_STATUS, 'รอดำเนินการ')
      };
      let f;
      if (d.FollowUpId) {
        f = findBy_('FollowUps', 'FollowUpId', id_(d.FollowUpId));
        if (!f || f.HouseholdId !== hh.HouseholdId) throw appErr_('ไม่พบเรื่องติดตาม', 'NOTFOUND');
        const logs = parseJson_(f.Logs, []);
        if (f.Status !== fields.Status) logs.push({ at: now_(), by: s.name, date: today_(), action: 'เปลี่ยนสถานะ', result: f.Status + ' เป็น ' + fields.Status, status: fields.Status });
        Object.assign(f, fields, { Logs: JSON.stringify(logs.slice(-200)), UpdatedAt: now_(), UpdatedBy: s.username });
        update_('FollowUps', f);
      } else {
        f = Object.assign({
          FollowUpId: newId_('FU'), HouseholdId: hh.HouseholdId, VisitId: optId_(d.VisitId), FiscalYear: getSettings_().fiscalYear,
          Logs: JSON.stringify([{ at: now_(), by: s.name, date: today_(), action: 'เปิดเรื่องติดตามช่วยเหลือ', result: '', status: fields.Status }]),
          CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username
        }, fields);
        insert_('FollowUps', f);
      }
      syncHouseholdStatus_([hh.HouseholdId], getSettings_());
      audit_(s, d.FollowUpId ? 'UPDATE' : 'CREATE', 'FollowUp', f.FollowUpId, fields.Status, 'success');
      const o = clean_(f); o.Logs = parseJson_(f.Logs, []);
      return o;
    });
  });
}
function apiAddFollowUpLog(token, followUpId, log) {
  return handle_(function () {
    const s = auth_(token, ['admin', 'officer']);
    log = log || {};
    return withLock_(function () {
      const f = findBy_('FollowUps', 'FollowUpId', id_(followUpId));
      if (!f) throw appErr_('ไม่พบเรื่องติดตาม', 'NOTFOUND');
      householdFor_(s, f.HouseholdId, true);
      const status = enum_(log.status, APP.FU_STATUS, f.Status);
      const entry = { at: now_(), by: s.name, date: date_(log.date, true, 'วันที่ดำเนินการ'), action: str_(log.action, 1500, true, 'การดำเนินงาน'), result: str_(log.result, 1500), status: status, nextDate: date_(log.nextDate, false, 'วันนัดหมายครั้งถัดไป') };
      const logs = parseJson_(f.Logs, []);
      logs.push(entry);
      f.Logs = JSON.stringify(logs.slice(-200));
      f.Status = status;
      if (entry.nextDate) f.NextDate = entry.nextDate;
      f.UpdatedAt = now_(); f.UpdatedBy = s.username;
      update_('FollowUps', f);
      syncHouseholdStatus_([f.HouseholdId], getSettings_());
      audit_(s, 'LOG', 'FollowUp', f.FollowUpId, status, 'success');
      const o = clean_(f); o.Logs = logs;
      return o;
    });
  });
}

/* ============================== Reports ============================== */
function apiGetReportData(token, f) {
  return handle_(function () {
    const s = auth_(token);
    f = f || {};
    const settings = getSettings_();
    const year = String(f.fiscalYear || settings.fiscalYear);
    const from = f.from ? date_(f.from) : '', to = f.to ? date_(f.to) : '';
    const rnd = f.surveyRound ? String(f.surveyRound) : '';
    const households = enrich_(householdsScoped_(s), Object.assign({}, settings, { fiscalYear: year }));
    const allowed = {};
    households.forEach(function (hh) { allowed[hh.HouseholdId] = true; });
    const residents = rows_('Residents').filter(function (r) { return r.Status !== 'archived' && allowed[r.HouseholdId]; }).map(clean_);
    const visits = rows_('HomeVisits').filter(function (v) {
      if (v.Status === 'void' || !allowed[v.HouseholdId]) return false;
      if (year && String(v.FiscalYear) !== year) return false;
      if (rnd && String(v.SurveyRound) !== rnd) return false;
      if (from && String(v.VisitDate) < from) return false;
      if (to && String(v.VisitDate) > to) return false;
      return true;
    }).map(function (v) { return visitOut_(v, true); });
    const followUps = followUpsScoped_(s).filter(function (x) { return !year || String(x.FiscalYear) === year || x.Status !== APP.FU_DONE; });
    audit_(s, 'REPORT', 'Report', '', 'ปีงบประมาณ ' + year, 'success');
    return { settings: settings, fiscalYear: year, households: households, residents: residents, visits: visits, followUps: followUps, communities: communitiesAll_(), officers: officersLite_(), generatedAt: now_() };
  });
}

/* ============================== Users / Officers / Communities ============================== */
function apiListUsers(token) {
  return handle_(function () {
    auth_(token, ['admin']);
    return rows_('Users').map(function (u) {
      return { UserId: u.UserId, Username: u.Username, DisplayName: u.DisplayName, Email: u.Email, Role: u.Role, OfficerId: u.OfficerId, CommunityIds: u.CommunityIds, Active: bool_(u.Active), LastLoginAt: u.LastLoginAt, CreatedAt: u.CreatedAt };
    });
  });
}
function apiSaveUser(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const username = str_(d.Username, 50, true, 'ชื่อผู้ใช้');
      if (!/^[A-Za-z0-9._@-]{3,50}$/.test(username)) throw appErr_('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 . _ - @ ความยาว 3-50 ตัวอักษร');
      if (username.toLowerCase() === String(ADMIN_USER).toLowerCase()) throw appErr_('ไม่สามารถใช้ชื่อผู้ใช้นี้ได้');
      const email = str_(d.Email, 120).toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw appErr_('อีเมลไม่ถูกต้อง');
      const dup = rows_('Users').find(function (u) { return u.UserId !== d.UserId && (String(u.Username).toLowerCase() === username.toLowerCase() || (email && String(u.Email).toLowerCase() === email)); });
      if (dup) throw appErr_('ชื่อผู้ใช้หรืออีเมลนี้มีอยู่แล้ว', 'DUPLICATE');
      const coms = (Array.isArray(d.CommunityIds) ? d.CommunityIds : String(d.CommunityIds || '').split(',')).map(function (x) { return String(x).trim(); }).filter(String).map(function (x) { return id_(x); });
      const fields = {
        Username: username, DisplayName: str_(d.DisplayName, 150, true, 'ชื่อที่แสดง'), Email: email,
        Role: enum_(d.Role, APP.ROLES, 'officer'), OfficerId: optId_(d.OfficerId), CommunityIds: coms.join(','),
        Active: d.Active === undefined ? true : !!d.Active
      };
      const pw = d.Password === undefined || d.Password === null ? '' : String(d.Password);
      if (pw && (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw))) throw appErr_('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร และมีทั้งตัวอักษรและตัวเลข');
      let u;
      if (d.UserId) {
        u = findBy_('Users', 'UserId', id_(d.UserId));
        if (!u) throw appErr_('ไม่พบผู้ใช้งาน', 'NOTFOUND');
        Object.assign(u, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        if (pw) { u.Salt = Utilities.getUuid().replace(/-/g, ''); u.PasswordHash = hashPw_(pw, u.Salt); }
        update_('Users', u);
      } else {
        if (!pw && !email) throw appErr_('กรุณากำหนดรหัสผ่าน หรือระบุอีเมล Google สำหรับเข้าสู่ระบบ');
        const salt = Utilities.getUuid().replace(/-/g, '');
        u = Object.assign({ UserId: newId_('USR'), Salt: pw ? salt : '', PasswordHash: pw ? hashPw_(pw, salt) : '', LastLoginAt: '', CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username }, fields);
        insert_('Users', u);
      }
      CacheService.getScriptCache().remove('bkl_u_' + u.UserId);
      audit_(s, d.UserId ? 'UPDATE' : 'CREATE', 'User', u.UserId, username + ' (' + fields.Role + ')' + (pw ? ' เปลี่ยนรหัสผ่าน' : ''), 'success');
      return u.UserId;
    });
  });
}
function apiSetUserActive(token, userId, active) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    return withLock_(function () {
      const u = findBy_('Users', 'UserId', id_(userId));
      if (!u) throw appErr_('ไม่พบผู้ใช้งาน', 'NOTFOUND');
      u.Active = !!active; u.UpdatedAt = now_(); u.UpdatedBy = s.username;
      update_('Users', u);
      CacheService.getScriptCache().remove('bkl_u_' + u.UserId);
      audit_(s, active ? 'ACTIVATE' : 'SUSPEND', 'User', u.UserId, u.Username, 'success');
      return true;
    });
  });
}
function apiSaveOfficer(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const fields = {
        Prefix: str_(d.Prefix, 30), FirstName: str_(d.FirstName, 100, true, 'ชื่อ'), LastName: str_(d.LastName, 100, true, 'นามสกุล'),
        Position: str_(d.Position, 100), Department: str_(d.Department, 100), Phone: str_(d.Phone, 30).replace(/[^0-9+\-, ]/g, ''), Email: str_(d.Email, 120).toLowerCase(),
        Active: d.Active === undefined ? true : !!d.Active
      };
      let t;
      if (d.OfficerId) {
        t = findBy_('Officers', 'OfficerId', id_(d.OfficerId));
        if (!t) throw appErr_('ไม่พบข้อมูลเจ้าหน้าที่', 'NOTFOUND');
        Object.assign(t, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        update_('Officers', t);
      } else {
        const dup = rows_('Officers').find(function (x) { return x.FirstName === fields.FirstName && x.LastName === fields.LastName; });
        if (dup) throw appErr_('มีข้อมูลเจ้าหน้าที่ชื่อนี้อยู่แล้ว', 'DUPLICATE');
        t = Object.assign({ OfficerId: newId_('OFC'), CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username }, fields);
        insert_('Officers', t);
      }
      audit_(s, d.OfficerId ? 'UPDATE' : 'CREATE', 'Officer', t.OfficerId, fields.FirstName + ' ' + fields.LastName, 'success');
      return t.OfficerId;
    });
  });
}
function apiSaveCommunity(token, d) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    if (!d || typeof d !== 'object') throw appErr_('ข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const moo = str_(d.Moo, 30);
      const name = str_(d.Name, 80, true, 'ชื่อหมู่บ้าน/ชุมชน');
      const year = str_(d.FiscalYear || getSettings_().fiscalYear, 4);
      const fields = {
        Zone: str_(d.Zone, 80, true, 'เขต/ตำบล'), Moo: moo, Name: name,
        DisplayName: str_(d.DisplayName, 100) || (moo ? ('หมู่ ' + moo.replace(/^หมู่\s*/, '') + ' ' + name) : name),
        FiscalYear: year, ResponsibleOfficerId: optId_(d.ResponsibleOfficerId), Active: d.Active === undefined ? true : !!d.Active
      };
      const dup = rows_('Communities').find(function (c) { return c.CommunityId !== d.CommunityId && c.DisplayName === fields.DisplayName && bool_(c.Active); });
      if (dup && fields.Active) throw appErr_('มีชุมชน/หมู่บ้าน ' + fields.DisplayName + ' อยู่แล้ว', 'DUPLICATE');
      let c;
      if (d.CommunityId) {
        c = findBy_('Communities', 'CommunityId', id_(d.CommunityId));
        if (!c) throw appErr_('ไม่พบชุมชน/หมู่บ้าน', 'NOTFOUND');
        Object.assign(c, fields, { UpdatedAt: now_(), UpdatedBy: s.username });
        update_('Communities', c);
      } else {
        c = Object.assign({ CommunityId: newId_('COM'), CreatedAt: now_(), UpdatedAt: now_(), CreatedBy: s.username, UpdatedBy: s.username }, fields);
        insert_('Communities', c);
      }
      audit_(s, d.CommunityId ? 'UPDATE' : 'CREATE', 'Community', c.CommunityId, fields.DisplayName, 'success');
      return c.CommunityId;
    });
  });
}

/* ============================== Audit / Backup ============================== */
function audit_(s, action, entity, entityId, detail, result) {
  try {
    insert_('AuditLogs', {
      LogId: newId_('LOG'), Timestamp: now_(), Username: s ? str_(s.username, 120) : '', Role: s ? (s.role || '') : '',
      Action: action, Entity: entity || '', EntityId: entityId || '', Detail: str_(detail, 500), Result: result || 'success'
    });
  } catch (e) { console.error('audit failed: ' + e); }
}

function apiListAudit(token, f) {
  return handle_(function () {
    auth_(token, ['admin']);
    f = f || {};
    const page = int_(f.page, 1, 100000, 1), size = 50;
    const q = str_(f.q, 100).toLowerCase();
    const sh = sheet_('AuditLogs');
    const headers = headers_('AuditLogs');
    const last = sh.getLastRow();
    if (last < 2) return { rows: [], total: 0, page: 1, pages: 1 };
    let rows;
    if (q) {
      rows = sh.getRange(2, 1, last - 1, headers.length).getValues().reverse()
        .filter(function (r) { return r.join(' ').toLowerCase().indexOf(q) >= 0; });
    } else {
      const total = last - 1;
      const end = total - (page - 1) * size;
      const start = Math.max(1, end - size + 1);
      if (end < 1) return { rows: [], total: total, page: page, pages: Math.ceil(total / size) };
      rows = sh.getRange(start + 1, 1, end - start + 1, headers.length).getValues().reverse();
      return { rows: rows.map(function (r) { const o = {}; headers.forEach(function (h, i) { o[h] = cellOut_(r[i]); }); return o; }), total: total, page: page, pages: Math.ceil(total / size) };
    }
    const total = rows.length;
    const slice = rows.slice((page - 1) * size, page * size);
    return { rows: slice.map(function (r) { const o = {}; headers.forEach(function (h, i) { o[h] = cellOut_(r[i]); }); return o; }), total: total, page: page, pages: Math.max(1, Math.ceil(total / size)) };
  });
}

function apiBackup(token) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    const out = { app: APP.NAME, version: 1, createdAt: now_(), sheets: {} };
    Object.keys(SCHEMA).forEach(function (name) {
      if (name === 'AuditLogs') return;
      out.sheets[name] = rows_(name).map(clean_);
    });
    audit_(s, 'BACKUP', 'System', '', 'สำรองข้อมูล', 'success');
    return out;
  });
}

function apiRestore(token, data) {
  return handle_(function () {
    const s = auth_(token, ['admin']);
    if (!data || typeof data !== 'object' || data.app !== APP.NAME || !data.sheets || typeof data.sheets !== 'object') throw appErr_('ไฟล์สำรองข้อมูลไม่ถูกต้อง');
    return withLock_(function () {
      const summary = {};
      Object.keys(SCHEMA).forEach(function (name) {
        if (name === 'AuditLogs') return;
        const incoming = data.sheets[name];
        if (!Array.isArray(incoming)) return;
        const t = table_(name);
        const key = SCHEMA[name][0];
        const map = {};
        t.rows.forEach(function (r) { map[String(r[key])] = r; });
        const ins = [], upd = [];
        incoming.slice(0, 50000).forEach(function (r) {
          if (!r || typeof r !== 'object') return;
          const id = String(r[key] || '');
          if (!id || (key !== 'Key' && !/^[A-Za-z0-9_-]{1,64}$/.test(id))) return;
          const obj = {};
          SCHEMA[name].forEach(function (h) { obj[h] = r[h] === undefined ? '' : (typeof r[h] === 'string' ? str_(r[h], 49000) : r[h]); });
          if (map[id]) { obj._row = map[id]._row; upd.push(obj); } else ins.push(obj);
        });
        updateMany_(name, upd);
        insert_(name, ins);
        summary[name] = { updated: upd.length, inserted: ins.length };
      });
      CacheService.getScriptCache().remove('bkl_settings');
      audit_(s, 'RESTORE', 'System', '', JSON.stringify(summary), 'success');
      return summary;
    });
  });
}

/* =====================================================================
 * API Bridge สำหรับรับ Request จาก GitHub Pages (CORS-safe)
 * ===================================================================== */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var fnName = payload.fn;
    var args = Array.isArray(payload.args) ? payload.args : [];

    // รายชื่อฟังก์ชันที่อนุญาตให้เรียกจากภายนอก (Whitelist)
    var ALLOWED_API = [
      'apiGetPublicInfo', 'apiLogin', 'apiLoginGoogle', 'apiLogout', 'apiBootstrap',
      'apiSaveHousehold', 'apiDeleteHousehold', 'apiImportHouseholds',
      'apiSaveResident', 'apiDeleteResident', 'apiImportResidents',
      'apiSaveHouseholdLocation', 'apiClearHouseholdLocation', 'apiImportLocations',
      'apiSaveOfficeLocation', 'apiSaveSettings', 'apiSetupSystem',
      'apiListVisits', 'apiGetVisit', 'apiSaveVisit', 'apiVoidVisit',
      'apiUploadPhoto', 'apiGetPhotos', 'apiListPhotos', 'apiUpdatePhoto', 'apiDeletePhoto',
      'apiSavePlan', 'apiSetPlanStatus', 'apiSetPlanItemStatus',
      'apiSaveFollowUp', 'apiAddFollowUpLog', 'apiGetReportData',
      'apiListUsers', 'apiSaveUser', 'apiSetUserActive', 'apiSaveOfficer',
      'apiSaveCommunity', 'apiListAudit', 'apiBackup', 'apiRestore'
    ];

    if (ALLOWED_API.indexOf(fnName) === -1 || typeof globalThis[fnName] !== 'function') {
      return jsonOut_({ ok: false, code: 'NOT_FOUND', error: 'ไม่พบฟังก์ชัน API: ' + fnName });
    }

    var result = globalThis[fnName].apply(null, args);
    return jsonOut_(result);
  } catch (err) {
    return jsonOut_({
      ok: false,
      code: 'SERVER',
      error: (err && err.message) ? err.message : String(err)
    });
  }
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
