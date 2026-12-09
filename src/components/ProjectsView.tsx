import React, { useState } from 'react';
import { 
  FolderPlus, 
  Edit2, 
  Trash2, 
  Filter, 
  ArrowUpDown,
  Plus,
  Clock,
  Calendar,
  Layers,
  GripVertical,
  LayoutGrid,
  Table as TableIcon,
  Columns,
} from 'lucide-react';
import { Admin, Project, ProjectStatus, BillingCycle } from '../types';
import { reorderStringList } from '../utils/reorder';

interface ProjectsViewProps {
  projects: Project[];
  admins: Admin[];
  searchQuery: string;
  onAddProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => void;
  onReorderProjects?: (sourceProjectId: string, targetProjectId: string) => void;
  onMoveProjectToCycle?: (
    sourceProjectId: string,
    targetCycle: BillingCycle,
    targetProjectId?: string
  ) => void;
}

export const BILLING_CYCLE_ORDER: Record<string, number> = {
  '1 to 30 or 31': 1,
  '5 to 5': 2,
  '10 to 10': 3,
  '15 to 15': 4,
  '20 to 20': 5,
  '25 to 25': 6,
};

export const getProjectCycle = (p: Project): BillingCycle => {
  if (p.billingCycle) {
    if (p.billingCycle.includes('30') || p.billingCycle.includes('31')) return '1 to 30 or 31';
    if (p.billingCycle.includes('5 to 5')) return '5 to 5';
    if (p.billingCycle.includes('10 to 10')) return '10 to 10';
    if (p.billingCycle.includes('15 to 15')) return '15 to 15';
    if (p.billingCycle.includes('20 to 20')) return '20 to 20';
    if (p.billingCycle.includes('25 to 25')) return '25 to 25';
    return p.billingCycle;
  }
  // Fallback inferred from start date day of month
  const dateStr = p.startDate || p.createdAt || '';
  if (dateStr) {
    const day = parseInt(dateStr.split('-')[2] || '1', 10);
    if (day <= 3 || day >= 28) return '1 to 30 or 31';
    if (day <= 7) return '5 to 5';
    if (day <= 12) return '10 to 10';
    if (day <= 17) return '15 to 15';
    if (day <= 22) return '20 to 20';
    return '25 to 25';
  }
  return '1 to 30 or 31';
};

const DEFAULT_CYCLE_ORDER: BillingCycle[] = [
  '1 to 30 or 31',
  '5 to 5',
  '10 to 10',
  '15 to 15',
  '20 to 20',
  '25 to 25',
];

const CYCLE_ORDER_STORAGE_KEY = 'admin_portal_project_cycle_order_v1';

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  admins,
  searchQuery,
  onAddProject,
  onEditProject,
  onDeleteProject,
  onReorderProjects,
  onMoveProjectToCycle,
}) => {
  const [selectedAdminId, setSelectedAdminId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedCycle, setSelectedCycle] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'lists'>('table');
  const [cycleOrder, setCycleOrder] = useState<BillingCycle[]>(() => {
    try {
      const saved = localStorage.getItem(CYCLE_ORDER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as BillingCycle[];
        if (Array.isArray(parsed) && parsed.length === DEFAULT_CYCLE_ORDER.length) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_CYCLE_ORDER;
  });
  const [draggedCycle, setDraggedCycle] = useState<BillingCycle | null>(null);
  const [dragOverCycle, setDragOverCycle] = useState<BillingCycle | null>(null);
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverProjectId, setDragOverProjectId] = useState<string | null>(null);
  // Default to 'billing_cycle' order as requested
  const [sortBy, setSortBy] = useState<'billing_cycle' | 'custom' | 'name' | 'admin' | 'status' | 'priority'>('billing_cycle');

  const formatDateBadge = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatProjectDates = (project: Project) => {
    const start = formatDateBadge(project.startDate || project.createdAt);
    const end = formatDateBadge(project.endDate || project.dueDate);

    if (start && end) {
      return `${start} - ${end}`;
    }
    return start || end || '-';
  };

  const getCycleBadgeColor = (cycle: BillingCycle) => {
    switch (cycle) {
      case '1 to 30 or 31':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case '5 to 5':
        return 'bg-pink-50 text-pink-700 border-pink-200';
      case '10 to 10':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case '15 to 15':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case '20 to 20':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case '25 to 25':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    }
  };

  // Filtering projects
  const filteredProjects = projects.filter((project) => {
    const admin = admins.find((a) => a.id === project.adminId);
    const cycle = getProjectCycle(project);

    const matchesSearch =
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (project.category && project.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (admin && admin.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      cycle.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAdmin = selectedAdminId === 'all' || project.adminId === selectedAdminId;
    const matchesType =
      selectedType === 'all' ||
      (selectedType === 'social_media'
        ? project.projectType !== 'branding'
        : project.projectType === 'branding');
    const matchesCycle = selectedCycle === 'all' || cycle === selectedCycle;
    const matchesStatus = selectedStatus === 'all' || project.status === selectedStatus;
    const matchesPriority = selectedPriority === 'all' || project.priority === selectedPriority;

    return matchesSearch && matchesAdmin && matchesType && matchesCycle && matchesStatus && matchesPriority;
  });

  // Sorting: Default in billing cycle order, or preserve manual drag order when 'custom' is active
  const sortedProjects =
    sortBy === 'custom'
      ? filteredProjects
      : [...filteredProjects].sort((a, b) => {
          if (sortBy === 'billing_cycle') {
            const cycleA = getProjectCycle(a);
            const cycleB = getProjectCycle(b);
            const orderA = BILLING_CYCLE_ORDER[cycleA] || 99;
            const orderB = BILLING_CYCLE_ORDER[cycleB] || 99;
            if (orderA !== orderB) return orderA - orderB;
            return a.name.localeCompare(b.name);
          }
          if (sortBy === 'name') return a.name.localeCompare(b.name);
          if (sortBy === 'status') return a.status.localeCompare(b.status);
          if (sortBy === 'priority') return a.priority.localeCompare(b.priority);
          if (sortBy === 'admin') {
            const adminA = admins.find((ad) => ad.id === a.adminId)?.name || '';
            const adminB = admins.find((ad) => ad.id === b.adminId)?.name || '';
            return adminA.localeCompare(adminB);
          }
          return 0;
        });

  const handleProjectDragStart = (e: React.DragEvent, projectId: string) => {
    if (!onReorderProjects) return;
    setDraggedProjectId(projectId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', projectId);
  };

  const handleProjectDragOver = (e: React.DragEvent, projectId: string) => {
    if (!draggedProjectId || draggedProjectId === projectId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverProjectId !== projectId) {
      setDragOverProjectId(projectId);
    }
  };

  const handleProjectDrop = (e: React.DragEvent, targetProjectId: string) => {
    e.preventDefault();
    const sourceId = draggedProjectId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetProjectId && onReorderProjects) {
      setSortBy('custom');
      onReorderProjects(sourceId, targetProjectId);
    }
    setDraggedProjectId(null);
    setDragOverProjectId(null);
  };

  const handleProjectDragEnd = () => {
    setDraggedProjectId(null);
    setDragOverProjectId(null);
    setDraggedCycle(null);
    setDragOverCycle(null);
  };

  const handleReorderCycles = (sourceCycle: BillingCycle, targetCycle: BillingCycle) => {
    const nextOrder = reorderStringList(cycleOrder, sourceCycle, targetCycle) as BillingCycle[];
    setCycleOrder(nextOrder);
    try {
      localStorage.setItem(CYCLE_ORDER_STORAGE_KEY, JSON.stringify(nextOrder));
    } catch {
      // Ignore storage error
    }
  };

  // Unique billing cycle counts for quick overview
  const cycleCounts = {
    '1 to 30 or 31': projects.filter((p) => getProjectCycle(p) === '1 to 30 or 31').length,
    '5 to 5': projects.filter((p) => getProjectCycle(p) === '5 to 5').length,
    '10 to 10': projects.filter((p) => getProjectCycle(p) === '10 to 10').length,
    '15 to 15': projects.filter((p) => getProjectCycle(p) === '15 to 15').length,
    '20 to 20': projects.filter((p) => getProjectCycle(p) === '20 to 20').length,
    '25 to 25': projects.filter((p) => getProjectCycle(p) === '25 to 25').length,
  };

  return (
    <div id="projects-view-container" className="space-y-6">
      {/* Quick Billing Cycle Summary Tabs / Strip */}
      <div className="bg-white p-3 rounded-2xl border border-zinc-200 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider px-2 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-orange-500" />
            <span>Cycles:</span>
          </span>
          <button
            onClick={() => setSelectedCycle('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedCycle === 'all'
                ? 'bg-black text-white shadow-xs'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            All ({projects.length})
          </button>
          {(['1 to 30 or 31', '5 to 5', '10 to 10', '15 to 15', '20 to 20', '25 to 25'] as BillingCycle[]).map((cycle) => (
            <button
              key={cycle}
              onClick={() => setSelectedCycle(selectedCycle === cycle ? 'all' : cycle)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                selectedCycle === cycle
                  ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-orange-300'
              }`}
            >
              <span>{cycle}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                selectedCycle === cycle ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
              }`}>
                {cycleCounts[cycle]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Directory Filters & Controls */}
      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-700 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5 text-orange-500" />
            <span>Filters:</span>
          </div>

          {/* Admin Filter */}
          <select
            id="filter-admin-select"
            value={selectedAdminId}
            onChange={(e) => setSelectedAdminId(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
          >
            <option value="all">All Admins ({admins.length})</option>
            {admins.map((admin) => (
              <option key={admin.id} value={admin.id}>
                {admin.name}
              </option>
            ))}
          </select>

          {/* Billing Cycle Filter */}
          <select
            id="filter-cycle-select"
            value={selectedCycle}
            onChange={(e) => setSelectedCycle(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
          >
            <option value="all">All Billing Cycles</option>
            <option value="1 to 30 or 31">1 to 30 or 31 ({cycleCounts['1 to 30 or 31']})</option>
            <option value="5 to 5">5 to 5 ({cycleCounts['5 to 5']})</option>
            <option value="10 to 10">10 to 10 ({cycleCounts['10 to 10']})</option>
            <option value="15 to 15">15 to 15 ({cycleCounts['15 to 15']})</option>
            <option value="20 to 20">20 to 20 ({cycleCounts['20 to 20']})</option>
            <option value="25 to 25">25 to 25 ({cycleCounts['25 to 25']})</option>
          </select>

          {/* Project Type Filter */}
          <select
            id="filter-type-select"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
          >
            <option value="all">All Project Types</option>
            <option value="social_media">Social Media Projects</option>
            <option value="branding">Branding / One-time</option>
          </select>

          {/* Status Filter */}
          <select
            id="filter-status-select"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="In Progress">In Progress</option>
            <option value="On Hold">On Hold</option>
            <option value="Completed">Completed</option>
          </select>

          {/* Partnership Level Filter */}
          <select
            id="filter-priority-select"
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
          >
            <option value="all">All Partnership Levels</option>
            <option value="Execution">Execution</option>
            <option value="Content">Content</option>
            <option value="Strategic">Strategic</option>
            <option value="Leadership">Leadership</option>
          </select>
        </div>

        {/* Sorting, View Mode & Add Project */}
        <div className="flex items-center justify-between w-full md:w-auto gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" />
            <span className="text-xs text-zinc-500 font-medium">Sort:</span>
            <select
              id="sort-projects-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-bold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
            >
              <option value="billing_cycle">Billing Cycle Order (1-30/31, 5-5, 10-10, 15-15, 20-20, 25-25)</option>
              <option value="custom">Custom Drag Order</option>
              <option value="name">Project Name</option>
              <option value="admin">Assigned Admin</option>
              <option value="status">Status</option>
              <option value="priority">Partnership Level</option>
            </select>
          </div>

          <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1 shadow-2xs">
            <button
              id="projects-view-lists-btn"
              type="button"
              onClick={() => setViewMode('lists')}
              title="Cycle Lists View (Drag Lists Left & Right)"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'lists'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              id="projects-view-cards-btn"
              type="button"
              onClick={() => setViewMode('cards')}
              title="Cards Grid View (Drag Up, Down, Left, Right)"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              id="projects-view-table-btn"
              type="button"
              onClick={() => setViewMode('table')}
              title="Table View (Drag Up & Down)"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <TableIcon className="w-4 h-4" />
            </button>
          </div>

          <button
            id="projects-directory-add-btn"
            onClick={onAddProject}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Projects Counter & Sort notice */}
      <div className="flex items-center justify-between text-xs text-zinc-500 px-1 font-medium flex-wrap gap-2">
        <p>
          Showing <span className="font-bold text-black">{sortedProjects.length}</span> of{' '}
          <span className="font-bold text-black">{projects.length}</span> total projects
          {selectedCycle !== 'all' && (
            <span className="ml-1.5 text-orange-600 font-bold">({selectedCycle} cycle)</span>
          )}
        </p>
        {sortBy === 'billing_cycle' ? (
          <p className="text-[11px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
            <Layers className="w-3 h-3 text-orange-600" />
            <span>Billing Cycle Order: 1-30/31 → 5-5 → 10-10 → 15-15 → 20-20 → 25-25</span>
          </p>
        ) : sortBy === 'custom' ? (
          <p className="text-[11px] font-semibold text-orange-600">
            Custom Drag Order active · drag any {viewMode === 'cards' ? 'card up, down, left, or right' : 'row up or down'}
          </p>
        ) : null}
      </div>

      {/* Projects Table / List */}
      {sortedProjects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center shadow-xs">
          <FolderPlus className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-black mb-1">
            {projects.length === 0 ? 'No Projects Added Yet' : 'No Projects Found'}
          </h3>
          <p className="text-sm text-zinc-500 max-w-sm mx-auto mb-5 font-normal">
            {projects.length === 0
              ? 'Start by adding your first Social Media or Branding project.'
              : 'No projects match your current filters or search query. Try clearing filters or adding a new project.'}
          </p>
          {projects.length === 0 ? (
            <button
              id="add-first-project-btn"
              onClick={onAddProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Project</span>
            </button>
          ) : (
            <button
              id="reset-filter-btn"
              onClick={() => {
                setSelectedAdminId('all');
                setSelectedCycle('all');
                setSelectedStatus('all');
                setSelectedPriority('all');
                setSelectedType('all');
              }}
              className="px-4 py-2 text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-xl transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : viewMode === 'lists' ? (
        /* CYCLE LISTS VIEW (Drag Cycle Lists Left & Right + Drag Cards Across Cycles) */
        <div className="flex items-start gap-4 overflow-x-auto pb-4 scrollbar-thin">
          {(selectedCycle === 'all' ? cycleOrder : [selectedCycle as BillingCycle]).map(
            (cycle, idx, visibleCycles) => {
              const cycleProjects = sortedProjects.filter((p) => getProjectCycle(p) === cycle);
              const isDraggingCycle = draggedCycle === cycle;
              const isCycleDropTarget =
                dragOverCycle === cycle &&
                ((draggedCycle && draggedCycle !== cycle) || Boolean(draggedProjectId));
              const draggedCycleIdx = draggedCycle ? visibleCycles.indexOf(draggedCycle) : -1;
              const cycleDropSide =
                draggedCycle &&
                dragOverCycle === cycle &&
                draggedCycle !== cycle &&
                draggedCycleIdx !== -1
                  ? idx < draggedCycleIdx
                    ? 'left'
                    : 'right'
                  : null;

              return (
                <div
                  key={cycle}
                  id={`projects-cycle-list-${cycle.replace(/\s+/g, '-')}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedCycle(cycle);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/x-cycle-list', cycle);
                  }}
                  onDragOver={(e) => {
                    if (!draggedCycle && !draggedProjectId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverCycle !== cycle) setDragOverCycle(cycle);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedCycle && draggedCycle !== cycle) {
                      handleReorderCycles(draggedCycle, cycle);
                    } else if (draggedProjectId) {
                      setSortBy('custom');
                      if (onMoveProjectToCycle) {
                        onMoveProjectToCycle(draggedProjectId, cycle);
                      }
                    }
                    handleProjectDragEnd();
                  }}
                  onDragEnd={handleProjectDragEnd}
                  className={`w-[275px] sm:w-[295px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-220px)] shadow-xs overflow-hidden transition-all ${
                    isDraggingCycle
                      ? 'opacity-45 border-orange-400 scale-[0.99]'
                      : cycleDropSide === 'left'
                      ? 'border-orange-500 border-l-4 border-l-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                      : cycleDropSide === 'right'
                      ? 'border-orange-500 border-r-4 border-r-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                      : isCycleDropTarget
                      ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                      : 'border-zinc-200'
                  }`}
                >
                  <div
                    className="px-3 py-2.5 border-b border-zinc-200 flex items-center justify-between bg-white cursor-grab active:cursor-grabbing"
                    title="Drag list left or right to reorder"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border font-mono truncate ${getCycleBadgeColor(
                          cycle
                        )}`}
                      >
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span className="truncate">{cycle}</span>
                      </span>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold text-zinc-700 bg-zinc-100 rounded-full shrink-0 tabular-nums">
                      {cycleProjects.length}
                    </span>
                  </div>

                  <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
                    {cycleProjects.length === 0 ? (
                      <div className="p-4 text-center border border-dashed border-zinc-300 rounded-xl bg-white text-[11px] font-semibold text-zinc-500">
                        {draggedProjectId ? 'Drop card here' : 'No projects in cycle'}
                      </div>
                    ) : (
                      cycleProjects.map((project) => {
                        const admin = admins.find((a) => a.id === project.adminId);
                        const isDragging = draggedProjectId === project.id;
                        const isDragTarget =
                          dragOverProjectId === project.id && draggedProjectId !== project.id;

                        return (
                          <div
                            key={project.id}
                            draggable={Boolean(onMoveProjectToCycle || onReorderProjects)}
                            onDragStart={(e) => {
                              e.stopPropagation();
                              handleProjectDragStart(e, project.id);
                            }}
                            onDragOver={(e) => {
                              if (!draggedProjectId) return;
                              e.preventDefault();
                              e.stopPropagation();
                              e.dataTransfer.dropEffect = 'move';
                              setDragOverProjectId(project.id);
                              setDragOverCycle(cycle);
                            }}
                            onDrop={(e) => {
                              if (!draggedProjectId) return;
                              e.preventDefault();
                              e.stopPropagation();
                              if (draggedProjectId !== project.id) {
                                setSortBy('custom');
                                if (onMoveProjectToCycle) {
                                  onMoveProjectToCycle(draggedProjectId, cycle, project.id);
                                } else if (onReorderProjects) {
                                  onReorderProjects(draggedProjectId, project.id);
                                }
                              }
                              handleProjectDragEnd();
                            }}
                            onDragEnd={(e) => {
                              e.stopPropagation();
                              handleProjectDragEnd();
                            }}
                            className={`group bg-white border rounded-xl p-3 shadow-xs transition-all cursor-grab active:cursor-grabbing ${
                              isDragging
                                ? 'opacity-45 border-orange-400 scale-[0.98]'
                                : isDragTarget
                                ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                                : 'border-zinc-200 hover:border-orange-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                                <div className="min-w-0">
                                  <h4 className="text-xs font-black text-black truncate">
                                    {project.name}
                                  </h4>
                                  {project.category && (
                                    <p className="text-[10px] text-zinc-500 truncate">
                                      {project.category}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onEditProject(project)}
                                  title="Edit Project"
                                  className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteProject(project.id)}
                                  title="Delete Project"
                                  className="p-1 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-zinc-100 text-[10px]">
                              {admin ? (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: admin.color }}
                                  />
                                  <span className="font-bold text-black truncate">
                                    {admin.name}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-zinc-400 italic">Unassigned</span>
                              )}

                              <span className="px-1.5 py-0.5 rounded font-bold bg-zinc-50 border border-zinc-200 text-zinc-600 shrink-0">
                                {project.priority}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            }
          )}
        </div>
      ) : viewMode === 'cards' ? (
        /* CARDS GRID VIEW (Drag Up, Down, Left, Right) */
        (() => {
          const renderProjectCard = (project: Project) => {
            const admin = admins.find((a) => a.id === project.adminId);
            const cycle = getProjectCycle(project);
            const isDragging = draggedProjectId === project.id;
            const isDragTarget = dragOverProjectId === project.id && draggedProjectId !== project.id;

            return (
              <div
                key={project.id}
                id={`dir-project-card-${project.id}`}
                draggable={Boolean(onReorderProjects)}
                onDragStart={(e) => handleProjectDragStart(e, project.id)}
                onDragOver={(e) => handleProjectDragOver(e, project.id)}
                onDragLeave={() => {
                  if (dragOverProjectId === project.id) setDragOverProjectId(null);
                }}
                onDrop={(e) => handleProjectDrop(e, project.id)}
                onDragEnd={handleProjectDragEnd}
                className={`group rounded-2xl p-4 border transition-all flex flex-col justify-between ${
                  onReorderProjects ? 'cursor-grab active:cursor-grabbing' : ''
                } ${
                  isDragging
                    ? 'opacity-45 border-dashed border-orange-400 bg-orange-50/40'
                    : isDragTarget
                    ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/30 shadow-md'
                    : 'bg-white border-zinc-200 hover:border-orange-300 shadow-2xs hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-zinc-100">
                    <div className="flex items-center gap-2 min-w-0">
                      {onReorderProjects && (
                        <GripVertical className="w-4 h-4 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-black truncate">
                          {project.name}
                        </h3>
                        {project.category && (
                          <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                            {project.category}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditProject(project)}
                        className="p-1.5 text-zinc-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                        title="Edit Project"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        className="p-1.5 text-zinc-500 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap gap-1.5 mt-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border font-mono ${getCycleBadgeColor(
                        cycle
                      )}`}
                    >
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>{cycle}</span>
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                        project.priority === 'Leadership'
                          ? 'bg-pink-50 text-pink-700 border-pink-200'
                          : project.priority === 'Strategic'
                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : project.priority === 'Content'
                          ? 'bg-orange-50 text-orange-700 border-orange-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {project.priority}
                    </span>
                    {project.projectType === 'branding' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-pink-50 text-pink-700 border border-pink-200">
                        Branding
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-zinc-100 text-xs">
                  {admin ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: admin.color }}
                      />
                      <span className="font-bold text-black truncate">{admin.name}</span>
                    </div>
                  ) : (
                    <span className="text-zinc-400 italic">Unassigned</span>
                  )}

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold text-zinc-600 bg-zinc-50 border border-zinc-200 shrink-0">
                    <Clock className="w-3 h-3 text-orange-500" />
                    <span>{formatProjectDates(project)}</span>
                  </span>
                </div>
              </div>
            );
          };

          if (sortBy === 'billing_cycle') {
            const groupedCycles = DEFAULT_CYCLE_ORDER.map((cycle) => ({
              cycle,
              items: sortedProjects.filter((p) => getProjectCycle(p) === cycle),
            })).filter((group) => group.items.length > 0);

            return (
              <div className="space-y-6">
                {groupedCycles.map(({ cycle, items }) => (
                  <div
                    key={cycle}
                    className="bg-zinc-50/70 rounded-2xl border border-zinc-200/90 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-200/80">
                      <span className="text-xs font-black uppercase tracking-wider text-zinc-700 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-orange-500" />
                        <span>{cycle} Billing Cycle Projects</span>
                      </span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-zinc-200 text-zinc-700">
                        {items.length} projects
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {items.map(renderProjectCard)}
                    </div>
                  </div>
                ))}
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedProjects.map(renderProjectCard)}
            </div>
          );
        })()
      ) : (
        (() => {
          const renderProjectRow = (project: Project) => {
            const admin = admins.find((a) => a.id === project.adminId);
            const cycle = getProjectCycle(project);
            const isDragging = draggedProjectId === project.id;
            const isDragTarget = dragOverProjectId === project.id && draggedProjectId !== project.id;

            return (
              <tr
                key={project.id}
                draggable={Boolean(onReorderProjects)}
                onDragStart={(e) => handleProjectDragStart(e, project.id)}
                onDragOver={(e) => handleProjectDragOver(e, project.id)}
                onDragLeave={() => {
                  if (dragOverProjectId === project.id) setDragOverProjectId(null);
                }}
                onDrop={(e) => handleProjectDrop(e, project.id)}
                onDragEnd={handleProjectDragEnd}
                className={`transition-colors ${
                  onReorderProjects ? 'cursor-grab active:cursor-grabbing' : ''
                } ${
                  isDragging
                    ? 'opacity-45 bg-orange-50/40'
                    : isDragTarget
                    ? 'bg-orange-50/70 outline outline-2 -outline-offset-2 outline-orange-400'
                    : 'hover:bg-orange-50/30'
                }`}
              >
                {/* Project Name & Category with Date */}
                <td className="py-3.5 px-4 font-bold text-black">
                  <div className="flex items-center justify-between gap-2 max-w-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      {onReorderProjects && (
                        <GripVertical className="w-3.5 h-3.5 text-zinc-300 hover:text-orange-400 shrink-0" />
                      )}
                      <span className="truncate">{project.name}</span>
                      {project.projectType === 'branding' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-pink-50 text-pink-700 border border-pink-200 shrink-0">
                          Branding
                        </span>
                      )}
                      {project.category && (
                        <span className="text-xs text-zinc-500 font-normal truncate">· {project.category}</span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-zinc-600 bg-zinc-50 border border-zinc-200 shrink-0">
                      <Clock className="w-3 h-3 text-orange-500" />
                      <span>{formatProjectDates(project)}</span>
                    </span>
                  </div>
                </td>

                {/* Billing Cycle Column */}
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border font-mono ${getCycleBadgeColor(
                      cycle
                    )}`}
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{cycle}</span>
                  </span>
                </td>

                {/* Admin Tag */}
                <td className="py-3.5 px-4">
                  {admin ? (
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: admin.color }}
                      />
                      <span className="font-bold text-black text-xs">{admin.name}</span>
                    </div>
                  ) : (
                    <span className="text-zinc-400 italic text-xs">Unassigned</span>
                  )}
                </td>

                {/* Partnership Level Tag */}
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${
                      project.priority === 'Leadership'
                        ? 'bg-pink-50 text-pink-700 border-pink-200'
                        : project.priority === 'Strategic'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : project.priority === 'Content'
                        ? 'bg-orange-50 text-orange-700 border-orange-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {project.priority}
                  </span>
                </td>

                {/* Action Buttons */}
                <td className="py-3.5 px-4 text-right space-x-1 whitespace-nowrap">
                  <button
                    id={`edit-proj-btn-${project.id}`}
                    onClick={() => onEditProject(project)}
                    className="p-1.5 text-zinc-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                    title="Edit Project"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    id={`delete-proj-btn-${project.id}`}
                    onClick={() => onDeleteProject(project.id)}
                    className="p-1.5 text-zinc-500 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
                    title="Delete Project (Removes from both Admins & Assignments and Projects Directory)"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            );
          };

          const renderTableColGroup = () => (
            <colgroup>
              <col className="w-[42%]" />
              <col className="w-[16%]" />
              <col className="w-[16%]" />
              <col className="w-[16%]" />
              <col className="w-[10%]" />
            </colgroup>
          );

          const renderTableHead = () => (
            <thead>
              <tr className="bg-zinc-50/70 border-b border-zinc-200 text-xs font-bold text-zinc-700 uppercase tracking-wider">
                <th className="py-2.5 px-4">Project Name & Category</th>
                <th className="py-2.5 px-4">Billing Cycle</th>
                <th className="py-2.5 px-4">Assigned Admin</th>
                <th className="py-2.5 px-4">Partnership Level</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
          );

          if (sortBy === 'billing_cycle') {
            const groupedCycles = DEFAULT_CYCLE_ORDER.map((cycle) => ({
              cycle,
              items: sortedProjects.filter((p) => getProjectCycle(p) === cycle),
            })).filter((group) => group.items.length > 0);

            return (
              <div className="space-y-4">
                {groupedCycles.map(({ cycle, items }) => (
                  <div
                    key={cycle}
                    className="bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-hidden"
                  >
                    <div className="bg-zinc-50/90 border-b border-zinc-200 py-2.5 px-4 flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-zinc-700 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-orange-500" />
                        <span>{cycle} Billing Cycle Projects</span>
                      </span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-zinc-200 text-zinc-700">
                        {items.length} projects
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left border-collapse table-fixed">
                        {renderTableColGroup()}
                        {renderTableHead()}
                        <tbody className="divide-y divide-zinc-200 text-sm">
                          {items.map(renderProjectRow)}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            );
          }

          return (
            <div className="bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left border-collapse table-fixed">
                  {renderTableColGroup()}
                  {renderTableHead()}
                  <tbody className="divide-y divide-zinc-200 text-sm">
                    {sortedProjects.map(renderProjectRow)}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
};
