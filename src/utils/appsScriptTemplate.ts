export const DEFAULT_ADMIN_USERNAME = 'bujasim@speakerbox';
export const DEFAULT_ADMIN_PASSCODE = '12345';
export const DEFAULT_SECTION_PASSCODE = '23456';
export const DEFAULT_CLIENT_MOVEMENT_PASSCODE = DEFAULT_SECTION_PASSCODE;
export const DEFAULT_DEVICE_ALLOCATION_PASSCODE = DEFAULT_SECTION_PASSCODE;
export const DEFAULT_TEAM_DETAILS_PASSCODE = DEFAULT_SECTION_PASSCODE;

export function generateWebAppEndpointSnippet(): string {
  return `// =====================================================================
// WEB APP SYNC API + CLEAR SHEET HELPER (No Google Sign-In Required)
// Paste/replace this at the bottom of your existing Code.gs, Save, then:
// Deploy -> Manage deployments -> Edit (pencil) -> Version: New version -> Deploy
// (or Deploy -> New deployment -> Web app -> Execute as: Me -> Access: Anyone)
// =====================================================================

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getAllSheetData_(ss) {
  var tabNames = ['Admins', 'Projects', 'Designers', 'ClientMovements', 'DeviceAllocations', 'TeamDetails', 'Settings'];
  var sheets = ss.getSheets();
  var existingSheets = sheets.map(function(s) { return s.getName(); });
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

  sheets.forEach(function(sheet) {
    var name = sheet.getName();
    if (!Object.prototype.hasOwnProperty.call(tables, name)) {
      tables[name] = sheet.getDataRange().getDisplayValues();
    }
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

function clearAllSheetData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var emptyTables = [
    { name: 'Admins', headers: ['id', 'name', 'email', 'department', 'color', 'avatarUrl'] },
    { name: 'Projects', headers: ['id', 'name', 'adminId', 'designerId', 'status', 'priority', 'projectType', 'billingCycle', 'category', 'description', 'scopes', 'scopeDeliverables', 'startDate', 'endDate', 'dueDate', 'createdAt'] },
    { name: 'Designers', headers: ['id', 'name', 'email', 'role', 'status', 'phone', 'allocatedAdminIds', 'avatarUrl'] },
    { name: 'ClientMovements', headers: ['id', 'clientType', 'projectName', 'projectId', 'adminId', 'month', 'date', 'brandType', 'projectType', 'exitReason', 'notes', 'createdAt'] },
    { name: 'DeviceAllocations', headers: ['id', 'adminId', 'adminName', 'deviceName', 'simNumber', 'deviceType', 'carrier', 'imeiOrSerial', 'status', 'allocatedDate', 'notes', 'createdAt'] },
    { name: 'TeamDetails', headers: ['id', 'name', 'designation', 'contactPersonal', 'contactOffice', 'mailId', 'address', 'createdAt'] }
  ];

  emptyTables.forEach(function(table) {
    writeSingleTab_(ss, table.name, [table.headers]);
  });

  SpreadsheetApp.flush();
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
    } else if (body.action === 'clearAllData') {
      clearAllSheetData();
    } else if (body.action === 'updatePasscode' && body.passcode) {
      var username = body.username || '${DEFAULT_ADMIN_USERNAME}';
      var sectionPass = String(body.sectionPasscode || body.clientMovementPasscode || '${DEFAULT_SECTION_PASSCODE}');
      writeSingleTab_(ss, 'Settings', [
        ['key', 'value'],
        ['adminPasscode', String(body.passcode)],
        ['sectionPasscode', sectionPass],
        ['clientMovementPasscode', String(body.clientMovementPasscode || sectionPass)],
        ['deviceAllocationPasscode', String(body.deviceAllocationPasscode || sectionPass)],
        ['teamDetailsPasscode', String(body.teamDetailsPasscode || sectionPass)],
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
  return `/**
 * Admin Project Manager - Google Sheets Database + Web App API
 * Creates clean empty tables ready for your own data:
 * Admins, Projects, Designers, ClientMovements, DeviceAllocations, TeamDetails, and Settings.
 *
 * Step 1: Run setupAdminProjectManagerSheet() once to create clean header-only tables
 *         (or run clearAllSheetData() anytime to clear existing sample rows while keeping Settings).
 * Step 2: Click Deploy -> New deployment -> Web app -> Execute as: Me -> Access: Anyone.
 * Step 3: Copy the Web App URL into the website (no Google Login needed!).
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Admin Portal Setup')
    .addItem('Initialize Empty Tables', 'setupAdminProjectManagerSheet')
    .addItem('Clear All Data (Keep Settings)', 'clearAllSheetData')
    .addToUi();
}

function setupAdminProjectManagerSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var tables = [
    {
      name: 'Admins',
      headers: ['id', 'name', 'email', 'department', 'color', 'avatarUrl'],
      rows: []
    },
    {
      name: 'Projects',
      headers: ['id', 'name', 'adminId', 'designerId', 'status', 'priority', 'projectType', 'billingCycle', 'category', 'description', 'scopes', 'scopeDeliverables', 'startDate', 'endDate', 'dueDate', 'createdAt'],
      rows: []
    },
    {
      name: 'Designers',
      headers: ['id', 'name', 'email', 'role', 'status', 'phone', 'allocatedAdminIds', 'avatarUrl'],
      rows: []
    },
    {
      name: 'ClientMovements',
      headers: ['id', 'clientType', 'projectName', 'projectId', 'adminId', 'month', 'date', 'brandType', 'projectType', 'exitReason', 'notes', 'createdAt'],
      rows: []
    },
    {
      name: 'DeviceAllocations',
      headers: ['id', 'adminId', 'adminName', 'deviceName', 'simNumber', 'deviceType', 'carrier', 'imeiOrSerial', 'status', 'allocatedDate', 'notes', 'createdAt'],
      rows: []
    },
    {
      name: 'TeamDetails',
      headers: ['id', 'name', 'designation', 'contactPersonal', 'contactOffice', 'mailId', 'address', 'createdAt'],
      rows: []
    },
    {
      name: 'Settings',
      headers: ['key', 'value'],
      rows: [
        ['adminPasscode', '${DEFAULT_ADMIN_PASSCODE}'],
        ['sectionPasscode', '${DEFAULT_SECTION_PASSCODE}'],
        ['clientMovementPasscode', '${DEFAULT_CLIENT_MOVEMENT_PASSCODE}'],
        ['deviceAllocationPasscode', '${DEFAULT_DEVICE_ALLOCATION_PASSCODE}'],
        ['teamDetailsPasscode', '${DEFAULT_TEAM_DETAILS_PASSCODE}'],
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
