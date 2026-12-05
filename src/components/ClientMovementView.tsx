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
} from 'lucide-react';
import { Admin, Project, ClientMovement, ClientMovementType } from '../types';
import { ClientMovementChart } from './ClientMovementChart';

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
      const [year, month] = monthStr.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1, 1);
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

  // Group filtered movements by month, preserving custom/dragged order inside each month
  const groupedByMonth = useMemo(() => {
    const groups: { [month: string]: ClientMovement[] } = {};
    filteredMovements.forEach((m) => {
      const key = m.month || 'Other';
      if (!groups[key]) groups[key] = [];
      groups[key].push(m);
    });

    // Return keys sorted descending
    const sortedKeys = Object.keys(groups).sort().reverse();
    return sortedKeys.map((key) => ({
      month: key,
      items: groups[key],
    }));
  }, [filteredMovements]);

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
                    : 'text-zinc-600 hover:text-emerald-700'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Onboarded</span>
                <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedType === 'onboarded' ? 'bg-emerald-700 text-white' : 'bg-emerald-100 text-emerald-800'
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
                    : 'text-zinc-600 hover:text-pink-700'
                }`}
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>Exit Clients</span>
                <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedType === 'exit' ? 'bg-pink-700 text-white' : 'bg-pink-100 text-pink-800'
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
                className="p-1.5 text-zinc-600 hover:text-black hover:bg-white rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-2">
                <Calendar className="w-3.5 h-3.5 text-orange-600 shrink-0" />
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
                className="p-1.5 text-zinc-600 hover:text-black hover:bg-white rounded-lg transition-colors cursor-pointer"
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-zinc-200">
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Viewing Period</span>
              <Calendar className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <p className="text-sm font-bold text-black mt-1 truncate">
              {formatMonthLabel(selectedMonth)}
            </p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Total Onboarded</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-emerald-700 tabular-nums">{stats.totalOnboarded}</span>
              <span className="text-[11px] text-emerald-800 font-semibold">
                new clients
              </span>
            </div>
          </div>

          <div className="bg-pink-50 border border-pink-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-pink-800 uppercase tracking-wider">Total Exited</span>
              <ArrowDownRight className="w-3.5 h-3.5 text-pink-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-pink-700 tabular-nums">{stats.totalExit}</span>
              <span className="text-[11px] text-pink-800 font-semibold">completed / churn</span>
            </div>
          </div>

          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Net Client Delta</span>
              <TrendingUp className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <p className={`text-xl font-black mt-1 tabular-nums ${
              stats.netMovement > 0
                ? 'text-emerald-700'
                : stats.netMovement < 0
                ? 'text-pink-700'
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

        {/* Filter by Admin */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-zinc-500" />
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
      </div>

      {/* Main Content: Month-wise Client Cards */}
      {groupedByMonth.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-6 h-6" />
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
        <div className="space-y-5">
          {groupedByMonth.map((group) => {
            const monthOnboarded = group.items.filter((m) => m.clientType === 'onboarded');
            const monthExit = group.items.filter((m) => m.clientType === 'exit');

            return (
              <div 
                key={group.month} 
                id={`month-section-${group.month}`}
                className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
              >
                {/* Month Group Header */}
                <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-zinc-200">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center font-bold text-xs">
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
                          e.preventDefault();
                          e.stopPropagation();
                          if (
                            draggedMovement &&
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
                        }}
                        onDragEnd={() => {
                          setDraggedMovement(null);
                          setDragOverTarget(null);
                        }}
                        className={`group rounded-lg px-3 py-2 border transition-all flex flex-col justify-between ${
                          onMoveClientMovement ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          isDragging
                            ? 'opacity-45 border-dashed border-orange-400 bg-orange-50/30'
                            : isCardDropTarget
                            ? 'border-orange-500 ring-2 ring-orange-400/60 bg-orange-50/40 shadow-sm'
                            : isOnboarded
                            ? 'bg-white border-emerald-200/90 hover:border-emerald-400 hover:shadow-xs'
                            : 'bg-white border-pink-200/90 hover:border-pink-400 hover:shadow-xs'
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
                            <p className="text-[11px] text-pink-900 bg-pink-50/70 border border-pink-100 rounded px-2 py-1 mt-1.5 line-clamp-2 flex items-start gap-1">
                              <AlertCircle className="w-3 h-3 text-pink-600 shrink-0 mt-0.5" />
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
                                <span className="text-zinc-800 font-semibold truncate">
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

                  return (
                    <div className="space-y-4">
                      {/* Subsection 1: Onboarding Projects */}
                      {showOnboardedSection && (
                        <div
                          id={`month-onboarded-section-${group.month}`}
                          onDragOver={(e) => {
                            if (!draggedMovement || draggedMovement.clientType !== 'onboarded') return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (
                              dragOverTarget?.month !== group.month ||
                              dragOverTarget?.clientType !== 'onboarded' ||
                              dragOverTarget?.cardId
                            ) {
                              setDragOverTarget({ month: group.month, clientType: 'onboarded' });
                            }
                          }}
                          onDragLeave={(e) => {
                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                            if (dragOverTarget?.month === group.month && dragOverTarget?.clientType === 'onboarded') {
                              setDragOverTarget(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (draggedMovement && draggedMovement.clientType === 'onboarded' && onMoveClientMovement) {
                              onMoveClientMovement(draggedMovement.id, group.month, 'onboarded');
                            }
                            setDraggedMovement(null);
                            setDragOverTarget(null);
                          }}
                          className={`space-y-2.5 rounded-xl transition-colors ${
                            isOnboardedZoneTarget ? 'bg-emerald-50/50 ring-2 ring-emerald-400/60 p-2 -m-2' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Onboarding Projects</span>
                              <span className="text-zinc-400">·</span>
                              <span className="tabular-nums text-emerald-700">
                                {monthOnboarded.length}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onRequireAdminAuth(() =>
                                  onOpenAddClient('onboarded', group.month)
                                )
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Onboarded</span>
                            </button>
                          </div>

                          {monthOnboarded.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {monthOnboarded.map(renderMovementCard)}
                            </div>
                          ) : (
                            <div className="rounded-lg border border-dashed border-emerald-300 py-3 px-4 text-center text-[11px] font-semibold text-emerald-700">
                              Drop Onboarded card here to move to {formatMonthLabel(group.month)}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Subsection 2: Exit Projects (Separated by hairline divider & spacing) */}
                      {showExitSection && (
                        <div
                          id={`month-exit-section-${group.month}`}
                          onDragOver={(e) => {
                            if (!draggedMovement || draggedMovement.clientType !== 'exit') return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (
                              dragOverTarget?.month !== group.month ||
                              dragOverTarget?.clientType !== 'exit' ||
                              dragOverTarget?.cardId
                            ) {
                              setDragOverTarget({ month: group.month, clientType: 'exit' });
                            }
                          }}
                          onDragLeave={(e) => {
                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                            if (dragOverTarget?.month === group.month && dragOverTarget?.clientType === 'exit') {
                              setDragOverTarget(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (draggedMovement && draggedMovement.clientType === 'exit' && onMoveClientMovement) {
                              onMoveClientMovement(draggedMovement.id, group.month, 'exit');
                            }
                            setDraggedMovement(null);
                            setDragOverTarget(null);
                          }}
                          className={`space-y-2.5 rounded-xl transition-colors ${
                            showOnboardedSection
                              ? 'pt-4 border-t border-zinc-200'
                              : ''
                          } ${isExitZoneTarget ? 'bg-pink-50/50 ring-2 ring-pink-400/60 p-2 -m-2' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-pink-800">
                              <UserMinus className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                              <span>Exit Projects</span>
                              <span className="text-zinc-400">·</span>
                              <span className="tabular-nums text-pink-700">
                                {monthExit.length}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onRequireAdminAuth(() =>
                                  onOpenAddClient('exit', group.month)
                                )
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-pink-700 hover:text-pink-900 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Exit</span>
                            </button>
                          </div>

                          {monthExit.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {monthExit.map(renderMovementCard)}
                            </div>
                          ) : (
                            <div className="rounded-lg border border-dashed border-pink-300 py-3 px-4 text-center text-[11px] font-semibold text-pink-700">
                              Drop Exit card here to move to {formatMonthLabel(group.month)}
                            </div>
                          )}
                        </div>
                      )}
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
