import React, { useState, useMemo } from 'react';
import {
  UserCheck,
  UserMinus,
  Calendar,
  AlertCircle,
  Plus,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Lock,
  GripVertical,
  Columns,
  CalendarRange,
} from 'lucide-react';
import { Admin, Project, ClientMovement, ClientMovementType } from '../types';
import { ClientMovementChart } from './ClientMovementChart';
import { reorderStringList } from '../utils/reorder';

interface ClientMovementViewProps {
  movements: ClientMovement[];
  admins: Admin[];
  projects: Project[];
  isAdminLoggedIn: boolean;
  onOpenAddClient: (type?: ClientMovementType, month?: string) => void;
  onEditClient: (movement: ClientMovement) => void;
  onDeleteClient: (movementId: string) => void;
  onRequireAdminAuth: (action: () => void) => void;
  onLockSection?: () => void;
  onMoveClientMovement?: (
    sourceId: string,
    targetMonth: string,
    targetClientType: ClientMovementType,
    targetId?: string
  ) => void;
}

const MONTH_ORDER_STORAGE_KEY = 'admin_portal_client_month_order_v1';
const SUBSECTION_ORDER_STORAGE_KEY = 'admin_portal_client_subsection_order_v1';

export const ClientMovementView: React.FC<ClientMovementViewProps> = ({
  movements,
  admins,
  onOpenAddClient,
  onEditClient,
  onDeleteClient,
  onRequireAdminAuth,
  onLockSection,
  onMoveClientMovement,
}) => {
  // Top right selections
  // 1. Client option: 'all' | 'onboarded' | 'exit'
  const [selectedType, setSelectedType] = useState<'all' | 'onboarded' | 'exit'>('all');
  // 2. Month-wise selector: 'all' or 'YYYY-MM'
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  // Additional search and admin filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAdminId, setSelectedAdminId] = useState('all');
  const [viewMode, setViewMode] = useState<'months' | 'lists'>('months');
  const [customMonthOrder, setCustomMonthOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(MONTH_ORDER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [subOrder, setSubOrder] = useState<ClientMovementType[]>(() => {
    try {
      const saved = localStorage.getItem(SUBSECTION_ORDER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          Array.isArray(parsed) &&
          parsed.length === 2 &&
          parsed.includes('onboarded') &&
          parsed.includes('exit')
        ) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage error
    }
    return ['onboarded', 'exit'];
  });
  const [draggedMonthKey, setDraggedMonthKey] = useState<string | null>(null);
  const [dragOverMonthKey, setDragOverMonthKey] = useState<string | null>(null);
  const [draggedSubSection, setDraggedSubSection] = useState<{
    month: string;
    clientType: ClientMovementType;
  } | null>(null);
  const [dragOverSubSection, setDragOverSubSection] = useState<{
    month: string;
    clientType: ClientMovementType;
  } | null>(null);
  const [draggedMovement, setDraggedMovement] = useState<{
    id: string;
    clientType: ClientMovementType;
    month: string;
  } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{
    month: string;
    clientType: ClientMovementType;
    cardId?: string;
  } | null>(null);

  // Compute all available months from movements sorted descending
  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    movements.forEach((m) => {
      if (m.month) monthsSet.add(m.month);
    });
    // Ensure current month is available even if no movements
    const currentMonth = new Date().toISOString().substring(0, 7);
    monthsSet.add(currentMonth);

    return Array.from(monthsSet).sort().reverse();
  }, [movements]);

  // Format month label like "November 2026"
  const formatMonthLabel = (monthStr: string) => {
    if (!monthStr || monthStr === 'all') return 'All Months';
    try {
      const parts = monthStr.split('-');
      if (parts.length < 2) return monthStr;
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) return monthStr;
      const date = new Date(year, month - 1, 1);
      if (isNaN(date.getTime())) return monthStr;
      return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    } catch {
      return monthStr;
    }
  };

  // Format date like "Nov 03, 2026"
  const formatDateLabel = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Filtered movements based on top-right option, month-wise selection, search, and admin
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      // Top right type selection
      if (selectedType !== 'all' && m.clientType !== selectedType) {
        return false;
      }
      // Top right month-wise selection
      if (selectedMonth !== 'all' && m.month !== selectedMonth) {
        return false;
      }
      // Admin filter
      if (selectedAdminId !== 'all' && m.adminId !== selectedAdminId) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesProject = m.projectName.toLowerCase().includes(query);
        const matchesExitReason = m.exitReason?.toLowerCase().includes(query);
        const matchesNotes = m.notes?.toLowerCase().includes(query);
        const admin = admins.find((a) => a.id === m.adminId);
        const matchesAdmin = admin?.name.toLowerCase().includes(query);

        if (!matchesProject && !matchesExitReason && !matchesNotes && !matchesAdmin) {
          return false;
        }
      }
      return true;
    });
  }, [movements, selectedType, selectedMonth, selectedAdminId, searchQuery, admins]);

  // Aggregate stats for the current view
  const stats = useMemo(() => {
    const scopeMovements = movements.filter((m) => {
      if (selectedMonth !== 'all' && m.month !== selectedMonth) return false;
      if (selectedAdminId !== 'all' && m.adminId !== selectedAdminId) return false;
      return true;
    });

    const onboarded = scopeMovements.filter((m) => m.clientType === 'onboarded');
    const exit = scopeMovements.filter((m) => m.clientType === 'exit');
    const net = onboarded.length - exit.length;

    return {
      totalOnboarded: onboarded.length,
      totalExit: exit.length,
      netMovement: net,
    };
  }, [movements, selectedMonth, selectedAdminId]);

  const chartMovements = useMemo(() => {
    if (selectedAdminId === 'all') return movements;
    return movements.filter((m) => m.adminId === selectedAdminId);
  }, [movements, selectedAdminId]);

  // Group filtered movements by month, honoring customMonthOrder if set
  const groupedByMonth = useMemo(() => {
    const groups: { [month: string]: ClientMovement[] } = {};
    filteredMovements.forEach((m) => {
      const key = m.month || 'Other';
      if (!groups[key]) groups[key] = [];
      groups[key].push(m);
    });

    const defaultSortedKeys = Object.keys(groups).sort().reverse();
    const orderSet = new Set(customMonthOrder);
    const orderedKeys = [
      ...customMonthOrder.filter((k) => k in groups),
      ...defaultSortedKeys.filter((k) => !orderSet.has(k)),
    ];

    return orderedKeys.map((key) => ({
      month: key,
      items: groups[key],
    }));
  }, [filteredMovements, customMonthOrder]);

  const handleReorderMonths = (sourceMonth: string, targetMonth: string) => {
    const currentKeys = groupedByMonth.map((g) => g.month);
    const nextOrder = reorderStringList(currentKeys, sourceMonth, targetMonth);
    setCustomMonthOrder(nextOrder);
    try {
      localStorage.setItem(MONTH_ORDER_STORAGE_KEY, JSON.stringify(nextOrder));
    } catch {
      // Ignore storage error
    }
  };

  const handleSwapSubSections = (
    sourceType: ClientMovementType,
    targetType: ClientMovementType
  ) => {
    if (sourceType === targetType) return;
    const nextOrder = reorderStringList(subOrder, sourceType, targetType) as ClientMovementType[];
    setSubOrder(nextOrder);
    try {
      localStorage.setItem(SUBSECTION_ORDER_STORAGE_KEY, JSON.stringify(nextOrder));
    } catch {
      // Ignore storage error
    }
  };

  // Handle month stepping with < >
  const handlePrevMonth = () => {
    if (selectedMonth === 'all') {
      if (availableMonths.length > 0) setSelectedMonth(availableMonths[0]);
      return;
    }
    const idx = availableMonths.indexOf(selectedMonth);
    if (idx < availableMonths.length - 1) {
      setSelectedMonth(availableMonths[idx + 1]);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 'all') return;
    const idx = availableMonths.indexOf(selectedMonth);
    if (idx > 0) {
      setSelectedMonth(availableMonths[idx - 1]);
    } else {
      setSelectedMonth('all');
    }
  };

  return (
    <div id="client-lifecycle-page" className="space-y-6">
      {/* Top Header & Prominent Top-Right Option Selectors */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left Title and Description */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-pink-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-black tracking-tight">
                Client Movement Tracker
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Month-wise registry of Onboarded Clients and Exit Clients (with exit reasons)
              </p>
            </div>
          </div>

          {/* TOP RIGHT SELECTION SECTION */}
          <div id="top-right-client-options" className="flex flex-wrap items-center gap-2.5 lg:justify-end">
            {/* Top Right Option 1: Onboarded vs Exit Client Selector */}
            <div className="inline-flex p-1 bg-zinc-100 border border-zinc-200 rounded-xl shadow-2xs">
              <button
                id="select-option-all"
                onClick={() => setSelectedType('all')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  selectedType === 'all'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-zinc-600 hover:text-black'
                }`}
              >
                All Clients
              </button>
              <button
                id="select-option-onboarded"
                onClick={() => setSelectedType('onboarded')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  selectedType === 'onboarded'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-black'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Onboarded</span>
                <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedType === 'onboarded' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                }`}>
                  {stats.totalOnboarded}
                </span>
              </button>
              <button
                id="select-option-exit"
                onClick={() => setSelectedType('exit')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  selectedType === 'exit'
                    ? 'bg-pink-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-black'
                }`}
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>Exit Clients</span>
                <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedType === 'exit' ? 'bg-white/20 text-white' : 'bg-pink-50 text-pink-700'
                }`}>
                  {stats.totalExit}
                </span>
              </button>
            </div>

            {/* Top Right Option 2: Month-wise Selector */}
            <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1">
              <button
                id="prev-month-btn"
                onClick={handlePrevMonth}
                title="Previous Month"
                className="p-1.5 text-zinc-500 hover:text-black hover:bg-white rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-2">
                <Calendar className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <select
                  id="top-right-month-select"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-transparent text-xs font-bold text-black focus:outline-none cursor-pointer py-1 pr-1"
                >
                  <option value="all" className="bg-white text-black">
                    All Months
                  </option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m} className="bg-white text-black">
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                id="next-month-btn"
                onClick={handleNextMonth}
                title="Next Month"
                className="p-1.5 text-zinc-500 hover:text-black hover:bg-white rounded-lg transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Top Right Action: Add Client Movement */}
            <button
              id="top-right-add-client-btn"
              onClick={() => {
                onRequireAdminAuth(() => {
                  onOpenAddClient(
                    selectedType === 'exit' ? 'exit' : 'onboarded',
                    selectedMonth !== 'all' ? selectedMonth : undefined
                  );
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Client</span>
            </button>

            {onLockSection && (
              <button
                id="lock-clients-section-btn"
                type="button"
                onClick={onLockSection}
                title="Lock Client Movement Section"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 rounded-xl transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>

        {/* Selected Month Banner & Quick Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-zinc-100">
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Viewing Period</span>
              <Calendar className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <p className="text-sm font-bold text-black mt-1 truncate">
              {formatMonthLabel(selectedMonth)}
            </p>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Total Onboarded</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-emerald-700 tabular-nums">{stats.totalOnboarded}</span>
              <span className="text-[11px] text-emerald-600 font-semibold">
                new clients
              </span>
            </div>
          </div>

          <div className="bg-pink-50/70 border border-pink-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-pink-700 uppercase tracking-wider">Total Exited</span>
              <ArrowDownRight className="w-3.5 h-3.5 text-pink-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-pink-700 tabular-nums">{stats.totalExit}</span>
              <span className="text-[11px] text-pink-600 font-semibold">completed / churn</span>
            </div>
          </div>

          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Net Client Delta</span>
              <TrendingUp className="w-3.5 h-3.5 text-zinc-500" />
            </div>
            <p className={`text-xl font-black mt-1 tabular-nums ${
              stats.netMovement > 0
                ? 'text-emerald-600'
                : stats.netMovement < 0
                ? 'text-pink-600'
                : 'text-black'
            }`}>
              {stats.netMovement > 0 ? `+${stats.netMovement}` : stats.netMovement}
            </p>
          </div>
        </div>
      </div>

      {/* Monthly Onboarding vs Exit Comparison Graph */}
      <ClientMovementChart
        movements={chartMovements}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
        formatMonthLabel={formatMonthLabel}
        onOpenAddClient={() => {
          onRequireAdminAuth(() => {
            onOpenAddClient(
              selectedType === 'exit' ? 'exit' : 'onboarded',
              selectedMonth !== 'all' ? selectedMonth : undefined
            );
          });
        }}
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="client-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by project name, admin, or exit reason..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-black placeholder-zinc-400 font-medium shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 hover:text-black font-semibold"
            >
              Clear
            </button>
          )}
        </div>

        {/* Filter by Admin & View Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-zinc-400" />
            <select
              id="client-admin-filter"
              value={selectedAdminId}
              onChange={(e) => setSelectedAdminId(e.target.value)}
              className="text-xs bg-white border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 shadow-2xs cursor-pointer"
            >
              <option value="all">All Admins</option>
              {admins.map((admin) => (
                <option key={admin.id} value={admin.id}>
                  {admin.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1 shadow-2xs">
            <button
              id="clients-view-months-btn"
              type="button"
              onClick={() => setViewMode('months')}
              title="Month Sections View (Drag Onboarding & Exit Lists Left & Right)"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                viewMode === 'months'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Months</span>
            </button>
            <button
              id="clients-view-lists-btn"
              type="button"
              onClick={() => setViewMode('lists')}
              title="Horizontal Lists View (Drag Month Lists Left & Right)"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                viewMode === 'lists'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Lists</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Month-wise Client Cards */}
      {groupedByMonth.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-6 h-6 text-zinc-400" />
          </div>
          <h3 className="text-base font-bold text-black">No client movements found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
            {searchQuery
              ? `No records matching "${searchQuery}". Try clearing search.`
              : `No ${selectedType !== 'all' ? selectedType : ''} records recorded for ${formatMonthLabel(selectedMonth)}.`}
          </p>
          <button
            onClick={() => {
              onRequireAdminAuth(() => {
                onOpenAddClient(
                  selectedType === 'exit' ? 'exit' : 'onboarded',
                  selectedMonth !== 'all' ? selectedMonth : undefined
                );
              });
            }}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record New Client</span>
          </button>
        </div>
      ) : (
        <div
          className={
            viewMode === 'lists'
              ? 'flex items-start gap-4 overflow-x-auto pb-4 scrollbar-thin'
              : 'space-y-5'
          }
        >
          {groupedByMonth.map((group, groupIdx) => {
            const monthOnboarded = group.items.filter((m) => m.clientType === 'onboarded');
            const monthExit = group.items.filter((m) => m.clientType === 'exit');
            const isDraggingMonth = draggedMonthKey === group.month;
            const draggedMonthIdx = draggedMonthKey
              ? groupedByMonth.findIndex((g) => g.month === draggedMonthKey)
              : -1;
            const monthDropSide =
              draggedMonthKey &&
              dragOverMonthKey === group.month &&
              draggedMonthKey !== group.month &&
              draggedMonthIdx !== -1
                ? groupIdx < draggedMonthIdx
                  ? 'left'
                  : 'right'
                : null;

            return (
              <div
                key={group.month}
                id={`month-section-${group.month}`}
                draggable
                onDragStart={(e) => {
                  setDraggedMonthKey(group.month);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/x-client-month', group.month);
                }}
                onDragOver={(e) => {
                  if (draggedMonthKey && draggedMonthKey !== group.month) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverMonthKey !== group.month) {
                      setDragOverMonthKey(group.month);
                    }
                  } else if (draggedMovement && viewMode === 'lists') {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverMonthKey !== group.month) {
                      setDragOverMonthKey(group.month);
                    }
                  }
                }}
                onDrop={(e) => {
                  if (draggedMonthKey && draggedMonthKey !== group.month) {
                    e.preventDefault();
                    handleReorderMonths(draggedMonthKey, group.month);
                    setDraggedMonthKey(null);
                    setDragOverMonthKey(null);
                  } else if (
                    draggedMovement &&
                    viewMode === 'lists' &&
                    onMoveClientMovement
                  ) {
                    e.preventDefault();
                    onMoveClientMovement(
                      draggedMovement.id,
                      group.month,
                      draggedMovement.clientType
                    );
                    setDraggedMovement(null);
                    setDragOverTarget(null);
                    setDragOverMonthKey(null);
                  }
                }}
                onDragEnd={() => {
                  setDraggedMonthKey(null);
                  setDragOverMonthKey(null);
                }}
                className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-all ${
                  viewMode === 'lists'
                    ? 'w-[315px] sm:w-[345px] shrink-0 max-h-[calc(100vh-200px)] flex flex-col overflow-hidden'
                    : ''
                } ${
                  isDraggingMonth
                    ? 'opacity-45 border-orange-400 scale-[0.99]'
                    : monthDropSide === 'left'
                    ? 'border-orange-500 border-l-4 border-l-orange-500 ring-2 ring-orange-200 bg-orange-50/30'
                    : monthDropSide === 'right'
                    ? 'border-orange-500 border-r-4 border-r-orange-500 ring-2 ring-orange-200 bg-orange-50/30'
                    : dragOverMonthKey === group.month && draggedMovement
                    ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/30'
                    : 'border-zinc-200'
                }`}
              >
                {/* Month Group Header */}
                <div
                  className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-zinc-100 cursor-grab active:cursor-grabbing shrink-0"
                  title="Drag month list left, right, up, or down to reorder"
                >
                  <div className="flex items-center gap-2">
                    <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 border border-orange-200 flex items-center justify-center font-bold text-xs">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-black uppercase tracking-wide">
                        {formatMonthLabel(group.month)}
                      </h3>
                      <span className="text-xs text-zinc-500 font-medium tabular-nums">
                        ({monthOnboarded.length} onboarded · {monthExit.length} exited)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                    <span className="text-emerald-700 inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      +{monthOnboarded.length} Onboarded
                    </span>
                    <span className="text-zinc-300">|</span>
                    <span className="text-pink-700 inline-flex items-center gap-1">
                      <UserMinus className="w-3.5 h-3.5" />
                      -{monthExit.length} Exited
                    </span>
                  </div>
                </div>

                {/* Separated Subsections: Onboarded Projects vs Exit Projects */}
                {(() => {
                  const renderMovementCard = (movement: ClientMovement) => {
                    const admin = admins.find((a) => a.id === movement.adminId);
                    const isOnboarded = movement.clientType === 'onboarded';
                    const isDragging = draggedMovement?.id === movement.id;
                    const isCardDropTarget =
                      dragOverTarget?.cardId === movement.id &&
                      draggedMovement?.id !== movement.id &&
                      draggedMovement?.clientType === movement.clientType;

                    return (
                      <div
                        key={movement.id}
                        id={`client-card-${movement.id}`}
                        draggable={Boolean(onMoveClientMovement)}
                        onDragStart={(e) => {
                          if (!onMoveClientMovement) return;
                          e.stopPropagation();
                          setDraggedMovement({
                            id: movement.id,
                            clientType: movement.clientType,
                            month: movement.month,
                          });
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', movement.id);
                        }}
                        onDragOver={(e) => {
                          if (
                            !draggedMovement ||
                            draggedMovement.id === movement.id ||
                            draggedMovement.clientType !== movement.clientType
                          ) {
                            return;
                          }
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverTarget?.cardId !== movement.id) {
                            setDragOverTarget({
                              month: movement.month,
                              clientType: movement.clientType,
                              cardId: movement.id,
                            });
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverTarget?.cardId === movement.id) {
                            setDragOverTarget(null);
                          }
                        }}
                        onDrop={(e) => {
                          if (!draggedMovement) return;
                          e.preventDefault();
                          e.stopPropagation();
                          if (
                            draggedMovement.id !== movement.id &&
                            draggedMovement.clientType === movement.clientType &&
                            onMoveClientMovement
                          ) {
                            onMoveClientMovement(
                              draggedMovement.id,
                              movement.month,
                              movement.clientType,
                              movement.id
                            );
                          }
                          setDraggedMovement(null);
                          setDragOverTarget(null);
                          setDragOverMonthKey(null);
                        }}
                        onDragEnd={(e) => {
                          e.stopPropagation();
                          setDraggedMovement(null);
                          setDragOverTarget(null);
                          setDragOverMonthKey(null);
                        }}
                        className={`group rounded-lg px-3 py-2 border transition-all flex flex-col justify-between ${
                          onMoveClientMovement ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          isDragging
                            ? 'opacity-45 border-dashed border-orange-400 bg-orange-50/40'
                            : isCardDropTarget
                            ? isOnboarded
                              ? 'border-emerald-500 ring-2 ring-emerald-200 bg-emerald-50/40 shadow-sm'
                              : 'border-pink-500 ring-2 ring-pink-200 bg-pink-50/40 shadow-sm'
                            : isOnboarded
                            ? 'bg-white border-emerald-200/80 hover:border-emerald-400 hover:shadow-xs'
                            : 'bg-white border-pink-200/80 hover:border-pink-400 hover:shadow-xs'
                        }`}
                      >
                        <div>
                          {/* Compact Top Row: Drag Handle + Project Name + Edit/Delete */}
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1 min-w-0">
                              {onMoveClientMovement && (
                                <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-500 shrink-0" />
                              )}
                              <h4 className="text-xs font-bold text-black truncate">
                                {movement.projectName}
                              </h4>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                id={`edit-client-${movement.id}`}
                                onClick={() => {
                                  onRequireAdminAuth(() => onEditClient(movement));
                                }}
                                title="Edit Record"
                                className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                id={`delete-client-${movement.id}`}
                                onClick={() => {
                                  onRequireAdminAuth(() => onDeleteClient(movement.id));
                                }}
                                title="Delete Record"
                                className="p-1 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Exit Reason (only for Exit clients, compact) */}
                          {!isOnboarded && (
                            <p className="text-[11px] text-pink-800 bg-pink-50/70 border border-pink-100 rounded px-2 py-1 mt-1.5 line-clamp-2 flex items-start gap-1">
                              <AlertCircle className="w-3 h-3 text-pink-500 shrink-0 mt-0.5" />
                              <span>{movement.exitReason || 'No exit reason recorded'}</span>
                            </p>
                          )}

                          {/* Optional 1-line note */}
                          {movement.notes && (
                            <p className="text-[11px] text-zinc-500 mt-1 truncate italic">
                              {movement.notes}
                            </p>
                          )}
                        </div>

                        {/* Compact Single-Line Footer: Admin + Type/Date */}
                        <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-zinc-100 text-[10px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {admin ? (
                              <>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: admin.color }}
                                />
                                <span className="text-zinc-700 font-semibold truncate">
                                  {admin.name}
                                </span>
                              </>
                            ) : (
                              <span className="text-zinc-400 italic truncate">Unassigned</span>
                            )}
                          </div>

                          <span className="text-zinc-500 tabular-nums shrink-0">
                            {isOnboarded && movement.projectType
                              ? `${movement.projectType === 'branding' ? 'Branding' : 'Social'} · `
                              : ''}
                            {formatDateLabel(movement.date)}
                          </span>
                        </div>
                      </div>
                    );
                  };

                  const isOnboardedZoneTarget =
                    dragOverTarget?.month === group.month &&
                    dragOverTarget?.clientType === 'onboarded' &&
                    !dragOverTarget?.cardId;
                  const isExitZoneTarget =
                    dragOverTarget?.month === group.month &&
                    dragOverTarget?.clientType === 'exit' &&
                    !dragOverTarget?.cardId;
                  const showOnboardedSection =
                    monthOnboarded.length > 0 ||
                    (draggedMovement?.clientType === 'onboarded' && draggedMovement.month !== group.month);
                  const showExitSection =
                    monthExit.length > 0 ||
                    (draggedMovement?.clientType === 'exit' && draggedMovement.month !== group.month);

                  const bothSubSectionsVisible = showOnboardedSection && showExitSection;

                  const subSections = subOrder
                    .map((subType) => {
                      const isOnboarded = subType === 'onboarded';
                      if (isOnboarded && !showOnboardedSection) return null;
                      if (!isOnboarded && !showExitSection) return null;
                      const items = isOnboarded ? monthOnboarded : monthExit;
                      const isZoneTarget = isOnboarded
                        ? isOnboardedZoneTarget
                        : isExitZoneTarget;
                      const isDraggingSub =
                        draggedSubSection?.month === group.month &&
                        draggedSubSection?.clientType === subType;
                      const isSubDropTarget =
                        draggedSubSection &&
                        draggedSubSection.month === group.month &&
                        draggedSubSection.clientType !== subType &&
                        dragOverSubSection?.month === group.month &&
                        dragOverSubSection?.clientType === subType;

                      return (
                        <div
                          key={subType}
                          id={`month-${subType}-section-${group.month}`}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDraggedSubSection({ month: group.month, clientType: subType });
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/x-client-subsection', subType);
                          }}
                          onDragOver={(e) => {
                            if (draggedSubSection && draggedSubSection.month === group.month) {
                              e.preventDefault();
                              e.stopPropagation();
                              e.dataTransfer.dropEffect = 'move';
                              setDragOverSubSection({ month: group.month, clientType: subType });
                              return;
                            }
                            if (!draggedMovement || draggedMovement.clientType !== subType) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            if (
                              dragOverTarget?.month !== group.month ||
                              dragOverTarget?.clientType !== subType ||
                              dragOverTarget?.cardId
                            ) {
                              setDragOverTarget({ month: group.month, clientType: subType });
                            }
                          }}
                          onDragLeave={(e) => {
                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                            if (dragOverSubSection?.clientType === subType) {
                              setDragOverSubSection(null);
                            }
                            if (
                              dragOverTarget?.month === group.month &&
                              dragOverTarget?.clientType === subType
                            ) {
                              setDragOverTarget(null);
                            }
                          }}
                          onDrop={(e) => {
                            if (!draggedSubSection && !draggedMovement) return;
                            if (
                              draggedSubSection &&
                              draggedSubSection.month === group.month &&
                              draggedSubSection.clientType !== subType
                            ) {
                              e.preventDefault();
                              e.stopPropagation();
                              handleSwapSubSections(draggedSubSection.clientType, subType);
                              setDraggedSubSection(null);
                              setDragOverSubSection(null);
                              return;
                            }
                            if (
                              draggedMovement &&
                              draggedMovement.clientType === subType &&
                              onMoveClientMovement
                            ) {
                              e.preventDefault();
                              e.stopPropagation();
                              onMoveClientMovement(draggedMovement.id, group.month, subType);
                              setDraggedMovement(null);
                              setDragOverTarget(null);
                              setDragOverMonthKey(null);
                            }
                          }}
                          onDragEnd={(e) => {
                            e.stopPropagation();
                            setDraggedSubSection(null);
                            setDragOverSubSection(null);
                          }}
                          className={`space-y-2.5 rounded-xl p-2.5 border transition-all ${
                            isDraggingSub
                              ? 'opacity-45 border-orange-400'
                              : isSubDropTarget
                              ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                              : isZoneTarget
                              ? isOnboarded
                                ? 'bg-emerald-50/60 border-emerald-300 ring-2 ring-emerald-300'
                                : 'bg-pink-50/60 border-pink-300 ring-2 ring-pink-300'
                              : 'border-zinc-200/80 bg-zinc-50/50'
                          }`}
                        >
                          <div
                            className="flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                            title="Drag list left or right"
                          >
                            <div
                              className={`flex items-center gap-1.5 text-xs font-bold ${
                                isOnboarded ? 'text-emerald-700' : 'text-pink-700'
                              }`}
                            >
                              <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                              {isOnboarded ? (
                                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <UserMinus className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>
                                {isOnboarded ? 'Onboarding Projects' : 'Exit Projects'}
                              </span>
                              <span className="text-zinc-300">·</span>
                              <span
                                className={`tabular-nums ${
                                  isOnboarded ? 'text-emerald-600' : 'text-pink-600'
                                }`}
                              >
                                {items.length}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onRequireAdminAuth(() =>
                                  onOpenAddClient(subType, group.month)
                                )
                              }
                              className={`inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                                isOnboarded
                                  ? 'text-emerald-700 hover:text-emerald-800'
                                  : 'text-pink-700 hover:text-pink-800'
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isOnboarded ? 'Add Onboarded' : 'Add Exit'}</span>
                            </button>
                          </div>

                          {items.length > 0 ? (
                            <div
                              className={
                                viewMode === 'lists'
                                  ? 'space-y-2'
                                  : bothSubSectionsVisible
                                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
                              }
                            >
                              {items.map(renderMovementCard)}
                            </div>
                          ) : (
                            <div
                              className={`rounded-lg border border-dashed py-3 px-4 text-center text-[11px] font-semibold ${
                                isOnboarded
                                  ? 'border-emerald-300 text-emerald-700'
                                  : 'border-pink-300 text-pink-700'
                              }`}
                            >
                              Drop {isOnboarded ? 'Onboarded' : 'Exit'} card here to move to{' '}
                              {formatMonthLabel(group.month)}
                            </div>
                          )}
                        </div>
                      );
                    })
                    .filter(Boolean);

                  return (
                    <div
                      className={
                        viewMode === 'lists'
                          ? 'space-y-3 overflow-y-auto flex-1 pr-0.5 custom-scrollbar'
                          : bothSubSectionsVisible
                          ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-start'
                          : 'space-y-4'
                      }
                    >
                      {subSections}
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
