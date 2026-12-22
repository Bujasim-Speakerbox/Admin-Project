import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  SHEET_TABS,
  isValidAppsScriptUrl,
  fetchSharedSheetConfig,
  saveSharedSheetConfig,
  loadWorkspaceFromWebApp,
  writeAdminsToSheet,
  writeProjectsToSheet,
  writeAdminsAndProjectsToSheet,
  writeProjectsAndMovementsToSheet,
  writeDesignersToSheet,
  writeMovementsToSheet,
  writeDevicesToSheet,
  writeTeamMembersToSheet,
  writePasscodesToSheet,
  SectionPasscodes,
  syncAllDataToSheet,
  clearAllDataInSheet,
} from './services/googleSheetsSync';
import {
  DEFAULT_ADMIN_PASSCODE,
  DEFAULT_ADMIN_USERNAME,
  DEFAULT_SECTION_PASSCODE,
} from './utils/appsScriptTemplate';
import { Navbar } from './components/Navbar';
import { StatsBar } from './components/StatsBar';
import { AdminCard } from './components/AdminCard';
import { AdminKanbanBoard } from './components/AdminKanbanBoard';
import { ProjectsView } from './components/ProjectsView';
import { ScopeManagementView } from './components/ScopeManagementView';
import { ClientMovementView } from './components/ClientMovementView';
import { DeviceAllocationView } from './components/DeviceAllocationView';
import { TeamDetailsView } from './components/TeamDetailsView';
import { AdminModal } from './components/modals/AdminModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { DesignerModal } from './components/modals/DesignerModal';
import { ClientMovementModal } from './components/modals/ClientMovementModal';
import { DeviceModal } from './components/modals/DeviceModal';
import { TeamMemberModal } from './components/modals/TeamMemberModal';
import { AdminLoginModal } from './components/modals/AdminLoginModal';
import { ChangePasswordModal, PasscodeTarget } from './components/modals/ChangePasswordModal';
import { ConfirmDeleteModal } from './components/modals/ConfirmDeleteModal';
import {
  GoogleSheetsModal,
  SheetConnectionStatus,
} from './components/modals/GoogleSheetsModal';
import { SectionLockScreen } from './components/SectionLockScreen';
import { AdminDesignerAllotment } from './components/AdminDesignerAllotment';
import { ActiveTab, Admin, BillingCycle, Project, ProjectScope, ProjectStatus, Designer, ProjectType, ClientMovement, ClientMovementType, DeviceAllocation, TeamMember } from './types';
import { INITIAL_ADMINS, INITIAL_PROJECTS, INITIAL_DESIGNERS, INITIAL_CLIENT_MOVEMENTS, INITIAL_DEVICES, INITIAL_TEAM_MEMBERS } from './data/initialData';
import {
  reorderByIds,
  moveProjectCard,
  moveProjectToCycle,
  moveDesignerCard,
  moveClientMovementCard,
  moveDeviceToAdmin,
  moveTeamMemberToDesignation,
} from './utils/reorder';
import { FolderKanban, UserPlus, Columns, Rows, FileSpreadsheet, AlertCircle, X, Code2 } from 'lucide-react';

const STORAGE_KEYS = {
  ADMINS: 'admin_portal_admins_v1',
  PROJECTS: 'admin_portal_projects_v1',
  DESIGNERS: 'admin_portal_designers_v1',
  MOVEMENTS: 'admin_portal_movements_v1',
  DEVICES: 'admin_portal_devices_v1',
  TEAM_MEMBERS: 'admin_portal_team_members_v1',
  AUTH: 'admin_portal_auth_v1',
  PASSWORD: 'admin_portal_password_v1',
  PASSCODES: 'admin_portal_passcodes_v1',
  USERNAME: 'admin_portal_username_v1',
  WEBAPP_URL: 'admin_portal_webapp_url_v1',
  SHEET_TITLE: 'admin_portal_sheet_title_v1',
  CLEAN_SLATE: 'admin_portal_clean_slate_v2',
  SHARED_SECTION_PASS_MIGRATION: 'admin_portal_shared_section_pass_v1',
};

const DEFAULT_PASSCODES: SectionPasscodes = {
  admin: DEFAULT_ADMIN_PASSCODE,
  clients: DEFAULT_SECTION_PASSCODE,
  devices: DEFAULT_SECTION_PASSCODE,
  team: DEFAULT_SECTION_PASSCODE,
};

function ensureCleanSlateMigration() {
  if (localStorage.getItem(STORAGE_KEYS.CLEAN_SLATE) !== 'true') {
    localStorage.removeItem(STORAGE_KEYS.ADMINS);
    localStorage.removeItem(STORAGE_KEYS.PROJECTS);
    localStorage.removeItem(STORAGE_KEYS.DESIGNERS);
    localStorage.removeItem(STORAGE_KEYS.MOVEMENTS);
    localStorage.removeItem(STORAGE_KEYS.DEVICES);
    localStorage.removeItem(STORAGE_KEYS.TEAM_MEMBERS);
    localStorage.setItem(STORAGE_KEYS.CLEAN_SLATE, 'true');
  }
  if (localStorage.getItem(STORAGE_KEYS.SHARED_SECTION_PASS_MIGRATION) !== 'true') {
    const saved = localStorage.getItem(STORAGE_KEYS.PASSCODES);
    let existingAdmin = localStorage.getItem(STORAGE_KEYS.PASSWORD) || DEFAULT_ADMIN_PASSCODE;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.admin) existingAdmin = parsed.admin;
      } catch (e) {
        console.error(e);
      }
    }
    localStorage.setItem(
      STORAGE_KEYS.PASSCODES,
      JSON.stringify({
        admin: existingAdmin,
        clients: DEFAULT_SECTION_PASSCODE,
        devices: DEFAULT_SECTION_PASSCODE,
        team: DEFAULT_SECTION_PASSCODE,
      })
    );
    localStorage.setItem(STORAGE_KEYS.SHARED_SECTION_PASS_MIGRATION, 'true');
  }
}

export default function App() {
  ensureCleanSlateMigration();
  // Navigation & Search State
  const [activeTab, setActiveTab] = useState<ActiveTab>('admins');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [adminViewMode, setAdminViewMode] = useState<'kanban' | 'stack'>('kanban');

  // Authentication & Per-Section Passcode State (Synced with Sheet Settings tab)
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.AUTH) === 'true';
  });
  const [passcodes, setPasscodes] = useState<SectionPasscodes>(() => {
    const savedPasscodes = localStorage.getItem(STORAGE_KEYS.PASSCODES);
    if (savedPasscodes) {
      try {
        const parsed = JSON.parse(savedPasscodes);
        const sharedSectionPass =
          parsed.clients || DEFAULT_SECTION_PASSCODE;
        return {
          admin: parsed.admin || DEFAULT_ADMIN_PASSCODE,
          clients: sharedSectionPass,
          devices: sharedSectionPass,
          team: sharedSectionPass,
        };
      } catch (e) {
        console.error(e);
      }
    }
    const legacyAdminPass = localStorage.getItem(STORAGE_KEYS.PASSWORD);
    return {
      ...DEFAULT_PASSCODES,
      admin: legacyAdminPass || DEFAULT_ADMIN_PASSCODE,
    };
  });
  const [unlockedSections, setUnlockedSections] = useState<{
    clients: boolean;
    devices: boolean;
    team: boolean;
  }>({
    clients: false,
    devices: false,
    team: false,
  });
  const [adminUsername, setAdminUsername] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.USERNAME) || DEFAULT_ADMIN_USERNAME;
  });
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [changePasswordTarget, setChangePasswordTarget] = useState<PasscodeTarget>('admin');
  const [pendingAuthAction, setPendingAuthAction] = useState<(() => void) | null>(null);

  // Google Sheets Web App Sync State (No Google Sign-In Required)
  const [webAppUrl, setWebAppUrl] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const sheetParam = params.get('sheet')?.trim() || '';
      if (sheetParam && isValidAppsScriptUrl(sheetParam)) {
        localStorage.setItem(STORAGE_KEYS.WEBAPP_URL, sheetParam);
        return sheetParam;
      }
    } catch {
      // Ignore invalid URL search
    }
    return (
      localStorage.getItem(STORAGE_KEYS.WEBAPP_URL) ||
      import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL ||
      ''
    );
  });
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.SHEET_TITLE) || '';
  });
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string>('');
  const [missingTabs, setMissingTabs] = useState<string[]>([]);
  const [unfetchedTabs, setUnfetchedTabs] = useState<string[]>([]);
  const [sheetStatus, setSheetStatus] = useState<SheetConnectionStatus>('disconnected');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [sheetsModalInitialTab, setSheetsModalInitialTab] = useState<
    'connect' | 'webapp_code' | 'full_code'
  >('connect');
  const [sheetError, setSheetError] = useState<string | null>(null);

  const openSheetsModal = useCallback(
    (tab: 'connect' | 'webapp_code' | 'full_code' = 'connect') => {
      setSheetsModalInitialTab(tab);
      setIsSheetsModalOpen(true);
    },
    []
  );

  const activeWritesRef = useRef(0);
  const lastWriteCompletedAtRef = useRef(0);

  const handleSheetApiError = useCallback((err: unknown, contextLabel: string) => {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const msg =
      rawMsg === 'Failed to fetch'
        ? 'Could not reach the Google Apps Script Web App URL. Verify your internet connection and confirm the deployment has "Who has access: Anyone".'
        : rawMsg;
    console.warn(`Google Sheets ${contextLabel} notice:`, msg);
    setSheetError(`Google Sheets error (${contextLabel}): ${msg}`);
  }, []);

  const runSheetWrite = useCallback(
    (task: Promise<void>, contextLabel: string) => {
      activeWritesRef.current += 1;
      task
        .then(() => {
          setLastSyncedAt(new Date().toLocaleTimeString());
          setSheetError(null);
        })
        .catch((err) => handleSheetApiError(err, contextLabel))
        .finally(() => {
          activeWritesRef.current = Math.max(0, activeWritesRef.current - 1);
          lastWriteCompletedAtRef.current = Date.now();
        });
    },
    [handleSheetApiError]
  );

  const handleChangePassword = async (
    target: PasscodeTarget,
    newPass: string
  ) => {
    if (!isAdminLoggedIn) {
      throw new Error('Admin login is required to change any passcode.');
    }
    const nextPasscodes: SectionPasscodes =
      target === 'admin'
        ? {
            ...passcodes,
            admin: newPass,
          }
        : {
            ...passcodes,
            clients: newPass,
            devices: newPass,
            team: newPass,
          };
    if (sheetStatus === 'connected' && webAppUrl) {
      await writePasscodesToSheet(webAppUrl, nextPasscodes, adminUsername);
      setLastSyncedAt(new Date().toLocaleTimeString());
    }
    setPasscodes(nextPasscodes);
    localStorage.setItem(STORAGE_KEYS.PASSCODES, JSON.stringify(nextPasscodes));
    if (target === 'admin') {
      localStorage.setItem(STORAGE_KEYS.PASSWORD, newPass);
    }
  };

  // Core Data States with localStorage persistence
  const [admins, setAdmins] = useState<Admin[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.ADMINS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return INITIAL_ADMINS;
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.PROJECTS);
    if (saved) {
      try {
        const parsed: Project[] = JSON.parse(saved);
        return parsed.map((p) => {
          let cycle = p.billingCycle;
          if (!cycle) {
            const dateStr = p.startDate || p.createdAt || '';
            const day = dateStr ? parseInt(dateStr.split('-')[2] || '1', 10) : 1;
            if (day <= 3 || day >= 28) cycle = '1 to 30 or 31';
            else if (day <= 7) cycle = '5 to 5';
            else if (day <= 12) cycle = '10 to 10';
            else if (day <= 17) cycle = '15 to 15';
            else if (day <= 22) cycle = '20 to 20';
            else cycle = '25 to 25';
          }
          return {
            ...p,
            projectType: p.projectType || 'social_media',
            billingCycle: cycle,
          };
        });
      } catch (e) {
        console.error(e);
      }
    }
    return INITIAL_PROJECTS;
  });

  const [designers, setDesigners] = useState<Designer[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.DESIGNERS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return INITIAL_DESIGNERS;
  });

  const [movements, setMovements] = useState<ClientMovement[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MOVEMENTS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return INITIAL_CLIENT_MOVEMENTS;
  });

  const [devices, setDevices] = useState<DeviceAllocation[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.DEVICES);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return INITIAL_DEVICES;
  });

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.TEAM_MEMBERS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return INITIAL_TEAM_MEMBERS;
  });

  // Save to LocalStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(admins));
  }, [admins]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DESIGNERS, JSON.stringify(designers));
  }, [designers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MOVEMENTS, JSON.stringify(movements));
  }, [movements]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DEVICES, JSON.stringify(devices));
  }, [devices]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TEAM_MEMBERS, JSON.stringify(teamMembers));
  }, [teamMembers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AUTH, isAdminLoggedIn ? 'true' : 'false');
  }, [isAdminLoggedIn]);

  // Keep a ref to current data for full-sheet sync/push
  const latestSeedRef = useRef({
    admins,
    projects,
    designers,
    movements,
    devices,
    teamMembers,
    passcodes,
    username: adminUsername,
  });
  latestSeedRef.current = {
    admins,
    projects,
    designers,
    movements,
    devices,
    teamMembers,
    passcodes,
    username: adminUsername,
  };

  const lastSavedSharedUrlRef = useRef<string>('');
  const lastRefreshTimeRef = useRef<number>(0);

  // Load latest rows from connected Apps Script Web App URL
  const refreshFromGoogleSheet = useCallback(
    async (targetUrl: string, silent = false) => {
      const cleanUrl = targetUrl.trim();
      if (!cleanUrl) return;

      if (!silent) {
        setSheetStatus('loading');
        setSheetError(null);
      }

      try {
        const { metadata, data } = await loadWorkspaceFromWebApp(cleanUrl);
        setWebAppUrl(cleanUrl);
        setSpreadsheetTitle(metadata.spreadsheetTitle);
        setSpreadsheetUrl(metadata.spreadsheetUrl);
        setMissingTabs(metadata.missingTabs);
        setUnfetchedTabs(metadata.unfetchedTabs);
        localStorage.setItem(STORAGE_KEYS.WEBAPP_URL, cleanUrl);
        localStorage.setItem(STORAGE_KEYS.SHEET_TITLE, metadata.spreadsheetTitle);
        if (lastSavedSharedUrlRef.current !== cleanUrl) {
          lastSavedSharedUrlRef.current = cleanUrl;
          saveSharedSheetConfig(cleanUrl);
        }
        lastRefreshTimeRef.current = Date.now();
        setSheetError(null);

        if (metadata.missingTabs.length > 0) {
          setSheetStatus('needs_setup');
        } else {
          setSheetStatus('connected');
        }

        if (data.admins !== undefined) setAdmins(data.admins);
        if (data.projects !== undefined) setProjects(data.projects);
        if (data.designers !== undefined) setDesigners(data.designers);
        if (data.movements !== undefined) setMovements(data.movements);
        if (data.devices !== undefined) setDevices(data.devices);
        if (data.teamMembers !== undefined) setTeamMembers(data.teamMembers);
        if (data.passcodes) {
          setPasscodes(data.passcodes);
          localStorage.setItem(STORAGE_KEYS.PASSCODES, JSON.stringify(data.passcodes));
          localStorage.setItem(STORAGE_KEYS.PASSWORD, data.passcodes.admin);
        }
        if (data.username) {
          setAdminUsername(data.username);
          localStorage.setItem(STORAGE_KEYS.USERNAME, data.username);
        }

        setLastSyncedAt(new Date().toLocaleTimeString());
      } catch (err) {
        if (!silent) {
          setSheetStatus('disconnected');
        }
        handleSheetApiError(err, 'loading Google Sheet');
        throw err;
      }
    },
    [handleSheetApiError]
  );

  // Auto-load saved Google Sheet Web App URL (or shared server config / ?sheet= link) on startup
  const didAutoLoadSheetRef = useRef(false);
  useEffect(() => {
    if (didAutoLoadSheetRef.current) return;
    didAutoLoadSheetRef.current = true;

    try {
      const urlObj = new URL(window.location.href);
      if (urlObj.searchParams.has('sheet')) {
        urlObj.searchParams.delete('sheet');
        window.history.replaceState({}, '', `${urlObj.pathname}${urlObj.search}${urlObj.hash}`);
      }
    } catch {
      // Ignore history errors
    }

    if (webAppUrl && isValidAppsScriptUrl(webAppUrl)) {
      refreshFromGoogleSheet(webAppUrl, false).catch(() => {
        // Error surfaced in sheetError banner
      });
      return;
    }

    fetchSharedSheetConfig().then((sharedUrl) => {
      if (sharedUrl && isValidAppsScriptUrl(sharedUrl)) {
        localStorage.setItem(STORAGE_KEYS.WEBAPP_URL, sharedUrl);
        setWebAppUrl(sharedUrl);
        refreshFromGoogleSheet(sharedUrl, false).catch(() => {
          // Error surfaced in sheetError banner
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectWebAppUrl = async (url: string) => {
    await refreshFromGoogleSheet(url, false);
  };

  const handleDisconnectSheet = () => {
    setWebAppUrl('');
    setSpreadsheetTitle('');
    setSpreadsheetUrl('');
    setMissingTabs([]);
    setUnfetchedTabs([]);
    setLastSyncedAt(null);
    setSheetStatus('disconnected');
    lastSavedSharedUrlRef.current = '';
    localStorage.removeItem(STORAGE_KEYS.WEBAPP_URL);
    localStorage.removeItem(STORAGE_KEYS.SHEET_TITLE);
    saveSharedSheetConfig('');
  };

  const handlePushCurrentDataToSheet = async () => {
    if (!webAppUrl) return;
    await syncAllDataToSheet(webAppUrl, latestSeedRef.current);
    setMissingTabs([]);
    setSheetStatus('connected');
    setLastSyncedAt(new Date().toLocaleTimeString());
  };

  // Auth Handler helpers with pending action execution
  const handleLoginSuccess = () => {
    setIsAdminLoggedIn(true);
    if (pendingAuthAction) {
      const action = pendingAuthAction;
      setPendingAuthAction(null);
      action();
    }
  };

  const handleLogout = () => {
    setIsAdminLoggedIn(false);
    setUnlockedSections({ clients: false, devices: false, team: false });
    setPendingAuthAction(null);
  };

  const requireAdminAuth = (action: () => void) => {
    if (isAdminLoggedIn) {
      action();
    } else {
      setPendingAuthAction(() => action);
      setIsAdminLoginModalOpen(true);
    }
  };

  const handleOpenChangePassword = (target: PasscodeTarget = 'admin') => {
    requireAdminAuth(() => {
      setChangePasswordTarget(target);
      setIsChangePasswordModalOpen(true);
    });
  };

  // Modal Control States
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<Admin | null>(null);

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [defaultProjectAdminId, setDefaultProjectAdminId] = useState<string | undefined>();
  const [defaultProjectType, setDefaultProjectType] = useState<ProjectType>('social_media');

  const [isDesignerModalOpen, setIsDesignerModalOpen] = useState(false);
  const [editingDesigner, setEditingDesigner] = useState<Designer | null>(null);
  const [defaultDesignerAdminId, setDefaultDesignerAdminId] = useState<string | undefined>();

  // Client Movement Modal State
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [editingClientMovement, setEditingClientMovement] = useState<ClientMovement | null>(null);
  const [defaultClientMovementType, setDefaultClientMovementType] = useState<ClientMovementType>('onboarded');
  const [defaultMovementMonth, setDefaultMovementMonth] = useState<string | undefined>();

  // Device Allocation Modal State
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<DeviceAllocation | null>(null);
  const [defaultDeviceAdminId, setDefaultDeviceAdminId] = useState<string | undefined>();

  // Team Member Modal State
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeamMember, setEditingTeamMember] = useState<TeamMember | null>(null);

  // Delete Confirmation Modal State
  const [deleteModalConfig, setDeleteModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    sheetImpactNote?: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    sheetImpactNote: undefined,
    confirmLabel: undefined,
    onConfirm: () => {},
  });

  // Periodic background refresh (10s) + focus/visibility refresh when a Sheet URL is configured
  useEffect(() => {
    if (
      !webAppUrl ||
      !isValidAppsScriptUrl(webAppUrl) ||
      isAdminModalOpen ||
      isProjectModalOpen ||
      isDesignerModalOpen ||
      isClientModalOpen ||
      isDeviceModalOpen ||
      isTeamModalOpen ||
      deleteModalConfig.isOpen ||
      isChangePasswordModalOpen
    ) {
      return;
    }

    const canBackgroundPoll = () => {
      const now = Date.now();
      return (
        activeWritesRef.current === 0 &&
        now - lastWriteCompletedAtRef.current >= 3000
      );
    };

    const triggerRefreshIfDue = () => {
      const now = Date.now();
      if (!canBackgroundPoll() || now - lastRefreshTimeRef.current < 3000) return;
      refreshFromGoogleSheet(webAppUrl, true).catch(() => {
        // Silent background poll
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerRefreshIfDue();
      }
    };

    const timer = window.setInterval(() => {
      if (!canBackgroundPoll()) return;
      refreshFromGoogleSheet(webAppUrl, true).catch(() => {
        // Silent background poll
      });
    }, 10000);

    window.addEventListener('focus', triggerRefreshIfDue);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', triggerRefreshIfDue);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    webAppUrl,
    isAdminModalOpen,
    isProjectModalOpen,
    isDesignerModalOpen,
    isClientModalOpen,
    isDeviceModalOpen,
    isTeamModalOpen,
    deleteModalConfig.isOpen,
    isChangePasswordModalOpen,
    refreshFromGoogleSheet,
  ]);

  const isSheetWriteReady =
    (sheetStatus === 'connected' || sheetStatus === 'needs_setup') &&
    Boolean(webAppUrl);

  // --- CRUD Operations for Admins ---
  const handleOpenAddAdmin = () => {
    requireAdminAuth(() => {
      setEditingAdmin(null);
      setIsAdminModalOpen(true);
    });
  };

  const handleEditAdmin = (admin: Admin) => {
    requireAdminAuth(() => {
      setEditingAdmin(admin);
      setIsAdminModalOpen(true);
    });
  };

  const handleSaveAdmin = (adminData: Omit<Admin, 'id'> & { id?: string }) => {
    let nextAdmins: Admin[];
    if (adminData.id) {
      nextAdmins = admins.map((a) =>
        a.id === adminData.id ? { ...a, ...adminData } : a
      );
    } else {
      const targetAdmin: Admin = {
        ...adminData,
        id: `admin-${Date.now()}`,
      };
      nextAdmins = [...admins, targetAdmin];
    }

    setAdmins(nextAdmins);
    if (isSheetWriteReady) {
      runSheetWrite(writeAdminsToSheet(webAppUrl, nextAdmins), 'saving admin');
    }
  };

  const handleDeleteAdmin = (adminId: string) => {
    requireAdminAuth(() => {
      const admin = admins.find((a) => a.id === adminId);
      if (!admin) return;

      const adminProjects = projects.filter((p) => p.adminId === adminId);

      setDeleteModalConfig({
        isOpen: true,
        title: `Delete Admin "${admin.name}"?`,
        description: `Are you sure you want to delete ${admin.name}? This will remove the admin and delete their ${adminProjects.length} project(s) from the Admins board and All Projects Directory, while keeping their scopes intact in Scope Management (as Unassigned).`,
        sheetImpactNote: isSheetWriteReady
          ? `This will also update the "${SHEET_TABS.ADMINS}" and "${SHEET_TABS.PROJECTS}" tabs in Google Sheet "${spreadsheetTitle}".`
          : undefined,
        confirmLabel: 'Delete',
        onConfirm: () => {
          const nextAdmins = admins.filter((a) => a.id !== adminId);
          const nextProjects = projects.map((p) =>
            p.adminId === adminId ? { ...p, adminId: '' } : p
          );
          setAdmins(nextAdmins);
          setProjects(nextProjects);
          if (isSheetWriteReady) {
            runSheetWrite(
              writeAdminsAndProjectsToSheet(webAppUrl, nextAdmins, nextProjects),
              'deleting admin'
            );
          }
        },
      });
    });
  };

  // --- CRUD Operations for Projects ---
  const handleOpenAddProject = (adminId?: string, projectType: ProjectType = 'social_media') => {
    requireAdminAuth(() => {
      setEditingProject(null);
      setDefaultProjectAdminId(adminId);
      setDefaultProjectType(projectType);
      setIsProjectModalOpen(true);
    });
  };

  const handleEditProject = (project: Project) => {
    requireAdminAuth(() => {
      setEditingProject(project);
      setIsProjectModalOpen(true);
    });
  };

  const handleSaveProject = (
    projectData: Omit<Project, 'id' | 'createdAt'> & { id?: string }
  ) => {
    let nextProjects: Project[];
    if (projectData.id) {
      nextProjects = projects.map((p) =>
        p.id === projectData.id ? { ...p, ...projectData } : p
      );
    } else {
      const targetProject: Project = {
        ...projectData,
        id: `proj-${Date.now()}`,
        createdAt: new Date().toISOString().split('T')[0],
      };
      nextProjects = [targetProject, ...projects];
    }

    setProjects(nextProjects);
    if (isSheetWriteReady) {
      runSheetWrite(writeProjectsToSheet(webAppUrl, nextProjects), 'saving project');
    }
  };

  const handleDeleteProject = (projectId: string) => {
    requireAdminAuth(() => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;

      setDeleteModalConfig({
        isOpen: true,
        title: `Delete Project "${project.name}"?`,
        description: `Are you sure you want to delete the project "${project.name}"? This will permanently remove the project from Admins & Assignments, Scope Management, and the All Projects Directory.`,
        sheetImpactNote: isSheetWriteReady
          ? `This will also update the "${SHEET_TABS.PROJECTS}" and "${SHEET_TABS.MOVEMENTS}" tabs in Google Sheet "${spreadsheetTitle}".`
          : undefined,
        confirmLabel: 'Delete',
        onConfirm: () => {
          const nextProjects = projects.filter((p) => p.id !== projectId);
          const nextMovements = movements.filter((m) => m.projectId !== projectId);
          setProjects(nextProjects);
          setMovements(nextMovements);
          localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(nextProjects));
          localStorage.setItem(STORAGE_KEYS.MOVEMENTS, JSON.stringify(nextMovements));
          if (isSheetWriteReady) {
            runSheetWrite(
              writeProjectsAndMovementsToSheet(webAppUrl, nextProjects, nextMovements),
              'deleting project'
            );
          }
        },
      });
    });
  };

  const handleRemoveProjectFromAdmin = (projectId: string) => {
    requireAdminAuth(() => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;
      const admin = admins.find((a) => a.id === project.adminId);
      const adminLabel = admin ? admin.name : 'this admin';

      setDeleteModalConfig({
        isOpen: true,
        title: `Remove "${project.name}" from ${adminLabel}?`,
        description: `This will remove "${project.name}" from ${adminLabel} and delete it from the All Projects Directory, while keeping the project and all its scopes intact in Scope Management (as Unassigned). You can reassign it to an admin later from Scope Management.`,
        sheetImpactNote: isSheetWriteReady
          ? `This will unassign the project in the "${SHEET_TABS.PROJECTS}" tab of Google Sheet "${spreadsheetTitle}" and preserve its scopes.`
          : undefined,
        confirmLabel: 'Remove',
        onConfirm: () => {
          const nextProjects = projects.map((p) =>
            p.id === projectId ? { ...p, adminId: '' } : p
          );
          setProjects(nextProjects);
          localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(nextProjects));
          if (isSheetWriteReady) {
            runSheetWrite(
              writeProjectsToSheet(webAppUrl, nextProjects),
              'removing project from admin'
            );
          }
        },
      });
    });
  };

  const handleQuickStatusChange = (projectId: string, status: ProjectStatus) => {
    requireAdminAuth(() => {
      const nextProjects = projects.map((p) =>
        p.id === projectId ? { ...p, status } : p
      );
      setProjects(nextProjects);
      if (isSheetWriteReady) {
        runSheetWrite(
          writeProjectsToSheet(webAppUrl, nextProjects),
          'updating project status'
        );
      }
    });
  };

  const handleUpdateProjectScopeCount = (
    projectId: string,
    scope: ProjectScope,
    countValue: string
  ) => {
    requireAdminAuth(() => {
      const parsedCount = parseInt(countValue.trim(), 10);
      const isValidPositive = !isNaN(parsedCount) && parsedCount > 0;

      const nextProjects = projects.map((p) => {
        if (p.id !== projectId) return p;
        const currentScopes = Array.isArray(p.scopes) ? p.scopes : [];
        const nextScopes = isValidPositive
          ? currentScopes.includes(scope)
            ? currentScopes
            : [...currentScopes, scope]
          : currentScopes.filter((s) => s !== scope);

        const nextDeliverables: Partial<Record<ProjectScope, string>> = {
          ...(p.scopeDeliverables || {}),
        };
        if (isValidPositive) {
          nextDeliverables[scope] = String(parsedCount);
        } else {
          delete nextDeliverables[scope];
        }

        return {
          ...p,
          scopes: nextScopes,
          scopeDeliverables:
            Object.keys(nextDeliverables).length > 0 ? nextDeliverables : undefined,
        };
      });

      setProjects(nextProjects);
      if (isSheetWriteReady) {
        runSheetWrite(
          writeProjectsToSheet(webAppUrl, nextProjects),
          'updating project scope count'
        );
      }
    });
  };

  const handleReorderAdmins = (sourceAdminId: string, targetAdminId: string) => {
    requireAdminAuth(() => {
      const nextAdmins = reorderByIds<Admin>(admins, sourceAdminId, targetAdminId);
      if (nextAdmins === admins) return;
      setAdmins(nextAdmins);
      if (isSheetWriteReady) {
        runSheetWrite(writeAdminsToSheet(webAppUrl, nextAdmins), 'reordering admins');
      }
    });
  };

  const handleMoveProjectCard = (
    sourceProjectId: string,
    targetAdminId: string,
    targetProjectId?: string
  ) => {
    requireAdminAuth(() => {
      const nextProjects = moveProjectCard(
        projects,
        sourceProjectId,
        targetAdminId,
        targetProjectId
      );
      setProjects(nextProjects);
      if (isSheetWriteReady) {
        runSheetWrite(writeProjectsToSheet(webAppUrl, nextProjects), 'moving project card');
      }
    });
  };

  const handleReorderProjects = (sourceProjectId: string, targetProjectId: string) => {
    requireAdminAuth(() => {
      const nextProjects = reorderByIds<Project>(projects, sourceProjectId, targetProjectId);
      if (nextProjects === projects) return;
      setProjects(nextProjects);
      if (isSheetWriteReady) {
        runSheetWrite(writeProjectsToSheet(webAppUrl, nextProjects), 'reordering projects');
      }
    });
  };

  const handleMoveProjectToCycle = (
    sourceProjectId: string,
    targetCycle: BillingCycle,
    targetProjectId?: string
  ) => {
    requireAdminAuth(() => {
      const nextProjects = moveProjectToCycle(
        projects,
        sourceProjectId,
        targetCycle,
        targetProjectId
      );
      if (nextProjects === projects) return;
      setProjects(nextProjects);
      if (isSheetWriteReady) {
        runSheetWrite(
          writeProjectsToSheet(webAppUrl, nextProjects),
          'moving project cycle'
        );
      }
    });
  };

  // --- CRUD Operations for Designers ---
  const handleOpenAddDesigner = (adminId?: string) => {
    requireAdminAuth(() => {
      setEditingDesigner(null);
      setDefaultDesignerAdminId(adminId);
      setIsDesignerModalOpen(true);
    });
  };

  const handleEditDesigner = (designer: Designer) => {
    requireAdminAuth(() => {
      setEditingDesigner(designer);
      setIsDesignerModalOpen(true);
    });
  };

  const handleSaveDesigner = (
    designerData: Omit<Designer, 'id'> & { id?: string }
  ) => {
    let nextDesigners: Designer[];
    if (designerData.id) {
      nextDesigners = designers.map((d) =>
        d.id === designerData.id ? { ...d, ...designerData } : d
      );
    } else {
      const targetDesigner: Designer = {
        ...designerData,
        id: `des-${Date.now()}`,
      };
      nextDesigners = [...designers, targetDesigner];
    }

    setDesigners(nextDesigners);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeDesignersToSheet(webAppUrl, nextDesigners),
        'saving designer'
      );
    }
  };

  const handleDeleteDesigner = (designerId: string) => {
    requireAdminAuth(() => {
      const designer = designers.find((d) => d.id === designerId);
      if (!designer) return;

      setDeleteModalConfig({
        isOpen: true,
        title: `Delete Designer "${designer.name}"?`,
        description: `Are you sure you want to delete or remove allotment for ${designer.name}?`,
        sheetImpactNote: isSheetWriteReady
          ? `This will also remove this row from the "${SHEET_TABS.DESIGNERS}" tab in Google Sheet "${spreadsheetTitle}".`
          : undefined,
        onConfirm: () => {
          const nextDesigners = designers.filter((d) => d.id !== designerId);
          setDesigners(nextDesigners);
          if (isSheetWriteReady) {
            runSheetWrite(
              writeDesignersToSheet(webAppUrl, nextDesigners),
              'deleting designer'
            );
          }
        },
      });
    });
  };

  const handleMoveDesignerCard = (
    sourceDesignerId: string,
    sourceAdminId: string | null,
    targetAdminId: string | null,
    targetDesignerId?: string
  ) => {
    requireAdminAuth(() => {
      const nextDesigners = moveDesignerCard(
        designers,
        sourceDesignerId,
        sourceAdminId,
        targetAdminId,
        targetDesignerId
      );
      setDesigners(nextDesigners);
      if (isSheetWriteReady) {
        runSheetWrite(
          writeDesignersToSheet(webAppUrl, nextDesigners),
          'moving designer card'
        );
      }
    });
  };

  // --- CRUD Operations for Client Movements (Protected by Client Movement Passcode) ---
  const handleOpenAddClient = (type: ClientMovementType = 'onboarded', month?: string) => {
    if (!unlockedSections.clients) {
      setActiveTab('clients');
      return;
    }
    setEditingClientMovement(null);
    setDefaultClientMovementType(type);
    setDefaultMovementMonth(month);
    setIsClientModalOpen(true);
  };

  const handleEditClient = (movement: ClientMovement) => {
    if (!unlockedSections.clients) {
      setActiveTab('clients');
      return;
    }
    setEditingClientMovement(movement);
    setIsClientModalOpen(true);
  };

  const handleSaveClient = (
    movementData: Omit<ClientMovement, 'id' | 'createdAt'> & { id?: string }
  ) => {
    let nextMovements: ClientMovement[];
    if (movementData.id) {
      nextMovements = movements.map((m) =>
        m.id === movementData.id ? { ...m, ...movementData } : m
      );
    } else {
      const targetMovement: ClientMovement = {
        ...movementData,
        id: `cm-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      nextMovements = [targetMovement, ...movements];
    }

    setMovements(nextMovements);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeMovementsToSheet(webAppUrl, nextMovements),
        'saving client movement'
      );
    }
  };

  const handleDeleteClient = (movementId: string) => {
    if (!unlockedSections.clients) {
      setActiveTab('clients');
      return;
    }
    const target = movements.find((m) => m.id === movementId);
    if (!target) return;
    setDeleteModalConfig({
      isOpen: true,
      title: `Delete ${target.clientType === 'onboarded' ? 'Onboarded' : 'Exit'} Record for "${target.projectName}"?`,
      description: `Are you sure you want to remove this client movement record?`,
      sheetImpactNote: isSheetWriteReady
        ? `This will also remove this record from the "${SHEET_TABS.MOVEMENTS}" tab in Google Sheet "${spreadsheetTitle}".`
        : undefined,
      onConfirm: () => {
        const nextMovements = movements.filter((m) => m.id !== movementId);
        setMovements(nextMovements);
        if (isSheetWriteReady) {
          runSheetWrite(
            writeMovementsToSheet(webAppUrl, nextMovements),
            'deleting client movement'
          );
        }
      },
    });
  };

  const handleMoveClientMovement = (
    sourceId: string,
    targetMonth: string,
    targetClientType: ClientMovementType,
    targetId?: string
  ) => {
    if (!unlockedSections.clients) {
      setActiveTab('clients');
      return;
    }
    const nextMovements = moveClientMovementCard(
      movements,
      sourceId,
      targetMonth,
      targetClientType,
      targetId
    );
    if (nextMovements === movements) return;
    setMovements(nextMovements);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeMovementsToSheet(webAppUrl, nextMovements),
        'reordering client movements'
      );
    }
  };

  // --- CRUD Operations for Device Allocations (Protected by Device Allocation Passcode) ---
  const handleOpenAddDevice = (adminId?: string) => {
    if (!unlockedSections.devices) {
      setActiveTab('devices');
      return;
    }
    setEditingDevice(null);
    setDefaultDeviceAdminId(adminId);
    setIsDeviceModalOpen(true);
  };

  const handleEditDevice = (device: DeviceAllocation) => {
    if (!unlockedSections.devices) {
      setActiveTab('devices');
      return;
    }
    setEditingDevice(device);
    setIsDeviceModalOpen(true);
  };

  const handleSaveDevice = (
    deviceData: Omit<DeviceAllocation, 'id' | 'createdAt'> & { id?: string }
  ) => {
    let nextDevices: DeviceAllocation[];
    if (deviceData.id) {
      nextDevices = devices.map((d) =>
        d.id === deviceData.id ? { ...d, ...deviceData } : d
      );
    } else {
      const targetDevice: DeviceAllocation = {
        ...deviceData,
        id: `dev-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      nextDevices = [targetDevice, ...devices];
    }

    setDevices(nextDevices);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeDevicesToSheet(webAppUrl, nextDevices),
        'saving device allocation'
      );
    }
  };

  const handleDeleteDevice = (deviceId: string) => {
    if (!unlockedSections.devices) {
      setActiveTab('devices');
      return;
    }
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;
    const admin = admins.find((a) => a.id === target.adminId);
    setDeleteModalConfig({
      isOpen: true,
      title: `Remove Device "${target.deviceName}"?`,
      description: `Are you sure you want to remove this device allocation from ${admin?.name || target.adminName || 'Admin'}? (SIM: ${target.simNumber})`,
      sheetImpactNote: isSheetWriteReady
        ? `This will also remove this row from the "${SHEET_TABS.DEVICES}" tab in Google Sheet "${spreadsheetTitle}".`
        : undefined,
      onConfirm: () => {
        const nextDevices = devices.filter((d) => d.id !== deviceId);
        setDevices(nextDevices);
        if (isSheetWriteReady) {
          runSheetWrite(
            writeDevicesToSheet(webAppUrl, nextDevices),
            'deleting device'
          );
        }
      },
    });
  };

  const handleReorderDevices = (sourceId: string, targetId: string) => {
    if (!unlockedSections.devices) {
      setActiveTab('devices');
      return;
    }
    const nextDevices = reorderByIds<DeviceAllocation>(devices, sourceId, targetId);
    if (nextDevices === devices) return;
    setDevices(nextDevices);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeDevicesToSheet(webAppUrl, nextDevices),
        'reordering devices'
      );
    }
  };

  const handleReorderAdminsFromDevices = (
    sourceAdminId: string,
    targetAdminId: string
  ) => {
    if (!unlockedSections.devices) {
      setActiveTab('devices');
      return;
    }
    const nextAdmins = reorderByIds<Admin>(admins, sourceAdminId, targetAdminId);
    if (nextAdmins === admins) return;
    setAdmins(nextAdmins);
    if (isSheetWriteReady) {
      runSheetWrite(writeAdminsToSheet(webAppUrl, nextAdmins), 'reordering admins');
    }
  };

  const handleMoveDeviceToAdmin = (
    sourceId: string,
    targetAdminId: string,
    targetAdminName?: string,
    targetId?: string
  ) => {
    if (!unlockedSections.devices) {
      setActiveTab('devices');
      return;
    }
    const nextDevices = moveDeviceToAdmin(
      devices,
      sourceId,
      targetAdminId,
      targetAdminName,
      targetId
    );
    if (nextDevices === devices) return;
    setDevices(nextDevices);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeDevicesToSheet(webAppUrl, nextDevices),
        'moving device allocation'
      );
    }
  };

  // --- CRUD Operations for Team Details (Protected by Team Details Passcode) ---
  const handleOpenAddTeamMember = () => {
    if (!unlockedSections.team) {
      setActiveTab('team');
      return;
    }
    setEditingTeamMember(null);
    setIsTeamModalOpen(true);
  };

  const handleEditTeamMember = (member: TeamMember) => {
    if (!unlockedSections.team) {
      setActiveTab('team');
      return;
    }
    setEditingTeamMember(member);
    setIsTeamModalOpen(true);
  };

  const handleSaveTeamMember = (
    memberData: Omit<TeamMember, 'id' | 'createdAt'> & { id?: string }
  ) => {
    let nextMembers: TeamMember[];
    if (memberData.id) {
      nextMembers = teamMembers.map((m) =>
        m.id === memberData.id ? { ...m, ...memberData } : m
      );
    } else {
      const targetMember: TeamMember = {
        ...memberData,
        id: `team-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      nextMembers = [targetMember, ...teamMembers];
    }

    setTeamMembers(nextMembers);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeTeamMembersToSheet(webAppUrl, nextMembers),
        'saving team member'
      );
    }
  };

  const handleDeleteTeamMember = (memberId: string) => {
    if (!unlockedSections.team) {
      setActiveTab('team');
      return;
    }
    const target = teamMembers.find((m) => m.id === memberId);
    if (!target) return;
    setDeleteModalConfig({
      isOpen: true,
      title: `Remove "${target.name}" from Team Details?`,
      description: `Are you sure you want to delete ${target.name} (${target.designation}) from Team Details?`,
      sheetImpactNote: isSheetWriteReady
        ? `This will also remove this row from the "${SHEET_TABS.TEAM}" tab in Google Sheet "${spreadsheetTitle}".`
        : undefined,
      onConfirm: () => {
        const nextMembers = teamMembers.filter((m) => m.id !== memberId);
        setTeamMembers(nextMembers);
        if (isSheetWriteReady) {
          runSheetWrite(
            writeTeamMembersToSheet(webAppUrl, nextMembers),
            'deleting team member'
          );
        }
      },
    });
  };

  const handleReorderTeamMembers = (sourceId: string, targetId: string) => {
    if (!unlockedSections.team) {
      setActiveTab('team');
      return;
    }
    const nextMembers = reorderByIds<TeamMember>(teamMembers, sourceId, targetId);
    if (nextMembers === teamMembers) return;
    setTeamMembers(nextMembers);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeTeamMembersToSheet(webAppUrl, nextMembers),
        'reordering team members'
      );
    }
  };

  const handleMoveTeamMemberDesignation = (
    sourceId: string,
    targetDesignation: string,
    targetId?: string
  ) => {
    if (!unlockedSections.team) {
      setActiveTab('team');
      return;
    }
    const nextMembers = moveTeamMemberToDesignation(
      teamMembers,
      sourceId,
      targetDesignation,
      targetId
    );
    if (nextMembers === teamMembers) return;
    setTeamMembers(nextMembers);
    if (isSheetWriteReady) {
      runSheetWrite(
        writeTeamMembersToSheet(webAppUrl, nextMembers),
        'moving team member designation'
      );
    }
  };

  // Clear all data in every section (and connected Google Sheet while keeping Settings)
  const handleClearAllData = () => {
    requireAdminAuth(() => {
      setDeleteModalConfig({
        isOpen: true,
        title: 'Clear All App & Sheet Data?',
        description:
          'This will clear all admins, projects, designer allotments, client movements, device allocations, and team details so every section starts empty for fresh data entry.',
        sheetImpactNote: isSheetWriteReady
          ? `This will also clear all data rows in Google Sheet "${spreadsheetTitle}" (Admins, Projects, Designers, ClientMovements, DeviceAllocations, TeamDetails) while keeping your Settings passcodes.`
          : undefined,
        onConfirm: () => {
          setAdmins([]);
          setProjects([]);
          setDesigners([]);
          setMovements([]);
          setDevices([]);
          setTeamMembers([]);
          localStorage.removeItem(STORAGE_KEYS.ADMINS);
          localStorage.removeItem(STORAGE_KEYS.PROJECTS);
          localStorage.removeItem(STORAGE_KEYS.DESIGNERS);
          localStorage.removeItem(STORAGE_KEYS.MOVEMENTS);
          localStorage.removeItem(STORAGE_KEYS.DEVICES);
          localStorage.removeItem(STORAGE_KEYS.TEAM_MEMBERS);
          localStorage.setItem(STORAGE_KEYS.CLEAN_SLATE, 'true');
          if (isSheetWriteReady) {
            runSheetWrite(
              clearAllDataInSheet(
                webAppUrl,
                passcodes,
                adminUsername || DEFAULT_ADMIN_USERNAME
              ),
              'clearing Google Sheet data'
            );
          }
        },
      });
    });
  };

  // Projects currently assigned to an existing admin (shown on Admins board & All Projects Directory).
  // Unassigned projects remain in `projects` so their scopes stay intact in Scope Management.
  const assignedProjects = useMemo(() => {
    const adminIds = new Set(admins.map((a) => a.id));
    return projects.filter((p) => Boolean(p.adminId) && adminIds.has(p.adminId));
  }, [projects, admins]);

  // Filtered admins according to search query
  const filteredAdmins = admins.filter((admin) => {
    const adminProjects = assignedProjects.filter((p) => p.adminId === admin.id);
    const matchesName = admin.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = admin.department.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesProject = adminProjects.some((p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return matchesName || matchesDept || matchesProject;
  });

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans antialiased selection:bg-orange-200 selection:text-black">
      {/* Header / Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        isAdminLoggedIn={isAdminLoggedIn}
        unlockedSections={unlockedSections}
        onOpenLogin={() => setIsAdminLoginModalOpen(true)}
        onLogout={handleLogout}
        onOpenAddAdmin={handleOpenAddAdmin}
        onOpenAddProject={() => handleOpenAddProject()}
        onOpenAddClient={() => handleOpenAddClient()}
        onOpenAddDevice={() => handleOpenAddDevice()}
        onOpenAddTeamMember={handleOpenAddTeamMember}
        onClearAllData={handleClearAllData}
        onOpenChangePassword={() => handleOpenChangePassword('admin')}
        sheetStatus={sheetStatus}
        spreadsheetTitle={spreadsheetTitle}
        onOpenSheetsModal={() => openSheetsModal('connect')}
        onRefreshSheet={() => {
          if (webAppUrl) {
            refreshFromGoogleSheet(webAppUrl, false).catch(() => {});
          }
        }}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Google Sheets Sync / Error Banners */}
        {sheetError && (
          <div className="mb-4 p-3 rounded-xl bg-pink-50 border border-pink-200 flex flex-wrap items-center justify-between gap-3 text-xs text-pink-800">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-pink-600 shrink-0" />
              <span className="font-semibold break-words">{sheetError}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openSheetsModal('connect')}
                className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-pink-100 text-pink-800 border border-pink-300 rounded-lg transition-colors cursor-pointer"
              >
                Sheet Settings
              </button>
              {webAppUrl && (
                <button
                  type="button"
                  onClick={() => {
                    handleDisconnectSheet();
                    setSheetError(null);
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-pink-100 text-pink-800 border border-pink-300 rounded-lg transition-colors cursor-pointer"
                >
                  Disconnect
                </button>
              )}
              <button
                type="button"
                onClick={() => setSheetError(null)}
                className="text-pink-600 hover:text-pink-800 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {!webAppUrl && (
          <div className="mb-5 p-3.5 rounded-2xl bg-white border border-zinc-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs font-black text-black">
                  Connect Your Google Sheet (No Google Login Required)
                </p>
                <p className="text-[11px] font-medium text-zinc-600">
                  Deploy your Google Sheet&apos;s Apps Script as a Web App and paste its URL so edits &amp; your preset passcode sync live across all devices.
                </p>
              </div>
            </div>
            <button
              id="banner-apps-script-btn"
              type="button"
              onClick={() => openSheetsModal('connect')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Connect Sheet / Next Step</span>
            </button>
          </div>
        )}

        {webAppUrl && sheetStatus === 'needs_setup' && (
          <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="text-xs font-black text-amber-950">
                  Google Sheet &quot;{spreadsheetTitle || 'Connected Sheet'}&quot; Is Missing Tables
                </p>
                <p className="text-[11px] font-medium text-amber-800">
                  Missing tabs: <span className="font-mono font-bold text-amber-950">{missingTabs.join(', ')}</span>. Click to initialize empty sheet tables.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openSheetsModal('connect')}
              className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
            >
              Fix Missing Tabs
            </button>
          </div>
        )}

        {webAppUrl && unfetchedTabs.length > 0 && (
          <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <AlertCircle className="w-5 h-5 text-orange-600 shrink-0" />
              <div>
                <p className="text-xs font-black text-amber-950">
                  Sheet Tab Saved, But Apps Script Is Not Fetching: <span className="font-mono">{unfetchedTabs.join(', ')}</span>
                </p>
                <p className="text-[11px] font-medium text-amber-900">
                  The <span className="font-mono font-semibold">{unfetchedTabs.join(', ')}</span> tab exists in your Google Sheet, but your deployed Apps Script <span className="font-mono">doGet(e)</span> is on an older version that skips reading it. Update <span className="font-mono">Code.gs</span> and deploy a <strong>New version</strong> so all devices fetch it.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openSheetsModal('webapp_code')}
              className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
            >
              Update Apps Script
            </button>
          </div>
        )}

        {/* Statistics Bar (shown only in Admins & Assignments and All Projects Directory) */}
        {(activeTab === 'admins' || activeTab === 'projects') && (
          <StatsBar admins={admins} projects={assignedProjects} />
        )}

        {/* Tab 1: Admins Overview & Assignments */}
        {activeTab === 'admins' && (
          <div id="admins-tab-content" className="space-y-8">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h2 className="text-xl font-black text-black">Admins Column Board</h2>
                <p className="text-xs font-medium text-zinc-500 mt-0.5">
                  Social media and Branding / One-time projects structured per admin column.
                </p>
              </div>

              <div className="flex items-center gap-3">
                {/* View Switcher Toggle */}
                <div className="flex items-center bg-white border border-zinc-200 p-1 rounded-xl shadow-2xs">
                  <button
                    id="switch-view-kanban-btn"
                    onClick={() => setAdminViewMode('kanban')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      adminViewMode === 'kanban'
                        ? 'bg-black text-white shadow-xs'
                        : 'text-zinc-600 hover:text-black'
                    }`}
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>Columns</span>
                  </button>
                  <button
                    id="switch-view-stack-btn"
                    onClick={() => setAdminViewMode('stack')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      adminViewMode === 'stack'
                        ? 'bg-black text-white shadow-xs'
                        : 'text-zinc-600 hover:text-black'
                    }`}
                  >
                    <Rows className="w-3.5 h-3.5" />
                    <span>Rows</span>
                  </button>
                </div>

                <button
                  id="add-admin-main-btn"
                  onClick={handleOpenAddAdmin}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add Admin</span>
                </button>
              </div>
            </div>

            {filteredAdmins.length === 0 ? (
              admins.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-12 text-center shadow-xs">
                  <FolderKanban className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-black mb-1">No Admins Added Yet</h3>
                  <p className="text-sm text-zinc-500 max-w-sm mx-auto mb-5">
                    Create your first Admin column to start adding Social Media and Branding projects.
                  </p>
                  <button
                    id="add-first-admin-btn"
                    onClick={handleOpenAddAdmin}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add First Admin</span>
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center shadow-xs">
                  <FolderKanban className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-black mb-1">No Admins Found</h3>
                  <p className="text-sm text-zinc-500 max-w-sm mx-auto mb-4">
                    No admins match your search term &quot;{searchQuery}&quot;.
                  </p>
                  <button
                    onClick={() => setSearchQuery('')}
                    className="px-4 py-2 text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-xl transition-colors cursor-pointer"
                  >
                    Clear Search
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-10">
                {/* SECTION 1: Social Media Projects Board */}
                <div id="social-media-board-section" className="space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-black">Social Media Projects</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200">
                          {assignedProjects.filter((p) => p.projectType !== 'branding').length} Projects
                        </span>
                      </div>
                      <p className="text-xs font-medium text-zinc-500 mt-0.5">
                        Active social media retainer client accounts per admin.
                      </p>
                    </div>
                  </div>

                  {adminViewMode === 'kanban' ? (
                    <AdminKanbanBoard
                      admins={filteredAdmins}
                      projects={assignedProjects.filter((p) => p.projectType !== 'branding')}
                      projectType="social_media"
                      onEditAdmin={handleEditAdmin}
                      onDeleteAdmin={handleDeleteAdmin}
                      onAddProjectForAdmin={(adminId, type) => handleOpenAddProject(adminId, type || 'social_media')}
                      onEditProject={handleEditProject}
                      onDeleteProject={handleRemoveProjectFromAdmin}
                      onQuickStatusChange={handleQuickStatusChange}
                      onOpenAddAdmin={handleOpenAddAdmin}
                      onReorderAdmins={handleReorderAdmins}
                      onMoveProjectCard={handleMoveProjectCard}
                    />
                  ) : (
                    <div className="space-y-4">
                      {filteredAdmins.map((admin) => {
                        const adminProjects = assignedProjects.filter(
                          (p) => p.adminId === admin.id && p.projectType !== 'branding'
                        );
                        return (
                          <AdminCard
                            key={`sm-${admin.id}`}
                            admin={admin}
                            projects={adminProjects}
                            onEditAdmin={handleEditAdmin}
                            onDeleteAdmin={handleDeleteAdmin}
                            onAddProjectForAdmin={(adminId) => handleOpenAddProject(adminId, 'social_media')}
                            onEditProject={handleEditProject}
                            onDeleteProject={handleRemoveProjectFromAdmin}
                            onReorderAdmins={handleReorderAdmins}
                            onMoveProjectCard={handleMoveProjectCard}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* SECTION 2: Branding / One-time Projects Board */}
                <div id="branding-board-section" className="space-y-3 pt-6 border-t border-zinc-200">
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-black">Branding / One-time Projects</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-pink-50 text-pink-700 border border-pink-200">
                          {assignedProjects.filter((p) => p.projectType === 'branding').length} Projects
                        </span>
                      </div>
                      <p className="text-xs font-medium text-zinc-500 mt-0.5">
                        Brand identity, logo design, packaging, and one-time deliverables per admin.
                      </p>
                    </div>
                  </div>

                  {adminViewMode === 'kanban' ? (
                    <AdminKanbanBoard
                      admins={filteredAdmins}
                      projects={assignedProjects.filter((p) => p.projectType === 'branding')}
                      projectType="branding"
                      onEditAdmin={handleEditAdmin}
                      onDeleteAdmin={handleDeleteAdmin}
                      onAddProjectForAdmin={(adminId, type) => handleOpenAddProject(adminId, type || 'branding')}
                      onEditProject={handleEditProject}
                      onDeleteProject={handleRemoveProjectFromAdmin}
                      onQuickStatusChange={handleQuickStatusChange}
                      onOpenAddAdmin={handleOpenAddAdmin}
                      onReorderAdmins={handleReorderAdmins}
                      onMoveProjectCard={handleMoveProjectCard}
                    />
                  ) : (
                    <div className="space-y-4">
                      {filteredAdmins.map((admin) => {
                        const adminProjects = assignedProjects.filter(
                          (p) => p.adminId === admin.id && p.projectType === 'branding'
                        );
                        return (
                          <AdminCard
                            key={`branding-${admin.id}`}
                            admin={admin}
                            projects={adminProjects}
                            onEditAdmin={handleEditAdmin}
                            onDeleteAdmin={handleDeleteAdmin}
                            onAddProjectForAdmin={(adminId) => handleOpenAddProject(adminId, 'branding')}
                            onEditProject={handleEditProject}
                            onDeleteProject={handleRemoveProjectFromAdmin}
                            onReorderAdmins={handleReorderAdmins}
                            onMoveProjectCard={handleMoveProjectCard}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Section below Admins Column Board: Designer Allotments per Admin */}
            <AdminDesignerAllotment
              admins={admins}
              designers={designers}
              onAddDesignerForAdmin={(adminId) => handleOpenAddDesigner(adminId)}
              onEditDesigner={handleEditDesigner}
              onDeleteDesigner={handleDeleteDesigner}
              onReorderAdmins={handleReorderAdmins}
              onMoveDesignerCard={handleMoveDesignerCard}
            />
          </div>
        )}

        {/* Tab 2: All Projects Directory */}
        {activeTab === 'projects' && (
          <ProjectsView
            projects={assignedProjects}
            admins={admins}
            searchQuery={searchQuery}
            onAddProject={() => handleOpenAddProject()}
            onEditProject={handleEditProject}
            onDeleteProject={handleDeleteProject}
            onQuickStatusChange={handleQuickStatusChange}
            onReorderProjects={handleReorderProjects}
            onMoveProjectToCycle={handleMoveProjectToCycle}
          />
        )}

        {/* Tab 2b: Scope Management (List View) */}
        {activeTab === 'scope' && (
          <ScopeManagementView
            projects={projects}
            admins={admins}
            globalSearchQuery={searchQuery}
            isAdminLoggedIn={isAdminLoggedIn}
            onAddProject={() => handleOpenAddProject()}
            onEditProject={handleEditProject}
            onRequireAdminAuth={requireAdminAuth}
            onUpdateProjectScopeCount={handleUpdateProjectScopeCount}
            onReorderProjects={handleReorderProjects}
            onReorderAdmins={handleReorderAdmins}
            onMoveProjectCard={handleMoveProjectCard}
          />
        )}

        {/* Tab 3: Client Movement (Onboarded & Exit Clients) */}
        {activeTab === 'clients' && (
          !unlockedSections.clients ? (
            <SectionLockScreen
              sectionTitle="Client Movement (Onboard & Exit)"
              sectionDescription="This section contains sensitive client onboarding classifications and exit reasons. Enter the section passcode to unlock and view records."
              currentPassword={passcodes.clients}
              presetPassword={DEFAULT_SECTION_PASSCODE}
              passcodeLabel="section passcode"
              onUnlockSuccess={() =>
                setUnlockedSections((prev) => ({ ...prev, clients: true }))
              }
              onOpenChangePassword={() => handleOpenChangePassword('sections')}
            />
          ) : (
            <ClientMovementView
              movements={movements}
              admins={admins}
              projects={projects}
              isAdminLoggedIn={isAdminLoggedIn}
              onOpenAddClient={handleOpenAddClient}
              onEditClient={handleEditClient}
              onDeleteClient={handleDeleteClient}
              onRequireAdminAuth={(action) => {
                if (unlockedSections.clients) {
                  action();
                } else {
                  setActiveTab('clients');
                }
              }}
              onLockSection={() =>
                setUnlockedSections((prev) => ({ ...prev, clients: false }))
              }
              onMoveClientMovement={handleMoveClientMovement}
            />
          )
        )}

        {/* Tab 4: Device Allocation for Admins */}
        {activeTab === 'devices' && (
          !unlockedSections.devices ? (
            <SectionLockScreen
              sectionTitle="Device & SIM Allocation"
              sectionDescription="This section contains sensitive admin device hardware, IMEI numbers, and company SIM lines. Enter the section passcode to unlock and view allocations."
              currentPassword={passcodes.devices}
              presetPassword={DEFAULT_SECTION_PASSCODE}
              passcodeLabel="section passcode"
              onUnlockSuccess={() =>
                setUnlockedSections((prev) => ({ ...prev, devices: true }))
              }
              onOpenChangePassword={() => handleOpenChangePassword('sections')}
            />
          ) : (
            <DeviceAllocationView
              devices={devices}
              admins={admins}
              isAdminLoggedIn={isAdminLoggedIn}
              onOpenAddDevice={handleOpenAddDevice}
              onEditDevice={handleEditDevice}
              onDeleteDevice={handleDeleteDevice}
              onRequireAdminAuth={(action) => {
                if (unlockedSections.devices) {
                  action();
                } else {
                  setActiveTab('devices');
                }
              }}
              onLockSection={() =>
                setUnlockedSections((prev) => ({ ...prev, devices: false }))
              }
              onReorderDevices={handleReorderDevices}
              onReorderAdmins={handleReorderAdminsFromDevices}
              onMoveDeviceToAdmin={handleMoveDeviceToAdmin}
            />
          )
        )}

        {/* Tab 5: Team Details Directory */}
        {activeTab === 'team' && (
          !unlockedSections.team ? (
            <SectionLockScreen
              sectionTitle="Team Details Directory"
              sectionDescription="This section contains personal and office contact numbers, mail IDs, and residential addresses of team members. Enter the section passcode to unlock and view records."
              currentPassword={passcodes.team}
              presetPassword={DEFAULT_SECTION_PASSCODE}
              passcodeLabel="section passcode"
              onUnlockSuccess={() =>
                setUnlockedSections((prev) => ({ ...prev, team: true }))
              }
              onOpenChangePassword={() => handleOpenChangePassword('sections')}
            />
          ) : (
            <TeamDetailsView
              teamMembers={teamMembers}
              globalSearchQuery={searchQuery}
              onOpenAddMember={handleOpenAddTeamMember}
              onEditMember={handleEditTeamMember}
              onDeleteMember={handleDeleteTeamMember}
              onRequireAdminAuth={(action) => {
                if (unlockedSections.team) {
                  action();
                } else {
                  setActiveTab('team');
                }
              }}
              onLockSection={() =>
                setUnlockedSections((prev) => ({ ...prev, team: false }))
              }
              onReorderTeamMembers={handleReorderTeamMembers}
              onMoveMemberToDesignation={handleMoveTeamMemberDesignation}
            />
          )
        )}
      </main>

      {/* Modals */}
      <AdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onSave={handleSaveAdmin}
        initialAdmin={editingAdmin}
      />

      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onSave={handleSaveProject}
        initialProject={editingProject}
        admins={admins}
        defaultAdminId={defaultProjectAdminId}
        defaultProjectType={defaultProjectType}
      />

      <DesignerModal
        isOpen={isDesignerModalOpen}
        onClose={() => setIsDesignerModalOpen(false)}
        onSave={handleSaveDesigner}
        initialDesigner={editingDesigner}
        admins={admins}
        defaultAdminId={defaultDesignerAdminId}
      />

      <ClientMovementModal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
        onSave={handleSaveClient}
        initialMovement={editingClientMovement}
        admins={admins}
        projects={projects}
        defaultClientType={defaultClientMovementType}
        defaultMonth={defaultMovementMonth}
      />

      <DeviceModal
        isOpen={isDeviceModalOpen}
        onClose={() => setIsDeviceModalOpen(false)}
        onSave={handleSaveDevice}
        initialDevice={editingDevice}
        admins={admins}
        defaultAdminId={defaultDeviceAdminId}
      />

      <TeamMemberModal
        isOpen={isTeamModalOpen}
        onClose={() => setIsTeamModalOpen(false)}
        onSave={handleSaveTeamMember}
        initialMember={editingTeamMember}
      />

      <AdminLoginModal
        isOpen={isAdminLoginModalOpen}
        onClose={() => setIsAdminLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
        currentPassword={passcodes.admin}
      />

      <ChangePasswordModal
        isOpen={isChangePasswordModalOpen}
        onClose={() => setIsChangePasswordModalOpen(false)}
        passcodes={passcodes}
        defaultTarget={changePasswordTarget}
        isAdminLoggedIn={isAdminLoggedIn}
        expectedUsername={adminUsername}
        isSheetConnected={isSheetWriteReady}
        onChangePassword={handleChangePassword}
      />

      <ConfirmDeleteModal
        isOpen={deleteModalConfig.isOpen}
        onClose={() => setDeleteModalConfig({ ...deleteModalConfig, isOpen: false })}
        onConfirm={deleteModalConfig.onConfirm}
        title={deleteModalConfig.title}
        description={deleteModalConfig.description}
        sheetImpactNote={deleteModalConfig.sheetImpactNote}
        confirmLabel={deleteModalConfig.confirmLabel}
      />

      <GoogleSheetsModal
        isOpen={isSheetsModalOpen}
        onClose={() => setIsSheetsModalOpen(false)}
        webAppUrl={webAppUrl}
        spreadsheetTitle={spreadsheetTitle}
        spreadsheetUrl={spreadsheetUrl}
        missingTabs={missingTabs}
        unfetchedTabs={unfetchedTabs}
        initialTab={sheetsModalInitialTab}
        sheetStatus={sheetStatus}
        lastSyncedAt={lastSyncedAt}
        onConnectWebAppUrl={handleConnectWebAppUrl}
        onDisconnectSheet={handleDisconnectSheet}
        onRefreshFromSheet={async () => {
          if (webAppUrl) {
            await refreshFromGoogleSheet(webAppUrl, false);
          }
        }}
        onPushCurrentDataToSheet={handlePushCurrentDataToSheet}
        onClearAllData={handleClearAllData}
      />
    </div>
  );
}

