import {
  INITIAL_ADMINS,
  INITIAL_CLIENT_MOVEMENTS,
  INITIAL_DESIGNERS,
  INITIAL_DEVICES,
  INITIAL_PROJECTS,
} from '../data/initialData';

export const DEFAULT_ADMIN_USERNAME = 'bujasim@speakerbox';
export const DEFAULT_ADMIN_PASSCODE = '12345';

export function generateWebAppEndpointSnippet(): string {
  return `// =====================================================================
// WEB APP SYNC API (No Google Sign-In Required)
// Paste this at the bottom of your existing Code.gs, Save, then:
// Deploy -> New deployment -> Web app -> Execute as: Me -> Access: Anyone
// =====================================================================

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getAllSheetData_(ss) {
  var tabNames = ['Admins', 'Projects', 'Designers', 'ClientMovements', 'DeviceAllocations', 'Settings'];
  var existingSheets = ss.getSheets().map(function(s) { return s.getName(); });
  var missingTabs = tabNames.filter(function(t) { return existingSheets.indexOf(t) === -1; });
  var tables = {};

  tabNames.forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      tables[name] = [];
      return;
    }
    tables[name] = sheet.getDataRange().getDisplayValues();
  });

  return {
    ok: true,
    spreadsheetTitle: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    sheetTitles: existingSheets,
    missingTabs: missingTabs,
    tables: tables
  };
}

function writeSingleTab_(ss, tabName, rows) {
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  } else {
    sheet.clear();
  }

  if (!rows || rows.length === 0) return;
  var numRows = rows.length;
  var numCols = rows[0].length;
  var range = sheet.getRange(1, 1, numRows, numCols);
  range.setNumberFormat('@');
  range.setValues(rows);

  var headerRange = sheet.getRange(1, 1, 1, numCols);
  headerRange
    .setFontWeight('bold')
    .setBackground('#EA580C')
    .setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    return jsonResponse_(getAllSheetData_(ss));
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (body.action === 'writeTab' && body.tabName && body.rows) {
      writeSingleTab_(ss, body.tabName, body.rows);
    } else if ((body.action === 'writeTabs' || body.action === 'syncAll') && Array.isArray(body.tabs)) {
      body.tabs.forEach(function(item) {
        if (item && item.tabName && item.rows) {
          writeSingleTab_(ss, item.tabName, item.rows);
        }
      });
    } else if (body.action === 'updatePasscode' && body.passcode) {
      var username = body.username || '${DEFAULT_ADMIN_USERNAME}';
      writeSingleTab_(ss, 'Settings', [
        ['key', 'value'],
        ['adminPasscode', String(body.passcode)],
        ['adminUsername', String(username)]
      ]);
    } else {
      return jsonResponse_({ ok: false, error: 'Unsupported action' });
    }

    SpreadsheetApp.flush();
    return jsonResponse_({
      ok: true,
      updatedAt: new Date().toISOString(),
      spreadsheetTitle: ss.getName(),
      spreadsheetUrl: ss.getUrl()
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    lock.releaseLock();
  }
}
`;
}

export function generateGoogleAppsScript(): string {
  const adminRows = INITIAL_ADMINS.map((a) => [
    a.id,
    a.name,
    a.email,
    a.department,
    a.color,
    a.avatarUrl || '',
  ]);

  const projectRows = INITIAL_PROJECTS.map((p) => [
    p.id,
    p.name,
    p.adminId,
    p.designerId || '',
    p.status,
    p.priority,
    p.projectType || 'social_media',
    p.billingCycle || '1 to 30 or 31',
    p.category || '',
    p.description || '',
    p.startDate || '',
    p.endDate || '',
    p.dueDate || '',
    p.createdAt || '',
  ]);

  const designerRows = INITIAL_DESIGNERS.map((d) => [
    d.id,
    d.name,
    d.email,
    d.role,
    d.status,
    d.phone || '',
    (d.allocatedAdminIds || []).join(', '),
    d.avatarUrl || '',
  ]);

  const movementRows = INITIAL_CLIENT_MOVEMENTS.map((m) => [
    m.id,
    m.clientType,
    m.projectName,
    m.projectId || '',
    m.adminId || '',
    m.month,
    m.date,
    m.brandType || '',
    m.projectType || '',
    m.exitReason || '',
    m.notes || '',
    m.createdAt,
  ]);

  const deviceRows = INITIAL_DEVICES.map((dev) => [
    dev.id,
    dev.adminId,
    dev.adminName || '',
    dev.deviceName,
    dev.simNumber,
    dev.deviceType || 'smartphone',
    dev.carrier || '',
    dev.imeiOrSerial || '',
    dev.status,
    dev.allocatedDate,
    dev.notes || '',
    dev.createdAt,
  ]);

  return `/**
 * Admin Project Manager - Google Sheets Database + Web App API
 * Creates all 6 tables and populates all preset dummy records:
 * Admins (${adminRows.length}), Projects (${projectRows.length}), Designers (${designerRows.length}),
 * ClientMovements (${movementRows.length}), DeviceAllocations (${deviceRows.length}), and Settings.
 *
 * Step 1: Run setupAdminProjectManagerSheet() once to create & fill all 6 tables.
 * Step 2: Click Deploy -> New deployment -> Web app -> Execute as: Me -> Access: Anyone.
 * Step 3: Copy the Web App URL into the website (no Google Login needed!).
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Admin Portal Setup')
    .addItem('Create & Seed All Tables', 'setupAdminProjectManagerSheet')
    .addToUi();
}

function setupAdminProjectManagerSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var tables = [
    {
      name: 'Admins',
      headers: ['id', 'name', 'email', 'department', 'color', 'avatarUrl'],
      rows: ${JSON.stringify(adminRows, null, 2)}
    },
    {
      name: 'Projects',
      headers: ['id', 'name', 'adminId', 'designerId', 'status', 'priority', 'projectType', 'billingCycle', 'category', 'description', 'startDate', 'endDate', 'dueDate', 'createdAt'],
      rows: ${JSON.stringify(projectRows, null, 2)}
    },
    {
      name: 'Designers',
      headers: ['id', 'name', 'email', 'role', 'status', 'phone', 'allocatedAdminIds', 'avatarUrl'],
      rows: ${JSON.stringify(designerRows, null, 2)}
    },
    {
      name: 'ClientMovements',
      headers: ['id', 'clientType', 'projectName', 'projectId', 'adminId', 'month', 'date', 'brandType', 'projectType', 'exitReason', 'notes', 'createdAt'],
      rows: ${JSON.stringify(movementRows, null, 2)}
    },
    {
      name: 'DeviceAllocations',
      headers: ['id', 'adminId', 'adminName', 'deviceName', 'simNumber', 'deviceType', 'carrier', 'imeiOrSerial', 'status', 'allocatedDate', 'notes', 'createdAt'],
      rows: ${JSON.stringify(deviceRows, null, 2)}
    },
    {
      name: 'Settings',
      headers: ['key', 'value'],
      rows: [
        ['adminPasscode', '${DEFAULT_ADMIN_PASSCODE}'],
        ['adminUsername', '${DEFAULT_ADMIN_USERNAME}']
      ]
    }
  ];

  tables.forEach(function(table) {
    writeSingleTab_(ss, table.name, [table.headers].concat(table.rows));
    var sheet = ss.getSheetByName(table.name);
    if (sheet) {
      sheet.autoResizeColumns(1, table.headers.length);
    }
  });

  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  ss.setActiveSheet(ss.getSheetByName('Admins'));
  SpreadsheetApp.flush();
}

${generateWebAppEndpointSnippet()}`;
}
