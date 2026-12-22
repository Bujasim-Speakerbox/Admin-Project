import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ListChecks,
  Search,
  Filter,
  Plus,
  Edit2,
  GripVertical,
  FolderPlus,
  Columns,
  Table as TableIcon,
} from 'lucide-react';
import {
  Admin,
  Project,
  ProjectScope,
  ProjectType,
  SOCIAL_MEDIA_SCOPES,
  BRANDING_SCOPES,
  getScopesForProjectType,
} from '../types';

interface StickyScopeTableProps {
  stickyTop: number;
  scopes: ProjectScope[];
  children: React.ReactNode;
}

const ScopeTableColGroup: React.FC<{ scopes: ProjectScope[] }> = ({ scopes }) => {
  const isCompactBranding = scopes.length === 2;
  return (
    <colgroup>
      <col className={isCompactBranding ? 'w-[34%]' : 'w-[26%]'} />
      <col className={isCompactBranding ? 'w-[20%]' : 'w-[15%]'} />
      {scopes.map((scope) => (
        <col key={scope} className={isCompactBranding ? 'w-[18%]' : 'w-[8.5%]'} />
      ))}
      <col className={isCompactBranding ? 'w-[10%]' : 'w-[8%]'} />
    </colgroup>
  );
};

const StickyScopeTable: React.FC<StickyScopeTableProps> = ({ stickyTop, scopes, children }) => {
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const minWidthClass = scopes.length === 2 ? 'min-w-[680px]' : 'min-w-[920px]';

  const handleBodyScroll = () => {
    if (headerScrollRef.current && bodyScrollRef.current) {
      headerScrollRef.current.scrollLeft = bodyScrollRef.current.scrollLeft;
    }
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs">
      {/* Sticky header border bar that stays pinned below the navbar for this section */}
      <div
        style={{ top: stickyTop }}
        className="sticky z-20 bg-zinc-50 border-b-2 border-zinc-300 rounded-t-2xl shadow-sm"
      >
        <div ref={headerScrollRef} className="overflow-hidden rounded-t-2xl">
          <table className={`w-full ${minWidthClass} text-left border-collapse table-fixed`}>
            <ScopeTableColGroup scopes={scopes} />
            <thead>
              <tr className="text-xs font-bold text-zinc-700">
                <th scope="col" className="py-3 px-4">
                  Project Name
                </th>
                <th scope="col" className="py-3 px-4">
                  Assigned Admin
                </th>
                {scopes.map((scope) => (
                  <th
                    key={scope}
                    scope="col"
                    className="py-3 px-2 text-center whitespace-nowrap"
                  >
                    {scope}
                  </th>
                ))}
                <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
          </table>
        </div>
      </div>

      {/* Horizontally scrollable body kept in lockstep with the sticky header */}
      <div
        ref={bodyScrollRef}
        onScroll={handleBodyScroll}
        className="overflow-x-auto rounded-b-2xl"
      >
        <table className={`w-full ${minWidthClass} text-left border-collapse table-fixed`}>
          <ScopeTableColGroup scopes={scopes} />
          <tbody className="divide-y divide-zinc-200 text-xs">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface ScopeManagementViewProps {
  projects: Project[];
  admins: Admin[];
  globalSearchQuery: string;
  isAdminLoggedIn: boolean;
  onAddProject: () => void;
  onEditProject: (project: Project) => void;
  onRequireAdminAuth: (action: () => void) => void;
  onUpdateProjectScopeCount: (
    projectId: string,
    scope: ProjectScope,
    countValue: string
  ) => void;
  onReorderProjects?: (sourceProjectId: string, targetProjectId: string) => void;
  onReorderAdmins?: (sourceAdminId: string, targetAdminId: string) => void;
  onMoveProjectCard?: (
    sourceProjectId: string,
    targetAdminId: string,
    targetProjectId?: string
  ) => void;
}

export const ScopeManagementView: React.FC<ScopeManagementViewProps> = ({
  projects,
  admins,
  globalSearchQuery,
  isAdminLoggedIn,
  onAddProject,
  onEditProject,
  onRequireAdminAuth,
  onUpdateProjectScopeCount,
  onReorderProjects,
  onReorderAdmins,
  onMoveProjectCard,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [selectedAdminId, setSelectedAdminId] = useState<string>('all');
  const [selectedScopeFilter, setSelectedScopeFilter] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'lists'>('table');
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverProjectId, setDragOverProjectId] = useState<string | null>(null);
  const [draggedAdminId, setDraggedAdminId] = useState<string | null>(null);
  const [dragOverAdminId, setDragOverAdminId] = useState<string | null>(null);
  const [draftCounts, setDraftCounts] = useState<Record<string, string>>({});
  const [sortMode, setSortMode] = useState<'alphabetical' | 'custom'>('alphabetical');
  const [navbarHeight, setNavbarHeight] = useState<number>(0);

  useEffect(() => {
    const navbar = document.getElementById('main-navbar');
    if (!navbar) return;

    const updateHeight = () => {
      setNavbarHeight(Math.round(navbar.getBoundingClientRect().height));
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(navbar);
    window.addEventListener('resize', updateHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateHeight);
    };
  }, []);

  const effectiveSearch = (localSearch || globalSearchQuery).trim().toLowerCase();

  const scopeCounts = useMemo(() => {
    const counts: Record<ProjectScope, number> = {
      Creatives: 0,
      Videos: 0,
      'Grid Post': 0,
      Stories: 0,
      Collaterals: 0,
      Shoot: 0,
      'Logo Designs': 0,
      Deliverables: 0,
    };

    projects.forEach((project) => {
      const projectScopes = Array.isArray(project.scopes) ? project.scopes : [];
      const typeScopes = getScopesForProjectType(project.projectType);
      typeScopes.forEach((scope) => {
        const numericVal = parseInt(project.scopeDeliverables?.[scope] || '', 10);
        if (!isNaN(numericVal) && numericVal > 0) {
          counts[scope] += numericVal;
        } else if (projectScopes.includes(scope)) {
          counts[scope] += 1;
        }
      });
    });

    return counts;
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const matches = projects.filter((project) => {
      const admin = admins.find((a) => a.id === project.adminId);
      const projectScopes = Array.isArray(project.scopes) ? project.scopes : [];
      const typeScopes = getScopesForProjectType(project.projectType);
      const activeTypeScopes = projectScopes.filter((s) => typeScopes.includes(s));

      if (selectedAdminId !== 'all' && project.adminId !== selectedAdminId) {
        return false;
      }

      if (
        selectedType !== 'all' &&
        (selectedType === 'social_media'
          ? project.projectType === 'branding'
          : project.projectType !== 'branding')
      ) {
        return false;
      }

      if (selectedScopeFilter === 'assigned') {
        if (activeTypeScopes.length === 0) return false;
      } else if (selectedScopeFilter === 'unassigned') {
        if (activeTypeScopes.length > 0) return false;
      } else if (
        selectedScopeFilter !== 'all' &&
        !activeTypeScopes.includes(selectedScopeFilter as ProjectScope)
      ) {
        return false;
      }

      if (effectiveSearch) {
        const deliverableValues = typeScopes
          .map((s) => project.scopeDeliverables?.[s])
          .filter(Boolean)
          .join(' ');
        const haystack = [
          project.name,
          admin?.name,
          activeTypeScopes.join(' '),
          deliverableValues,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(effectiveSearch)) {
          return false;
        }
      }

      return true;
    });

    if (sortMode === 'alphabetical') {
      return [...matches].sort((a, b) =>
        (a.name || '').trim().localeCompare((b.name || '').trim(), undefined, { sensitivity: 'base' })
      );
    }

    return matches;
  }, [
    projects,
    admins,
    selectedAdminId,
    selectedType,
    selectedScopeFilter,
    effectiveSearch,
    sortMode,
  ]);

  const socialMediaProjects = useMemo(
    () => filteredProjects.filter((p) => p.projectType !== 'branding'),
    [filteredProjects]
  );

  const brandingProjects = useMemo(
    () => filteredProjects.filter((p) => p.projectType === 'branding'),
    [filteredProjects]
  );

  const handleRowDragStart = (e: React.DragEvent, projectId: string) => {
    if (!onReorderProjects) return;
    setDraggedProjectId(projectId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', projectId);
  };

  const handleRowDragOver = (e: React.DragEvent, projectId: string) => {
    if (!draggedProjectId || draggedProjectId === projectId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverProjectId !== projectId) {
      setDragOverProjectId(projectId);
    }
  };

  const handleRowDrop = (e: React.DragEvent, targetProjectId: string) => {
    e.preventDefault();
    const sourceId = draggedProjectId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetProjectId && onReorderProjects) {
      setSortMode('custom');
      onReorderProjects(sourceId, targetProjectId);
    }
    setDraggedProjectId(null);
    setDragOverProjectId(null);
  };

  const handleRowDragEnd = () => {
    setDraggedProjectId(null);
    setDragOverProjectId(null);
  };

  const resetColumnDrag = () => {
    setDraggedAdminId(null);
    setDragOverAdminId(null);
    setDraggedProjectId(null);
    setDragOverProjectId(null);
  };

  const visibleAdminsForLists = useMemo(() => {
    if (selectedAdminId === 'all') return admins;
    return admins.filter((a) => a.id === selectedAdminId);
  }, [admins, selectedAdminId]);

  return (
    <div id="scope-management-page" className="space-y-4">
      {/* Top Section Header & Compact Scope Summary Strip */}
      <div className="bg-white border border-zinc-200 rounded-2xl px-4 py-3.5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-pink-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <ListChecks className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-black tracking-tight leading-tight">
                Scope Management
              </h2>
              <p className="text-[11px] text-zinc-500 truncate">
                Social Media: Creatives, Videos, Grid Post, Stories, Collaterals, Shoot · Branding: Logo Designs, Deliverables
              </p>
            </div>
          </div>

          <button
            id="scope-add-project-btn"
            type="button"
            onClick={onAddProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-lg shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Project &amp; Scope</span>
          </button>
        </div>

        {/* Interactive Scope Breakdown Counters */}
        <div className="mt-3 pt-3 border-t border-zinc-100 space-y-2.5">
          {selectedType !== 'branding' && (
            <div className="space-y-1.5">
              {selectedType === 'all' && (
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Social Media Scopes
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {SOCIAL_MEDIA_SCOPES.map((scope) => {
                  const isActive = selectedScopeFilter === scope;
                  return (
                    <button
                      key={scope}
                      id={`scope-summary-filter-${scope.toLowerCase().replace(/\s+/g, '-')}`}
                      type="button"
                      onClick={() => setSelectedScopeFilter(isActive ? 'all' : scope)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-orange-50 border-orange-400 ring-1 ring-orange-200 text-orange-800'
                          : 'bg-zinc-50 border-zinc-200 hover:border-orange-300'
                      }`}
                    >
                      <span
                        className={`text-xs font-bold truncate ${
                          isActive ? 'text-orange-700' : 'text-zinc-600'
                        }`}
                      >
                        {scope}
                      </span>
                      <span className="text-sm font-black text-black tabular-nums shrink-0">
                        {scopeCounts[scope]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedType !== 'social_media' && (
            <div className="space-y-1.5">
              {selectedType === 'all' && (
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500 shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Branding Scopes
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {BRANDING_SCOPES.map((scope) => {
                  const isActive = selectedScopeFilter === scope;
                  return (
                    <button
                      key={scope}
                      id={`scope-summary-filter-${scope.toLowerCase().replace(/\s+/g, '-')}`}
                      type="button"
                      onClick={() => setSelectedScopeFilter(isActive ? 'all' : scope)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-pink-50 border-pink-400 ring-1 ring-pink-200 text-pink-800'
                          : 'bg-zinc-50 border-zinc-200 hover:border-pink-300'
                      }`}
                    >
                      <span
                        className={`text-xs font-bold truncate ${
                          isActive ? 'text-pink-700' : 'text-zinc-600'
                        }`}
                      >
                        {scope}
                      </span>
                      <span className="text-sm font-black text-black tabular-nums shrink-0">
                        {scopeCounts[scope]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="scope-search-input"
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search by project name, admin, scope, or quantity..."
            className="w-full pl-9 pr-14 py-2 text-xs bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-medium"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 hover:text-black font-semibold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-700">
            <Filter className="w-3.5 h-3.5 text-orange-500" />
            <span>Filters:</span>
          </div>

          <select
            id="scope-filter-select"
            value={selectedScopeFilter}
            onChange={(e) => setSelectedScopeFilter(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
          >
            <option value="all">All Scopes ({projects.length})</option>
            <option value="assigned">With Scope Assigned</option>
            <option value="unassigned">No Scope Assigned</option>
            {selectedType !== 'branding' && (
              <optgroup label="Social Media Scopes">
                {SOCIAL_MEDIA_SCOPES.map((scope) => (
                  <option key={scope} value={scope}>
                    {scope} ({scopeCounts[scope]})
                  </option>
                ))}
              </optgroup>
            )}
            {selectedType !== 'social_media' && (
              <optgroup label="Branding Scopes">
                {BRANDING_SCOPES.map((scope) => (
                  <option key={scope} value={scope}>
                    {scope} ({scopeCounts[scope]})
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          <select
            id="scope-admin-filter"
            value={selectedAdminId}
            onChange={(e) => setSelectedAdminId(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
          >
            <option value="all">All Admins ({admins.length})</option>
            {admins.map((admin) => (
              <option key={admin.id} value={admin.id}>
                {admin.name}
              </option>
            ))}
          </select>

          <select
            id="scope-type-filter"
            value={selectedType}
            onChange={(e) => {
              const nextType = e.target.value;
              setSelectedType(nextType);
              if (
                selectedScopeFilter !== 'all' &&
                selectedScopeFilter !== 'assigned' &&
                selectedScopeFilter !== 'unassigned' &&
                nextType !== 'all'
              ) {
                const allowed = getScopesForProjectType(nextType as ProjectType);
                if (!allowed.includes(selectedScopeFilter as ProjectScope)) {
                  setSelectedScopeFilter('all');
                }
              }
            }}
            className="text-xs bg-zinc-50 border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
          >
            <option value="all">All Project Types</option>
            <option value="social_media">Social Media</option>
            <option value="branding">Branding / One-time</option>
          </select>

          <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1 shadow-2xs">
            <button
              id="scope-view-table-btn"
              type="button"
              onClick={() => setViewMode('table')}
              title="List View (Table)"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              id="scope-view-lists-btn"
              type="button"
              onClick={() => setViewMode('lists')}
              title="Lists Board View (Drag Lists Left & Right)"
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

      {/* Counter & Quick Hint */}
      <div className="flex items-center justify-between text-xs text-zinc-500 px-1 font-medium flex-wrap gap-2">
        <p>
          Showing <span className="font-bold text-black tabular-nums">{filteredProjects.length}</span> of{' '}
          <span className="font-bold text-black tabular-nums">{projects.length}</span> projects
          <span className="mx-1.5 text-zinc-300">·</span>
          {sortMode === 'alphabetical' ? (
            <span className="text-zinc-700 font-semibold">Alphabetical (A–Z)</span>
          ) : (
            <button
              type="button"
              onClick={() => setSortMode('alphabetical')}
              className="text-orange-600 hover:text-orange-700 font-semibold underline cursor-pointer"
            >
              Reset to A–Z
            </button>
          )}
        </p>
        <p className="text-[11px] text-zinc-500">
          {viewMode === 'lists'
            ? 'Drag Admin lists left or right to reorder, or drag cards across lists'
            : 'Type scope counts directly in any column or edit a project'}
        </p>
      </div>

      {/* Scope Management List View */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
          <FolderPlus className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-black mb-1">
            {projects.length === 0 ? 'No Projects Added Yet' : 'No Matching Projects'}
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto mb-5">
            {projects.length === 0
              ? 'Add a project and select its scopes (Social Media: Creatives, Videos, Grid Post, Stories, Collaterals, Shoot; Branding: Logo Designs, Deliverables) to track deliverables here.'
              : 'No projects match your current search or scope filter.'}
          </p>
          {projects.length === 0 ? (
            <button
              type="button"
              onClick={onAddProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Project</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('');
                setSelectedAdminId('all');
                setSelectedScopeFilter('all');
                setSelectedType('all');
              }}
              className="px-4 py-2 text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-xl transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {[
            {
              id: 'scope-social-media-section',
              title: 'Social Media Projects',
              items: socialMediaProjects,
              accentDot: 'bg-orange-500',
              scopes: SOCIAL_MEDIA_SCOPES as ProjectScope[],
            },
            {
              id: 'scope-branding-section',
              title: 'Branding / One-time Projects',
              items: brandingProjects,
              accentDot: 'bg-pink-500',
              scopes: BRANDING_SCOPES as ProjectScope[],
            },
          ]
            .filter((section) => section.items.length > 0)
            .map((section, idx) => (
              <section
                key={section.id}
                id={section.id}
                className={idx > 0 ? 'pt-5 border-t border-zinc-200 space-y-3' : 'space-y-3'}
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${section.accentDot} shrink-0`} />
                    <h3 className="text-sm font-black text-black tracking-tight">
                      {section.title}
                    </h3>
                    <span className="text-xs font-semibold text-zinc-500 tabular-nums">
                      ({section.items.length})
                    </span>
                  </div>
                </div>

                {viewMode === 'lists' ? (
                  <div className="flex items-start gap-4 overflow-x-auto pb-4 scrollbar-thin">
                    {visibleAdminsForLists.map((admin, idx) => {
                      const adminProjects = section.items.filter(
                        (p) => p.adminId === admin.id
                      );
                      const isDraggingCol = draggedAdminId === admin.id;
                      const isColTarget =
                        dragOverAdminId === admin.id &&
                        ((draggedAdminId && draggedAdminId !== admin.id) ||
                          Boolean(draggedProjectId));
                      const draggedColIdx = draggedAdminId
                        ? visibleAdminsForLists.findIndex((a) => a.id === draggedAdminId)
                        : -1;
                      const colDropSide =
                        draggedAdminId &&
                        dragOverAdminId === admin.id &&
                        draggedAdminId !== admin.id &&
                        draggedColIdx !== -1
                          ? idx < draggedColIdx
                            ? 'left'
                            : 'right'
                          : null;

                      return (
                        <div
                          key={`${section.id}-${admin.id}`}
                          draggable={Boolean(onReorderAdmins)}
                          onDragStart={(e) => {
                            if (!onReorderAdmins) return;
                            setDraggedAdminId(admin.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/x-scope-admin', admin.id);
                          }}
                          onDragOver={(e) => {
                            if (!draggedAdminId && !draggedProjectId) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverAdminId !== admin.id) {
                              setDragOverAdminId(admin.id);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (
                              draggedAdminId &&
                              draggedAdminId !== admin.id &&
                              onReorderAdmins
                            ) {
                              onReorderAdmins(draggedAdminId, admin.id);
                            } else if (draggedProjectId && onMoveProjectCard) {
                              setSortMode('custom');
                              onMoveProjectCard(draggedProjectId, admin.id);
                            }
                            resetColumnDrag();
                          }}
                          onDragEnd={resetColumnDrag}
                          className={`w-[290px] sm:w-[310px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-200px)] shadow-xs overflow-hidden transition-all ${
                            isDraggingCol
                              ? 'opacity-45 border-orange-400 scale-[0.99]'
                              : colDropSide === 'left'
                              ? 'border-orange-500 border-l-4 border-l-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                              : colDropSide === 'right'
                              ? 'border-orange-500 border-r-4 border-r-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                              : isColTarget
                              ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                              : 'border-zinc-200'
                          }`}
                        >
                          <div
                            className="px-3 py-2.5 border-b border-zinc-200 flex items-center justify-between bg-white cursor-grab active:cursor-grabbing"
                            style={{ borderTop: `3px solid ${admin.color}` }}
                            title="Drag list left or right to reorder"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                              <h4 className="text-xs font-black text-black tracking-wider uppercase truncate">
                                {admin.name}
                              </h4>
                              <span className="px-2 py-0.5 text-[10px] font-bold text-zinc-700 bg-zinc-100 rounded-full shrink-0 tabular-nums">
                                {adminProjects.length}
                              </span>
                            </div>
                          </div>

                          <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
                            {adminProjects.length === 0 ? (
                              <div className="p-4 text-center border border-dashed border-zinc-300 rounded-xl bg-white text-[11px] font-semibold text-zinc-500">
                                {draggedProjectId ? 'Drop card here' : 'No projects in this list'}
                              </div>
                            ) : (
                              adminProjects.map((project) => {
                                const projectScopes = Array.isArray(project.scopes)
                                  ? project.scopes
                                  : [];
                                const isDraggingCard = draggedProjectId === project.id;
                                const isCardTarget =
                                  dragOverProjectId === project.id &&
                                  draggedProjectId !== project.id;

                                return (
                                  <div
                                    key={project.id}
                                    draggable={Boolean(onMoveProjectCard || onReorderProjects)}
                                    onDragStart={(e) => {
                                      e.stopPropagation();
                                      setDraggedProjectId(project.id);
                                      e.dataTransfer.effectAllowed = 'move';
                                      e.dataTransfer.setData('text/plain', project.id);
                                    }}
                                    onDragOver={(e) => {
                                      if (!draggedProjectId) return;
                                      e.preventDefault();
                                      e.stopPropagation();
                                      e.dataTransfer.dropEffect = 'move';
                                      setDragOverProjectId(project.id);
                                      setDragOverAdminId(admin.id);
                                    }}
                                    onDrop={(e) => {
                                      if (!draggedProjectId) return;
                                      e.preventDefault();
                                      e.stopPropagation();
                                      if (draggedProjectId !== project.id) {
                                        setSortMode('custom');
                                        if (onMoveProjectCard) {
                                          onMoveProjectCard(
                                            draggedProjectId,
                                            admin.id,
                                            project.id
                                          );
                                        } else if (onReorderProjects) {
                                          onReorderProjects(draggedProjectId, project.id);
                                        }
                                      }
                                      resetColumnDrag();
                                    }}
                                    onDragEnd={(e) => {
                                      e.stopPropagation();
                                      resetColumnDrag();
                                    }}
                                    className={`bg-white border rounded-xl p-3 shadow-xs transition-all cursor-grab active:cursor-grabbing ${
                                      isDraggingCard
                                        ? 'opacity-45 border-orange-400 scale-[0.98]'
                                        : isCardTarget
                                        ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                                        : 'border-zinc-200 hover:border-orange-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-2.5">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <GripVertical className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                                        <p className="text-xs font-black text-black truncate">
                                          {project.name}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => onEditProject(project)}
                                        title="Edit Project & Scopes"
                                        className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer shrink-0"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <div className={`grid gap-1.5 ${section.scopes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                                      {section.scopes.map((scope) => {
                                        const cellKey = `${project.id}:${scope}`;
                                        const storedRaw = project.scopeDeliverables?.[scope];
                                        const fallbackFromLegacy =
                                          !storedRaw && projectScopes.includes(scope)
                                            ? '1'
                                            : '';
                                        const committedValue = storedRaw || fallbackFromLegacy;
                                        const displayValue =
                                          cellKey in draftCounts
                                            ? draftCounts[cellKey]
                                            : committedValue;
                                        const numericValue = parseInt(
                                          displayValue || '0',
                                          10
                                        );
                                        const hasCount =
                                          !isNaN(numericValue) && numericValue > 0;

                                        const commitCellValue = () => {
                                          if (!(cellKey in draftCounts)) return;
                                          const nextVal = draftCounts[cellKey];
                                          setDraftCounts((prev) => {
                                            const copy = { ...prev };
                                            delete copy[cellKey];
                                            return copy;
                                          });
                                          if (nextVal !== committedValue) {
                                            onUpdateProjectScopeCount(
                                              project.id,
                                              scope,
                                              nextVal
                                            );
                                          }
                                        };

                                        return (
                                          <div key={scope} className="text-center">
                                            <span
                                              className="block text-[9px] font-bold text-zinc-500 truncate mb-0.5"
                                              title={scope}
                                            >
                                              {scope === 'Grid Post'
                                                ? 'Grid'
                                                : scope === 'Collaterals'
                                                ? 'Collat.'
                                                : scope}
                                            </span>
                                            <input
                                              type="number"
                                              min={0}
                                              step={1}
                                              inputMode="numeric"
                                              draggable={false}
                                              onDragStart={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                              }}
                                              readOnly={!isAdminLoggedIn}
                                              value={displayValue}
                                              placeholder="0"
                                              onClick={() => {
                                                if (!isAdminLoggedIn) {
                                                  onRequireAdminAuth(() => {});
                                                }
                                              }}
                                              onChange={(e) => {
                                                if (!isAdminLoggedIn) return;
                                                const digitsOnly =
                                                  e.target.value.replace(/[^0-9]/g, '');
                                                setDraftCounts((prev) => ({
                                                  ...prev,
                                                  [cellKey]: digitsOnly,
                                                }));
                                              }}
                                              onBlur={commitCellValue}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                  (e.currentTarget as HTMLInputElement).blur();
                                                } else if (e.key === 'Escape') {
                                                  setDraftCounts((prev) => {
                                                    const copy = { ...prev };
                                                    delete copy[cellKey];
                                                    return copy;
                                                  });
                                                  (e.currentTarget as HTMLInputElement).blur();
                                                }
                                              }}
                                              className={`w-full px-1 py-1 text-center font-mono font-bold tabular-nums text-[11px] rounded border transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                                                hasCount
                                                  ? 'bg-orange-50/70 text-black border-orange-300'
                                                  : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:border-orange-300'
                                              }`}
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {(() => {
                      if (selectedAdminId !== 'all') return null;
                      const adminIdSet = new Set(admins.map((a) => a.id));
                      const unassignedProjects = section.items.filter(
                        (p) => !p.adminId || !adminIdSet.has(p.adminId)
                      );
                      if (unassignedProjects.length === 0) return null;

                      return (
                        <div
                          key={`${section.id}-unassigned`}
                          onDragOver={(e) => {
                            if (!draggedProjectId) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverAdminId !== '__unassigned__') {
                              setDragOverAdminId('__unassigned__');
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (draggedProjectId && onMoveProjectCard) {
                              setSortMode('custom');
                              onMoveProjectCard(draggedProjectId, '');
                            }
                            resetColumnDrag();
                          }}
                          className={`w-[290px] sm:w-[310px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-200px)] shadow-xs overflow-hidden transition-all ${
                            dragOverAdminId === '__unassigned__' && draggedProjectId
                              ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                              : 'border-zinc-200'
                          }`}
                        >
                          <div className="px-3 py-2.5 border-b border-zinc-200 flex items-center justify-between bg-white border-t-[3px] border-t-zinc-400">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h4 className="text-xs font-black text-zinc-700 tracking-wider uppercase truncate">
                                Unassigned
                              </h4>
                              <span className="px-2 py-0.5 text-[10px] font-bold text-zinc-700 bg-zinc-100 rounded-full shrink-0 tabular-nums">
                                {unassignedProjects.length}
                              </span>
                            </div>
                          </div>

                          <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
                            {unassignedProjects.map((project) => {
                              const projectScopes = Array.isArray(project.scopes)
                                ? project.scopes
                                : [];
                              const isDraggingCard = draggedProjectId === project.id;
                              const isCardTarget =
                                dragOverProjectId === project.id &&
                                draggedProjectId !== project.id;

                              return (
                                <div
                                  key={project.id}
                                  draggable={Boolean(onMoveProjectCard || onReorderProjects)}
                                  onDragStart={(e) => {
                                    e.stopPropagation();
                                    setDraggedProjectId(project.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', project.id);
                                  }}
                                  onDragOver={(e) => {
                                    if (!draggedProjectId) return;
                                    e.preventDefault();
                                    e.stopPropagation();
                                    e.dataTransfer.dropEffect = 'move';
                                    setDragOverProjectId(project.id);
                                    setDragOverAdminId('__unassigned__');
                                  }}
                                  onDrop={(e) => {
                                    if (!draggedProjectId) return;
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (draggedProjectId !== project.id) {
                                      setSortMode('custom');
                                      if (onMoveProjectCard) {
                                        onMoveProjectCard(draggedProjectId, '', project.id);
                                      } else if (onReorderProjects) {
                                        onReorderProjects(draggedProjectId, project.id);
                                      }
                                    }
                                    resetColumnDrag();
                                  }}
                                  onDragEnd={(e) => {
                                    e.stopPropagation();
                                    resetColumnDrag();
                                  }}
                                  className={`bg-white border rounded-xl p-3 shadow-xs transition-all cursor-grab active:cursor-grabbing ${
                                    isDraggingCard
                                      ? 'opacity-45 border-orange-400 scale-[0.98]'
                                      : isCardTarget
                                      ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                                      : 'border-zinc-200 hover:border-orange-300'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-2.5">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <GripVertical className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                                      <p className="text-xs font-black text-black truncate">
                                        {project.name}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onEditProject(project)}
                                      title="Edit Project & Scopes"
                                      className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer shrink-0"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                  </div>

                                  <div className={`grid gap-1.5 ${section.scopes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                                    {section.scopes.map((scope) => {
                                      const cellKey = `${project.id}:${scope}`;
                                      const storedRaw = project.scopeDeliverables?.[scope];
                                      const fallbackFromLegacy =
                                        !storedRaw && projectScopes.includes(scope) ? '1' : '';
                                      const committedValue = storedRaw || fallbackFromLegacy;
                                      const displayValue =
                                        cellKey in draftCounts
                                          ? draftCounts[cellKey]
                                          : committedValue;
                                      const numericValue = parseInt(displayValue || '0', 10);
                                      const hasCount = !isNaN(numericValue) && numericValue > 0;

                                      const commitCellValue = () => {
                                        if (!(cellKey in draftCounts)) return;
                                        const nextVal = draftCounts[cellKey];
                                        setDraftCounts((prev) => {
                                          const copy = { ...prev };
                                          delete copy[cellKey];
                                          return copy;
                                        });
                                        if (nextVal !== committedValue) {
                                          onUpdateProjectScopeCount(project.id, scope, nextVal);
                                        }
                                      };

                                      return (
                                        <div key={scope} className="text-center">
                                          <span
                                            className="block text-[9px] font-bold text-zinc-500 truncate mb-0.5"
                                            title={scope}
                                          >
                                            {scope === 'Grid Post'
                                              ? 'Grid'
                                              : scope === 'Collaterals'
                                              ? 'Collat.'
                                              : scope}
                                          </span>
                                          <input
                                            type="number"
                                            min={0}
                                            step={1}
                                            inputMode="numeric"
                                            draggable={false}
                                            onDragStart={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                            }}
                                            readOnly={!isAdminLoggedIn}
                                            value={displayValue}
                                            placeholder="0"
                                            onClick={() => {
                                              if (!isAdminLoggedIn) {
                                                onRequireAdminAuth(() => {});
                                              }
                                            }}
                                            onChange={(e) => {
                                              if (!isAdminLoggedIn) return;
                                              const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                                              setDraftCounts((prev) => ({
                                                ...prev,
                                                [cellKey]: digitsOnly,
                                              }));
                                            }}
                                            onBlur={commitCellValue}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                (e.currentTarget as HTMLInputElement).blur();
                                              } else if (e.key === 'Escape') {
                                                setDraftCounts((prev) => {
                                                  const copy = { ...prev };
                                                  delete copy[cellKey];
                                                  return copy;
                                                });
                                                (e.currentTarget as HTMLInputElement).blur();
                                              }
                                            }}
                                            className={`w-full px-1 py-1 text-center font-mono font-bold tabular-nums text-[11px] rounded border transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                                              hasCount
                                                ? 'bg-orange-50/70 text-black border-orange-300'
                                                : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:border-orange-300'
                                            }`}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                <StickyScopeTable stickyTop={navbarHeight} scopes={section.scopes}>
                        {section.items.map((project) => {
                          const admin = admins.find((a) => a.id === project.adminId);
                          const projectScopes = Array.isArray(project.scopes) ? project.scopes : [];
                          const isDragging = draggedProjectId === project.id;
                          const isDragTarget =
                            dragOverProjectId === project.id && draggedProjectId !== project.id;

                          return (
                            <tr
                              key={project.id}
                              id={`scope-row-${project.id}`}
                              draggable={Boolean(onReorderProjects)}
                              onDragStart={(e) => handleRowDragStart(e, project.id)}
                              onDragOver={(e) => handleRowDragOver(e, project.id)}
                              onDragLeave={() => {
                                if (dragOverProjectId === project.id) setDragOverProjectId(null);
                              }}
                              onDrop={(e) => handleRowDrop(e, project.id)}
                              onDragEnd={handleRowDragEnd}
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
                              {/* Project Name Only (Subtext Hidden) */}
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2 min-w-0">
                                  {onReorderProjects && (
                                    <GripVertical className="w-3.5 h-3.5 text-zinc-300 hover:text-orange-400 shrink-0" />
                                  )}
                                  <p className="font-bold text-black text-sm truncate">
                                    {project.name}
                                  </p>
                                </div>
                              </td>

                              {/* Assigned Admin */}
                              <td className="py-3 px-4 whitespace-nowrap">
                                {admin ? (
                                  <div className="flex items-center gap-2">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: admin.color }}
                                    />
                                    <span className="font-semibold text-black">{admin.name}</span>
                                  </div>
                                ) : (
                                  <span className="text-zinc-400 italic">Unassigned</span>
                                )}
                              </td>

                              {/* Scope Numeric Count Columns */}
                              {section.scopes.map((scope) => {
                                const cellKey = `${project.id}:${scope}`;
                                const storedRaw = project.scopeDeliverables?.[scope];
                                const fallbackFromLegacy =
                                  !storedRaw && projectScopes.includes(scope) ? '1' : '';
                                const committedValue = storedRaw || fallbackFromLegacy;
                                const displayValue =
                                  cellKey in draftCounts ? draftCounts[cellKey] : committedValue;
                                const numericValue = parseInt(displayValue || '0', 10);
                                const hasCount = !isNaN(numericValue) && numericValue > 0;

                                const commitCellValue = () => {
                                  if (!(cellKey in draftCounts)) return;
                                  const nextVal = draftCounts[cellKey];
                                  setDraftCounts((prev) => {
                                    const copy = { ...prev };
                                    delete copy[cellKey];
                                    return copy;
                                  });
                                  if (nextVal !== committedValue) {
                                    onUpdateProjectScopeCount(project.id, scope, nextVal);
                                  }
                                };

                                return (
                                  <td key={scope} className="py-2.5 px-2 text-center whitespace-nowrap">
                                    <input
                                      id={`scope-cell-${project.id}-${scope.toLowerCase().replace(/\s+/g, '-')}`}
                                      type="number"
                                      min={0}
                                      step={1}
                                      inputMode="numeric"
                                      draggable={false}
                                      onDragStart={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                      }}
                                      readOnly={!isAdminLoggedIn}
                                      value={displayValue}
                                      placeholder="0"
                                      onClick={() => {
                                        if (!isAdminLoggedIn) {
                                          onRequireAdminAuth(() => {});
                                        }
                                      }}
                                      onChange={(e) => {
                                        if (!isAdminLoggedIn) return;
                                        const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                                        setDraftCounts((prev) => ({
                                          ...prev,
                                          [cellKey]: digitsOnly,
                                        }));
                                      }}
                                      onBlur={commitCellValue}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          (e.currentTarget as HTMLInputElement).blur();
                                        } else if (e.key === 'Escape') {
                                          setDraftCounts((prev) => {
                                            const copy = { ...prev };
                                            delete copy[cellKey];
                                            return copy;
                                          });
                                          (e.currentTarget as HTMLInputElement).blur();
                                        }
                                      }}
                                      title={
                                        isAdminLoggedIn
                                          ? `Enter ${scope} count for ${project.name}`
                                          : `Admin login required to edit ${scope} count`
                                      }
                                      className={`w-16 mx-auto px-2 py-1 text-center font-mono font-bold tabular-nums text-xs rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                                        hasCount
                                          ? 'bg-orange-50/70 text-black border-orange-300'
                                          : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:border-orange-300'
                                      } ${!isAdminLoggedIn ? 'cursor-pointer' : ''}`}
                                    />
                                  </td>
                                );
                              })}

                              {/* Edit Action */}
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <button
                                  id={`scope-edit-project-${project.id}`}
                                  type="button"
                                  onClick={() => onEditProject(project)}
                                  title="Edit Project & Scopes"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:text-orange-600 bg-zinc-50 hover:bg-orange-50 border border-zinc-200 hover:border-orange-200 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                </StickyScopeTable>
                )}
              </section>
            ))}
        </div>
      )}
    </div>
  );
};
