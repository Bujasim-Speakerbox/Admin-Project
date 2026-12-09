import {
  Admin,
  BillingCycle,
  ClientMovement,
  ClientMovementType,
  Designer,
  DeviceAllocation,
  DeviceType,
  Project,
  ProjectPriority,
  ProjectScope,
  PROJECT_SCOPES,
  ProjectStatus,
  ProjectType,
  TeamMember,
} from '../types';
import {
  DEFAULT_ADMIN_PASSCODE,
  DEFAULT_ADMIN_USERNAME,
  DEFAULT_SECTION_PASSCODE,
  DEFAULT_CLIENT_MOVEMENT_PASSCODE,
  DEFAULT_DEVICE_ALLOCATION_PASSCODE,
  DEFAULT_TEAM_DETAILS_PASSCODE,
} from '../utils/appsScriptTemplate';

export const SHEET_TABS = {
  ADMINS: 'Admins',
  PROJECTS: 'Projects',
  DESIGNERS: 'Designers',
  MOVEMENTS: 'ClientMovements',
  DEVICES: 'DeviceAllocations',
  TEAM: 'TeamDetails',
  SETTINGS: 'Settings',
} as const;

export const REQUIRED_TAB_NAMES = [
  SHEET_TABS.ADMINS,
  SHEET_TABS.PROJECTS,
  SHEET_TABS.DESIGNERS,
  SHEET_TABS.MOVEMENTS,
  SHEET_TABS.DEVICES,
  SHEET_TABS.TEAM,
  SHEET_TABS.SETTINGS,
] as const;

export const TAB_HEADERS: Record<string, string[]> = {
  [SHEET_TABS.ADMINS]: ['id', 'name', 'email', 'department', 'color', 'avatarUrl'],
  [SHEET_TABS.PROJECTS]: [
    'id',
    'name',
    'adminId',
    'designerId',
    'status',
    'priority',
    'projectType',
    'billingCycle',
    'category',
    'description',
    'scopes',
    'scopeDeliverables',
    'startDate',
    'endDate',
    'dueDate',
    'createdAt',
  ],
  [SHEET_TABS.DESIGNERS]: [
    'id',
    'name',
    'email',
    'role',
    'status',
    'phone',
    'allocatedAdminIds',
    'avatarUrl',
  ],
  [SHEET_TABS.MOVEMENTS]: [
    'id',
    'clientType',
    'projectName',
    'projectId',
    'adminId',
    'month',
    'date',
    'brandType',
    'projectType',
    'exitReason',
    'notes',
    'createdAt',
  ],
  [SHEET_TABS.DEVICES]: [
    'id',
    'adminId',
    'adminName',
    'deviceName',
    'simNumber',
    'deviceType',
    'carrier',
    'imeiOrSerial',
    'status',
    'allocatedDate',
    'notes',
    'createdAt',
  ],
  [SHEET_TABS.TEAM]: [
    'id',
    'name',
    'designation',
    'contactPersonal',
    'contactOffice',
    'mailId',
    'address',
    'createdAt',
  ],
  [SHEET_TABS.SETTINGS]: ['key', 'value'],
};

export interface SectionPasscodes {
  admin: string;
  clients: string;
  devices: string;
  team: string;
}

export interface WorkspaceSheetData {
  admins: Admin[];
  projects: Project[];
  designers: Designer[];
  movements: ClientMovement[];
  devices: DeviceAllocation[];
  teamMembers: TeamMember[];
  passcodes: SectionPasscodes;
  username: string;
}

export interface WebAppMetadata {
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
  missingTabs: string[];
  unfetchedTabs: string[];
}

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/)?macros\/s\/[a-zA-Z0-9_-]+\/exec(?:[?#].*)?$|^https:\/\/script\.google\.com\/a\/macros\/[^/]+\/s\/[a-zA-Z0-9_-]+\/exec(?:[?#].*)?$/.test(
    trimmed
  );
}

export async function fetchSharedSheetConfig(): Promise<string> {
  try {
    const res = await fetch('/api/sheet-config', {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return '';
    const json = (await res.json()) as { ok?: boolean; webAppUrl?: string };
    if (json?.ok && typeof json.webAppUrl === 'string' && isValidAppsScriptUrl(json.webAppUrl)) {
      return json.webAppUrl.trim();
    }
  } catch {
    // Ignore when backend config endpoint is unavailable
  }
  return '';
}

export async function saveSharedSheetConfig(webAppUrl: string): Promise<void> {
  try {
    await fetch('/api/sheet-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webAppUrl: webAppUrl.trim() }),
    });
  } catch {
    // Ignore when backend config endpoint is unavailable
  }
}

// --- Serializers ---
function serializeAdmins(admins: Admin[]): string[][] {
  return [
    TAB_HEADERS[SHEET_TABS.ADMINS],
    ...admins.map((a) => [
      a.id || '',
      a.name || '',
      a.email || '',
      a.department || '',
      a.color || '#f97316',
      a.avatarUrl || '',
    ]),
  ];
}

function serializeProjects(projects: Project[]): string[][] {
  return [
    TAB_HEADERS[SHEET_TABS.PROJECTS],
    ...projects.map((p) => [
      p.id || '',
      p.name || '',
      p.adminId || '',
      p.designerId || '',
      p.status || 'Active',
      p.priority || 'Execution',
      p.projectType || 'social_media',
      p.billingCycle || '1 to 30 or 31',
      p.category || '',
      p.description || '',
      Array.isArray(p.scopes) ? p.scopes.join(', ') : '',
      p.scopeDeliverables && Object.keys(p.scopeDeliverables).length > 0
        ? JSON.stringify(p.scopeDeliverables)
        : '',
      p.startDate || '',
      p.endDate || '',
      p.dueDate || '',
      p.createdAt || new Date().toISOString().split('T')[0],
    ]),
  ];
}

function serializeDesigners(designers: Designer[]): string[][] {
  return [
    TAB_HEADERS[SHEET_TABS.DESIGNERS],
    ...designers.map((d) => [
      d.id || '',
      d.name || '',
      d.email || '',
      d.role || '',
      d.status || 'Available',
      d.phone || '',
      Array.isArray(d.allocatedAdminIds) ? d.allocatedAdminIds.join(', ') : '',
      d.avatarUrl || '',
    ]),
  ];
}

function serializeMovements(movements: ClientMovement[]): string[][] {
  return [
    TAB_HEADERS[SHEET_TABS.MOVEMENTS],
    ...movements.map((m) => [
      m.id || '',
      m.clientType || 'onboarded',
      m.projectName || '',
      m.projectId || '',
      m.adminId || '',
      m.month || '',
      m.date || '',
      m.brandType || '',
      m.projectType || '',
      m.exitReason || '',
      m.notes || '',
      m.createdAt || new Date().toISOString(),
    ]),
  ];
}

function serializeDevices(devices: DeviceAllocation[]): string[][] {
  return [
    TAB_HEADERS[SHEET_TABS.DEVICES],
    ...devices.map((dev) => [
      dev.id || '',
      dev.adminId || '',
      dev.adminName || '',
      dev.deviceName || '',
      dev.simNumber || '',
      dev.deviceType || 'smartphone',
      dev.carrier || '',
      dev.imeiOrSerial || '',
      dev.status || 'Active',
      dev.allocatedDate || '',
      dev.notes || '',
      dev.createdAt || new Date().toISOString(),
    ]),
  ];
}

function serializeTeamMembers(teamMembers: TeamMember[]): string[][] {
  return [
    TAB_HEADERS[SHEET_TABS.TEAM],
    ...teamMembers.map((member) => [
      member.id || '',
      member.name || '',
      member.designation || '',
      member.contactPersonal || '',
      member.contactOffice || '',
      member.mailId || '',
      member.address || '',
      member.createdAt || new Date().toISOString(),
    ]),
  ];
}

function serializeSettings(passcodes: SectionPasscodes, username: string): string[][] {
  const sharedSectionPasscode =
    passcodes.clients || passcodes.devices || passcodes.team || DEFAULT_SECTION_PASSCODE;
  return [
    TAB_HEADERS[SHEET_TABS.SETTINGS],
    ['adminPasscode', passcodes.admin || DEFAULT_ADMIN_PASSCODE],
    ['sectionPasscode', sharedSectionPasscode],
    ['clientMovementPasscode', sharedSectionPasscode],
    ['deviceAllocationPasscode', sharedSectionPasscode],
    ['teamDetailsPasscode', sharedSectionPasscode],
    ['adminUsername', username || DEFAULT_ADMIN_USERNAME],
  ];
}

// --- Deserializers ---
function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function rowsToObjects(
  values?: string[][],
  expectedHeaders: string[] = []
): Array<Record<string, string>> {
  if (!values || values.length < 2) return [];
  const canonicalByNormalized = new Map<string, string>();
  expectedHeaders.forEach((h) => {
    canonicalByNormalized.set(normalizeHeaderKey(h), h);
  });

  const headers = values[0].map((rawHeader) => {
    const trimmed = String(rawHeader || '').trim();
    if (!trimmed) return '';
    if (expectedHeaders.includes(trimmed)) return trimmed;
    return canonicalByNormalized.get(normalizeHeaderKey(trimmed)) || trimmed;
  });

  return values
    .slice(1)
    .filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''))
    .map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        if (h) {
          obj[h] = row[idx] !== undefined && row[idx] !== null ? String(row[idx]).trim() : '';
        }
      });
      return obj;
    });
}

function parseAdmins(values?: string[][]): Admin[] {
  return rowsToObjects(values, TAB_HEADERS[SHEET_TABS.ADMINS])
    .filter((r) => r.id || r.name)
    .map((r, i) => ({
      id: r.id || `admin-${i + 1}`,
      name: r.name || 'Admin',
      email: r.email || '',
      department: r.department || 'Operations',
      color: /^#[0-9a-fA-F]{3,8}$/.test(r.color) ? r.color : '#f97316',
      avatarUrl: r.avatarUrl || undefined,
    }));
}

function parseProjects(values?: string[][]): Project[] {
  const validStatuses: ProjectStatus[] = ['Active', 'In Progress', 'On Hold', 'Completed'];
  const validPartnerships: ProjectPriority[] = [
    'Execution',
    'Content',
    'Strategic',
    'Leadership',
  ];
  const validTypes: ProjectType[] = ['social_media', 'branding'];
  const validCycles: BillingCycle[] = [
    '1 to 30 or 31',
    '5 to 5',
    '10 to 10',
    '15 to 15',
    '20 to 20',
    '25 to 25',
  ];

  const normalizePartnership = (val: string): ProjectPriority => {
    if (validPartnerships.includes(val as ProjectPriority)) {
      return val as ProjectPriority;
    }
    if (val === 'Leadership Partnership' || val === 'High') return 'Leadership';
    if (val === 'Strategic Partnership' || val === 'Medium') return 'Strategic';
    if (val === 'Content Partnership') return 'Content';
    return 'Execution';
  };

  const parseScopeList = (raw?: string): ProjectScope[] => {
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is ProjectScope =>
        PROJECT_SCOPES.includes(s as ProjectScope)
      );
  };

  const parseScopeDeliverables = (
    raw?: string
  ): Partial<Record<ProjectScope, string>> | undefined => {
    if (!raw) return undefined;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return undefined;
      const result: Partial<Record<ProjectScope, string>> = {};
      PROJECT_SCOPES.forEach((scope) => {
        const val = (parsed as Record<string, unknown>)[scope];
        if (typeof val === 'string' && val.trim()) {
          result[scope] = val.trim();
        }
      });
      return Object.keys(result).length > 0 ? result : undefined;
    } catch {
      return undefined;
    }
  };

  return rowsToObjects(values, TAB_HEADERS[SHEET_TABS.PROJECTS])
    .filter((r) => r.id || r.name)
    .map((r, i) => ({
      id: r.id || `proj-${i + 1}`,
      name: r.name || 'Untitled Project',
      adminId: r.adminId || '',
      designerId: r.designerId || undefined,
      status: validStatuses.includes(r.status as ProjectStatus)
        ? (r.status as ProjectStatus)
        : 'Active',
      priority: normalizePartnership(r.priority),
      projectType: validTypes.includes(r.projectType as ProjectType)
        ? (r.projectType as ProjectType)
        : 'social_media',
      billingCycle: validCycles.includes(r.billingCycle as BillingCycle)
        ? (r.billingCycle as BillingCycle)
        : '1 to 30 or 31',
      category: r.category || undefined,
      description: r.description || undefined,
      scopes: parseScopeList(r.scopes),
      scopeDeliverables: parseScopeDeliverables(r.scopeDeliverables),
      startDate: r.startDate || undefined,
      endDate: r.endDate || undefined,
      dueDate: r.dueDate || undefined,
      createdAt: r.createdAt || new Date().toISOString().split('T')[0],
    }));
}

function parseDesigners(values?: string[][]): Designer[] {
  const validStatuses = ['Available', 'Busy', 'On Leave'];
  return rowsToObjects(values, TAB_HEADERS[SHEET_TABS.DESIGNERS])
    .filter((r) => r.id || r.name)
    .map((r, i) => ({
      id: r.id || `des-${i + 1}`,
      name: r.name || 'Designer',
      email: r.email || '',
      role: r.role || 'Designer',
      status: validStatuses.includes(r.status)
        ? (r.status as Designer['status'])
        : 'Available',
      phone: r.phone || undefined,
      allocatedAdminIds: r.allocatedAdminIds
        ? r.allocatedAdminIds
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      avatarUrl: r.avatarUrl || undefined,
    }));
}

function parseMovements(values?: string[][]): ClientMovement[] {
  return rowsToObjects(values, TAB_HEADERS[SHEET_TABS.MOVEMENTS])
    .filter((r) => r.id || r.projectName)
    .map((r, i) => {
      const clientType: ClientMovementType =
        r.clientType === 'exit' ? 'exit' : 'onboarded';
      const projectType: ProjectType | undefined =
        r.projectType === 'social_media' || r.projectType === 'branding'
          ? r.projectType
          : undefined;

      return {
        id: r.id || `cm-${i + 1}`,
        clientType,
        projectName: r.projectName || '',
        projectId: r.projectId || undefined,
        adminId: r.adminId || undefined,
        month: r.month || (r.date ? r.date.slice(0, 7) : ''),
        date: r.date || '',
        brandType: r.brandType || undefined,
        projectType,
        exitReason: r.exitReason || undefined,
        notes: r.notes || undefined,
        createdAt: r.createdAt || new Date().toISOString(),
      };
    });
}

function parseDevices(values?: string[][]): DeviceAllocation[] {
  const validTypes: DeviceType[] = [
    'smartphone',
    'laptop',
    'tablet',
    'hotspot',
    'other',
  ];
  const validStatuses = ['Active', 'Spare', 'In Repair', 'Returned'];

  return rowsToObjects(values, TAB_HEADERS[SHEET_TABS.DEVICES])
    .filter((r) => r.id || r.deviceName)
    .map((r, i) => ({
      id: r.id || `dev-${i + 1}`,
      adminId: r.adminId || '',
      adminName: r.adminName || undefined,
      deviceName: r.deviceName || '',
      simNumber: r.simNumber || '',
      deviceType: validTypes.includes(r.deviceType as DeviceType)
        ? (r.deviceType as DeviceType)
        : 'smartphone',
      carrier: r.carrier || undefined,
      imeiOrSerial: r.imeiOrSerial || undefined,
      status: validStatuses.includes(r.status)
        ? (r.status as DeviceAllocation['status'])
        : 'Active',
      allocatedDate: r.allocatedDate || '',
      notes: r.notes || undefined,
      createdAt: r.createdAt || new Date().toISOString(),
    }));
}

function parseTeamMembers(values?: string[][]): TeamMember[] {
  return rowsToObjects(values, TAB_HEADERS[SHEET_TABS.TEAM])
    .filter((r) => r.id || r.name)
    .map((r, i) => ({
      id: r.id || `team-${i + 1}`,
      name: r.name || '',
      designation: r.designation || '',
      contactPersonal: r.contactPersonal || '',
      contactOffice: r.contactOffice || '',
      mailId: r.mailId || '',
      address: r.address || '',
      createdAt: r.createdAt || new Date().toISOString(),
    }));
}

function parseSettings(values?: string[][]): {
  passcodes: Partial<SectionPasscodes>;
  username: string | null;
} {
  const rows = rowsToObjects(values, TAB_HEADERS[SHEET_TABS.SETTINGS]);
  const readKey = (key: string) => {
    const entry = rows.find((r) => r.key === key);
    return entry?.value && entry.value.length >= 4 ? entry.value : undefined;
  };
  const userEntry = rows.find((r) => r.key === 'adminUsername');

  const sharedSectionPasscode =
    readKey('sectionPasscode') || readKey('clientMovementPasscode');

  return {
    passcodes: {
      admin: readKey('adminPasscode'),
      clients: sharedSectionPasscode,
      devices: sharedSectionPasscode,
      team: sharedSectionPasscode,
    },
    username: userEntry?.value ? userEntry.value.trim() : null,
  };
}

interface AppsScriptGetResponse {
  ok: boolean;
  error?: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  sheetTitles?: string[];
  missingTabs?: string[];
  tables?: Record<string, string[][]>;
}

interface AppsScriptPostResponse {
  ok: boolean;
  error?: string;
  updatedAt?: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
}

async function requestAppsScript<T extends { ok: boolean; error?: string }>(
  webAppUrl: string,
  method: 'GET' | 'POST',
  payload?: Record<string, unknown>
): Promise<T> {
  const cleanUrl = webAppUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error(
      'Invalid Apps Script Web App URL. It must start with https://script.google.com/macros/s/.../exec.'
    );
  }

  let shouldFallbackDirect = false;

  try {
    const proxyRes = await fetch('/api/sheets-proxy', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: cleanUrl,
        method,
        payload,
      }),
    });

    if (proxyRes.status === 404 || proxyRes.status >= 500) {
      shouldFallbackDirect = true;
    } else {
      const proxyText = await proxyRes.text();
      let parsedProxy: T | null = null;
      try {
        parsedProxy = JSON.parse(proxyText) as T;
      } catch {
        shouldFallbackDirect = true;
      }

      if (!shouldFallbackDirect && parsedProxy) {
        if (!proxyRes.ok || !parsedProxy.ok) {
          throw new Error(
            parsedProxy.error ||
              `Google Apps Script request failed (${proxyRes.status})`
          );
        }

        return parsedProxy;
      }
    }
  } catch (err) {
    if (!shouldFallbackDirect) {
      if (err instanceof TypeError) {
        shouldFallbackDirect = true;
      } else {
        throw err;
      }
    }
  }

  // Fallback direct browser fetch when running without backend proxy
  const separator = cleanUrl.includes('?') ? '&' : '?';
  const targetUrl =
    method === 'GET' ? `${cleanUrl}${separator}_ts=${Date.now()}` : cleanUrl;

  let res: Response;
  try {
    res = await fetch(targetUrl, {
      method,
      redirect: 'follow',
      credentials: 'omit',
      ...(method === 'POST'
        ? {
            headers: {
              'Content-Type': 'text/plain;charset=utf-8',
            },
            body: JSON.stringify(payload ?? {}),
          }
        : {}),
    });
  } catch {
    throw new Error(
      'Unable to reach the Google Sheet Web App URL. Verify your internet connection and confirm the Apps Script Web App is deployed with "Execute as: Me" and "Who has access: Anyone".'
    );
  }

  const text = await res.text();
  let parsed: T;
  try {
    parsed = JSON.parse(text) as T;
  } catch {
    throw new Error(
      method === 'POST'
        ? 'Invalid response from Google Apps Script. Make sure "Who has access" is set to "Anyone" and you updated doPost(e).'
        : 'Could not read JSON from that URL. Verify you deployed as Web app with "Who has access: Anyone" and added doGet(e).'
    );
  }

  if (!res.ok || !parsed.ok) {
    throw new Error(parsed.error || `Apps Script request failed (${res.status})`);
  }

  return parsed;
}

async function postToAppsScript(
  webAppUrl: string,
  payload: Record<string, unknown>
): Promise<AppsScriptPostResponse> {
  return requestAppsScript<AppsScriptPostResponse>(webAppUrl, 'POST', payload);
}

// --- Load all data from Apps Script Web App URL (No Google Login required) ---
export async function loadWorkspaceFromWebApp(webAppUrl: string): Promise<{
  metadata: WebAppMetadata;
  data: Partial<WorkspaceSheetData>;
}> {
  const json = await requestAppsScript<AppsScriptGetResponse>(webAppUrl, 'GET');

  const tables = json.tables || {};
  const rawMissingTabs = Array.isArray(json.missingTabs) ? json.missingTabs : [];
  const sheetTitles = Array.isArray(json.sheetTitles) ? json.sheetTitles : [];
  const missingTabs =
    sheetTitles.length > 0
      ? REQUIRED_TAB_NAMES.filter((tab) => !sheetTitles.includes(tab))
      : rawMissingTabs;
  const unfetchedTabs = REQUIRED_TAB_NAMES.filter(
    (tab) => !missingTabs.includes(tab) && !Array.isArray(tables[tab])
  );
  const data: Partial<WorkspaceSheetData> = {};

  if (!missingTabs.includes(SHEET_TABS.ADMINS) && Array.isArray(tables[SHEET_TABS.ADMINS])) {
    data.admins = parseAdmins(tables[SHEET_TABS.ADMINS]);
  }
  if (!missingTabs.includes(SHEET_TABS.PROJECTS) && Array.isArray(tables[SHEET_TABS.PROJECTS])) {
    data.projects = parseProjects(tables[SHEET_TABS.PROJECTS]);
  }
  if (!missingTabs.includes(SHEET_TABS.DESIGNERS) && Array.isArray(tables[SHEET_TABS.DESIGNERS])) {
    data.designers = parseDesigners(tables[SHEET_TABS.DESIGNERS]);
  }
  if (!missingTabs.includes(SHEET_TABS.MOVEMENTS) && Array.isArray(tables[SHEET_TABS.MOVEMENTS])) {
    data.movements = parseMovements(tables[SHEET_TABS.MOVEMENTS]);
  }
  if (!missingTabs.includes(SHEET_TABS.DEVICES) && Array.isArray(tables[SHEET_TABS.DEVICES])) {
    data.devices = parseDevices(tables[SHEET_TABS.DEVICES]);
  }
  if (!missingTabs.includes(SHEET_TABS.TEAM) && Array.isArray(tables[SHEET_TABS.TEAM])) {
    data.teamMembers = parseTeamMembers(tables[SHEET_TABS.TEAM]);
  }
  if (!missingTabs.includes(SHEET_TABS.SETTINGS) && tables[SHEET_TABS.SETTINGS]?.length) {
    const settings = parseSettings(tables[SHEET_TABS.SETTINGS]);
    const sectionPass =
      settings.passcodes.clients ||
      settings.passcodes.devices ||
      settings.passcodes.team ||
      DEFAULT_SECTION_PASSCODE;
    if (
      settings.passcodes.admin ||
      settings.passcodes.clients ||
      settings.passcodes.devices ||
      settings.passcodes.team
    ) {
      data.passcodes = {
        admin: settings.passcodes.admin || DEFAULT_ADMIN_PASSCODE,
        clients: sectionPass,
        devices: sectionPass,
        team: sectionPass,
      };
    }
    if (settings.username) data.username = settings.username;
  }

  // If rows were added manually in the sheet using Admin names instead of IDs, map them cleanly
  if (data.admins && data.admins.length > 0) {
    const adminIds = new Set(data.admins.map((a) => a.id));
    const adminIdByName = new Map<string, string>();
    data.admins.forEach((a) => {
      if (a.name) adminIdByName.set(a.name.trim().toLowerCase(), a.id);
    });
    const resolveAdminId = (val?: string) => {
      if (!val) return '';
      if (adminIds.has(val)) return val;
      return adminIdByName.get(val.trim().toLowerCase()) || val;
    };

    if (data.projects) {
      data.projects = data.projects.map((p) => ({
        ...p,
        adminId: resolveAdminId(p.adminId),
      }));
    }
    if (data.movements) {
      data.movements = data.movements.map((m) => ({
        ...m,
        adminId: m.adminId ? resolveAdminId(m.adminId) : undefined,
      }));
    }
    if (data.devices) {
      data.devices = data.devices.map((d) => ({
        ...d,
        adminId: resolveAdminId(d.adminId) || resolveAdminId(d.adminName),
      }));
    }
  }

  return {
    metadata: {
      spreadsheetTitle: json.spreadsheetTitle || 'Connected Google Sheet',
      spreadsheetUrl: json.spreadsheetUrl || '',
      sheetTitles,
      missingTabs,
      unfetchedTabs,
    },
    data,
  };
}

// --- Write Helpers ---
export async function writeAdminsToSheet(webAppUrl: string, admins: Admin[]) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.ADMINS,
    rows: serializeAdmins(admins),
  });
}

export async function writeProjectsToSheet(webAppUrl: string, projects: Project[]) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.PROJECTS,
    rows: serializeProjects(projects),
  });
}

export async function writeAdminsAndProjectsToSheet(
  webAppUrl: string,
  admins: Admin[],
  projects: Project[]
) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTabs',
    tabs: [
      { tabName: SHEET_TABS.ADMINS, rows: serializeAdmins(admins) },
      { tabName: SHEET_TABS.PROJECTS, rows: serializeProjects(projects) },
    ],
  });
}

export async function writeProjectsAndMovementsToSheet(
  webAppUrl: string,
  projects: Project[],
  movements: ClientMovement[]
) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTabs',
    tabs: [
      { tabName: SHEET_TABS.PROJECTS, rows: serializeProjects(projects) },
      { tabName: SHEET_TABS.MOVEMENTS, rows: serializeMovements(movements) },
    ],
  });
}

export async function writeDesignersToSheet(webAppUrl: string, designers: Designer[]) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.DESIGNERS,
    rows: serializeDesigners(designers),
  });
}

export async function writeMovementsToSheet(
  webAppUrl: string,
  movements: ClientMovement[]
) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.MOVEMENTS,
    rows: serializeMovements(movements),
  });
}

export async function writeDevicesToSheet(
  webAppUrl: string,
  devices: DeviceAllocation[]
) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.DEVICES,
    rows: serializeDevices(devices),
  });
}

export async function writeTeamMembersToSheet(
  webAppUrl: string,
  teamMembers: TeamMember[]
) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.TEAM,
    rows: serializeTeamMembers(teamMembers),
  });
}

export async function writePasscodesToSheet(
  webAppUrl: string,
  passcodes: SectionPasscodes,
  username: string = DEFAULT_ADMIN_USERNAME
) {
  await postToAppsScript(webAppUrl, {
    action: 'writeTab',
    tabName: SHEET_TABS.SETTINGS,
    rows: serializeSettings(passcodes, username),
  });
}

export async function syncAllDataToSheet(
  webAppUrl: string,
  data: WorkspaceSheetData
): Promise<void> {
  await postToAppsScript(webAppUrl, {
    action: 'syncAll',
    tabs: [
      { tabName: SHEET_TABS.ADMINS, rows: serializeAdmins(data.admins) },
      { tabName: SHEET_TABS.PROJECTS, rows: serializeProjects(data.projects) },
      { tabName: SHEET_TABS.DESIGNERS, rows: serializeDesigners(data.designers) },
      { tabName: SHEET_TABS.MOVEMENTS, rows: serializeMovements(data.movements) },
      { tabName: SHEET_TABS.DEVICES, rows: serializeDevices(data.devices) },
      { tabName: SHEET_TABS.TEAM, rows: serializeTeamMembers(data.teamMembers) },
      {
        tabName: SHEET_TABS.SETTINGS,
        rows: serializeSettings(data.passcodes, data.username),
      },
    ],
  });
}

export async function clearAllDataInSheet(
  webAppUrl: string,
  passcodes: SectionPasscodes = {
    admin: DEFAULT_ADMIN_PASSCODE,
    clients: DEFAULT_CLIENT_MOVEMENT_PASSCODE,
    devices: DEFAULT_DEVICE_ALLOCATION_PASSCODE,
    team: DEFAULT_TEAM_DETAILS_PASSCODE,
  },
  username: string = DEFAULT_ADMIN_USERNAME
): Promise<void> {
  await syncAllDataToSheet(webAppUrl, {
    admins: [],
    projects: [],
    designers: [],
    movements: [],
    devices: [],
    teamMembers: [],
    passcodes,
    username,
  });
}
