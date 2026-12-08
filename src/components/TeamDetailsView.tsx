import React, { useState, useMemo } from 'react';
import {
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  Phone,
  Building2,
  Mail,
  MapPin,
  LayoutGrid,
  Table as TableIcon,
  Copy,
  Check,
  Briefcase,
  Lock,
  GripVertical,
  Columns,
} from 'lucide-react';
import { TeamMember } from '../types';
import { reorderStringList } from '../utils/reorder';

interface TeamDetailsViewProps {
  teamMembers: TeamMember[];
  globalSearchQuery: string;
  onOpenAddMember: () => void;
  onEditMember: (member: TeamMember) => void;
  onDeleteMember: (memberId: string) => void;
  onRequireAdminAuth: (action: () => void) => void;
  onLockSection?: () => void;
  onReorderTeamMembers?: (sourceId: string, targetId: string) => void;
  onMoveMemberToDesignation?: (
    sourceId: string,
    targetDesignation: string,
    targetId?: string
  ) => void;
}

const DESIGNATION_ORDER_STORAGE_KEY = 'admin_portal_team_designation_order_v1';

export const TeamDetailsView: React.FC<TeamDetailsViewProps> = ({
  teamMembers,
  globalSearchQuery,
  onOpenAddMember,
  onEditMember,
  onDeleteMember,
  onRequireAdminAuth,
  onLockSection,
  onReorderTeamMembers,
  onMoveMemberToDesignation,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [selectedDesignation, setSelectedDesignation] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'lists'>('cards');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draggedMemberId, setDraggedMemberId] = useState<string | null>(null);
  const [dragOverMemberId, setDragOverMemberId] = useState<string | null>(null);
  const [customDesignationOrder, setCustomDesignationOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(DESIGNATION_ORDER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [draggedDesignation, setDraggedDesignation] = useState<string | null>(null);
  const [dragOverDesignation, setDragOverDesignation] = useState<string | null>(null);

  const handleMemberDragStart = (e: React.DragEvent, memberId: string) => {
    if (!onReorderTeamMembers && !onMoveMemberToDesignation) return;
    setDraggedMemberId(memberId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', memberId);
  };

  const handleMemberDragOver = (e: React.DragEvent, memberId: string) => {
    if (!draggedMemberId || draggedMemberId === memberId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverMemberId !== memberId) {
      setDragOverMemberId(memberId);
    }
  };

  const handleMemberDrop = (e: React.DragEvent, targetMemberId: string) => {
    e.preventDefault();
    const sourceId = draggedMemberId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetMemberId && onReorderTeamMembers) {
      onReorderTeamMembers(sourceId, targetMemberId);
    }
    setDraggedMemberId(null);
    setDragOverMemberId(null);
  };

  const handleMemberDragEnd = () => {
    setDraggedMemberId(null);
    setDragOverMemberId(null);
    setDraggedDesignation(null);
    setDragOverDesignation(null);
  };

  const handleCopy = (value: string, key: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const uniqueDesignations = useMemo(() => {
    const set = new Set<string>();
    teamMembers.forEach((m) => {
      if (m.designation?.trim()) set.add(m.designation.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [teamMembers]);

  const orderedDesignations = useMemo(() => {
    const keys = [...uniqueDesignations];
    if (teamMembers.some((m) => !m.designation?.trim())) {
      keys.push('Unassigned');
    }
    const orderSet = new Set(customDesignationOrder);
    return [
      ...customDesignationOrder.filter((k) => keys.includes(k)),
      ...keys.filter((k) => !orderSet.has(k)),
    ];
  }, [uniqueDesignations, teamMembers, customDesignationOrder]);

  const handleReorderDesignations = (sourceDes: string, targetDes: string) => {
    const nextOrder = reorderStringList(orderedDesignations, sourceDes, targetDes);
    setCustomDesignationOrder(nextOrder);
    try {
      localStorage.setItem(DESIGNATION_ORDER_STORAGE_KEY, JSON.stringify(nextOrder));
    } catch {
      // Ignore storage error
    }
  };

  const effectiveSearch = (localSearch || globalSearchQuery).trim().toLowerCase();

  const filteredMembers = useMemo(() => {
    return teamMembers.filter((member) => {
      if (
        selectedDesignation !== 'all' &&
        (member.designation?.trim() || '') !== selectedDesignation
      ) {
        return false;
      }

      if (effectiveSearch) {
        const haystack = [
          member.name,
          member.designation,
          member.contactPersonal,
          member.contactOffice,
          member.mailId,
          member.address,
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
  }, [teamMembers, selectedDesignation, effectiveSearch]);

  const stats = useMemo(() => {
    const total = teamMembers.length;
    const designationsCount = uniqueDesignations.length;
    const withOfficeNo = teamMembers.filter((m) => Boolean(m.contactOffice?.trim())).length;
    const withMailId = teamMembers.filter((m) => Boolean(m.mailId?.trim())).length;
    return { total, designationsCount, withOfficeNo, withMailId };
  }, [teamMembers, uniqueDesignations]);

  const getInitials = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'T';
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  return (
    <div id="team-details-page" className="space-y-6">
      {/* Top Banner & Metrics */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-pink-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-black tracking-tight">
                Team Details Directory
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Directory of team members with designation, personal &amp; office contacts, mail ID, and address
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              id="add-team-member-btn"
              type="button"
              onClick={() => onRequireAdminAuth(() => onOpenAddMember())}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Team Member</span>
            </button>

            {onLockSection && (
              <button
                id="lock-team-section-btn"
                type="button"
                onClick={onLockSection}
                title="Lock Team Details Section"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 rounded-xl transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-zinc-100">
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Total Team</span>
              <Users className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-black tabular-nums">{stats.total}</span>
              <span className="text-xs text-zinc-500 font-medium">members</span>
            </div>
          </div>

          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Designations</span>
              <Briefcase className="w-3.5 h-3.5 text-purple-500" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-black tabular-nums">{stats.designationsCount}</span>
              <span className="text-xs text-zinc-500 font-medium">roles</span>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700">Office Numbers</span>
              <Building2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-emerald-700 tabular-nums">{stats.withOfficeNo}</span>
              <span className="text-xs text-emerald-600 font-medium">active lines</span>
            </div>
          </div>

          <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-orange-700">Mail IDs Listed</span>
              <Mail className="w-3.5 h-3.5 text-orange-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-orange-700 tabular-nums">{stats.withMailId}</span>
              <span className="text-xs text-orange-600 font-medium">verified</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and View Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="team-search-input"
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search by Name, Designation, Contact No., Mail ID, Address..."
            className="w-full pl-9 pr-14 py-2 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 text-black placeholder-zinc-400 font-medium shadow-2xs"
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

        {/* Designation Filter + View Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          <select
            id="filter-team-designation"
            value={selectedDesignation}
            onChange={(e) => setSelectedDesignation(e.target.value)}
            className="text-xs bg-white border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 shadow-2xs cursor-pointer"
          >
            <option value="all">All Designations ({teamMembers.length})</option>
            {uniqueDesignations.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1 shadow-2xs">
            <button
              id="team-view-lists-btn"
              type="button"
              onClick={() => setViewMode('lists')}
              title="Designation Lists View (Drag Lists Left & Right)"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'lists'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              id="team-view-cards-btn"
              type="button"
              onClick={() => setViewMode('cards')}
              title="Cards Grid View"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              id="team-view-table-btn"
              type="button"
              onClick={() => setViewMode('table')}
              title="Table View"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <TableIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {filteredMembers.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-black">
            {teamMembers.length === 0 ? 'No Team Details Added Yet' : 'No Matching Team Members'}
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto mt-1">
            {teamMembers.length === 0
              ? 'Add team members with their Designation, Contact No. Personal, Contact No. Office, Mail ID, and Address to keep a synced team directory.'
              : 'No team members match your current search or designation filter.'}
          </p>
          {teamMembers.length === 0 ? (
            <button
              id="add-first-team-member-btn"
              type="button"
              onClick={() => onRequireAdminAuth(() => onOpenAddMember())}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Team Member</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('');
                setSelectedDesignation('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-xl transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : viewMode === 'lists' ? (
        /* DESIGNATION LISTS VIEW (Drag Lists Left & Right + Drag Member Cards Across Designations) */
        <div className="flex items-start gap-4 overflow-x-auto pb-4 scrollbar-thin">
          {(selectedDesignation === 'all'
            ? orderedDesignations
            : orderedDesignations.filter((d) => d === selectedDesignation)
          ).map((designation, idx, visibleDesignations) => {
            const groupMembers = filteredMembers.filter(
              (m) => (m.designation?.trim() || 'Unassigned') === designation
            );
            const isDraggingCol = draggedDesignation === designation;
            const isColTarget =
              dragOverDesignation === designation &&
              ((draggedDesignation && draggedDesignation !== designation) ||
                Boolean(draggedMemberId));
            const draggedColIdx = draggedDesignation
              ? visibleDesignations.indexOf(draggedDesignation)
              : -1;
            const colDropSide =
              draggedDesignation &&
              dragOverDesignation === designation &&
              draggedDesignation !== designation &&
              draggedColIdx !== -1
                ? idx < draggedColIdx
                  ? 'left'
                  : 'right'
                : null;

            return (
              <div
                key={designation}
                id={`team-designation-list-${designation.toLowerCase().replace(/\s+/g, '-')}`}
                draggable
                onDragStart={(e) => {
                  setDraggedDesignation(designation);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/x-team-designation', designation);
                }}
                onDragOver={(e) => {
                  if (!draggedDesignation && !draggedMemberId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverDesignation !== designation) {
                    setDragOverDesignation(designation);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedDesignation && draggedDesignation !== designation) {
                    handleReorderDesignations(draggedDesignation, designation);
                  } else if (draggedMemberId && onMoveMemberToDesignation) {
                    onMoveMemberToDesignation(
                      draggedMemberId,
                      designation === 'Unassigned' ? '' : designation
                    );
                  }
                  handleMemberDragEnd();
                }}
                onDragEnd={handleMemberDragEnd}
                className={`w-[290px] sm:w-[310px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-220px)] shadow-xs overflow-hidden transition-all ${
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
                  className="px-3 py-2.5 border-b border-zinc-200 flex items-center justify-between bg-white border-t-[3px] border-t-orange-500 cursor-grab active:cursor-grabbing"
                  title="Drag list left or right to reorder"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <h4 className="text-xs font-black text-black tracking-wider uppercase truncate">
                      {designation}
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-bold text-zinc-700 bg-zinc-100 rounded-full shrink-0 tabular-nums">
                    {groupMembers.length}
                  </span>
                </div>

                <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
                  {groupMembers.length === 0 ? (
                    <div className="p-4 text-center border border-dashed border-zinc-300 rounded-xl bg-white text-[11px] font-semibold text-zinc-500">
                      {draggedMemberId ? 'Drop card here' : 'No team members'}
                    </div>
                  ) : (
                    groupMembers.map((member) => {
                      const isDragging = draggedMemberId === member.id;
                      const isDragTarget =
                        dragOverMemberId === member.id && draggedMemberId !== member.id;

                      return (
                        <div
                          key={member.id}
                          draggable={Boolean(onMoveMemberToDesignation || onReorderTeamMembers)}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            handleMemberDragStart(e, member.id);
                          }}
                          onDragOver={(e) => {
                            if (!draggedMemberId) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            setDragOverMemberId(member.id);
                            setDragOverDesignation(designation);
                          }}
                          onDrop={(e) => {
                            if (!draggedMemberId) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (draggedMemberId !== member.id) {
                              if (onMoveMemberToDesignation) {
                                onMoveMemberToDesignation(
                                  draggedMemberId,
                                  designation === 'Unassigned' ? '' : designation,
                                  member.id
                                );
                              } else if (onReorderTeamMembers) {
                                onReorderTeamMembers(draggedMemberId, member.id);
                              }
                            }
                            handleMemberDragEnd();
                          }}
                          onDragEnd={(e) => {
                            e.stopPropagation();
                            handleMemberDragEnd();
                          }}
                          className={`group bg-white border rounded-xl p-3 shadow-xs transition-all cursor-grab active:cursor-grabbing ${
                            isDragging
                              ? 'opacity-45 border-orange-400 scale-[0.98]'
                              : isDragTarget
                              ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                              : 'border-zinc-200 hover:border-orange-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                              <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-[10px] font-black shrink-0">
                                {getInitials(member.name)}
                              </div>
                              <div className="min-w-0">
                                <h5 className="text-xs font-black text-black truncate">
                                  {member.name}
                                </h5>
                                <p className="text-[10px] font-semibold text-orange-700 truncate">
                                  {member.designation || 'Unassigned'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onRequireAdminAuth(() => onEditMember(member))}
                                title="Edit Team Member"
                                className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequireAdminAuth(() => onDeleteMember(member.id))}
                                title="Delete Team Member"
                                className="p-1 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-2 pt-2 border-t border-zinc-100 space-y-1 text-[10px] text-zinc-600">
                            {(member.contactOffice || member.contactPersonal) && (
                              <div className="flex items-center gap-1.5 font-mono font-semibold text-black truncate">
                                <Phone className="w-2.5 h-2.5 text-orange-500 shrink-0" />
                                <span className="truncate">
                                  {member.contactOffice || member.contactPersonal}
                                </span>
                              </div>
                            )}
                            {member.mailId && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Mail className="w-2.5 h-2.5 text-pink-500 shrink-0" />
                                <span className="truncate">{member.mailId}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMembers.map((member) => {
            const personalCopyKey = `personal-${member.id}`;
            const officeCopyKey = `office-${member.id}`;
            const mailCopyKey = `mail-${member.id}`;
            const isDragging = draggedMemberId === member.id;
            const isDragTarget = dragOverMemberId === member.id && draggedMemberId !== member.id;

            return (
              <article
                key={member.id}
                id={`team-card-${member.id}`}
                draggable={Boolean(onReorderTeamMembers)}
                onDragStart={(e) => handleMemberDragStart(e, member.id)}
                onDragOver={(e) => handleMemberDragOver(e, member.id)}
                onDragLeave={() => {
                  if (dragOverMemberId === member.id) setDragOverMemberId(null);
                }}
                onDrop={(e) => handleMemberDrop(e, member.id)}
                onDragEnd={handleMemberDragEnd}
                className={`group rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                  onReorderTeamMembers ? 'cursor-grab active:cursor-grabbing' : ''
                } ${
                  isDragging
                    ? 'opacity-45 border-dashed border-orange-400 bg-orange-50/40'
                    : isDragTarget
                    ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/30 shadow-md'
                    : 'bg-white border-zinc-200 hover:border-orange-300 shadow-2xs hover:shadow-md'
                }`}
              >
                <div>
                  {/* Card Top: Drag Handle + Name + Designation + Actions */}
                  <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-zinc-100">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {onReorderTeamMembers && (
                        <GripVertical className="w-4 h-4 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                      )}
                      <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center text-sm font-black shrink-0">
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-black text-black tracking-tight truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs font-semibold text-orange-700 truncate mt-0.5">
                          {member.designation}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        id={`edit-team-${member.id}`}
                        type="button"
                        onClick={() => onRequireAdminAuth(() => onEditMember(member))}
                        title="Edit Team Member"
                        className="p-1.5 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        id={`delete-team-${member.id}`}
                        type="button"
                        onClick={() => onRequireAdminAuth(() => onDeleteMember(member.id))}
                        title="Delete Team Member"
                        className="p-1.5 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Structured Fields List (whitespace + hairline dividers, no nested cards) */}
                  <dl className="divide-y divide-zinc-100 text-xs mt-1">
                    {/* Contact No. Personal */}
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-orange-500 shrink-0" />
                          <span>Contact No. Personal</span>
                        </dt>
                        <dd className="mt-0.5 font-mono font-bold text-black tabular-nums truncate">
                          {member.contactPersonal ? (
                            <a
                              href={`tel:${member.contactPersonal}`}
                              className="hover:text-orange-600 transition-colors"
                            >
                              {member.contactPersonal}
                            </a>
                          ) : (
                            <span className="text-zinc-400 font-sans font-normal">—</span>
                          )}
                        </dd>
                      </div>
                      {member.contactPersonal && (
                        <button
                          type="button"
                          onClick={() => handleCopy(member.contactPersonal, personalCopyKey)}
                          title="Copy Personal Contact No."
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedKey === personalCopyKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Contact No. Office */}
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1.5">
                          <Building2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>Contact No. Office</span>
                        </dt>
                        <dd className="mt-0.5 font-mono font-bold text-black tabular-nums truncate">
                          {member.contactOffice ? (
                            <a
                              href={`tel:${member.contactOffice}`}
                              className="hover:text-emerald-700 transition-colors"
                            >
                              {member.contactOffice}
                            </a>
                          ) : (
                            <span className="text-zinc-400 font-sans font-normal">—</span>
                          )}
                        </dd>
                      </div>
                      {member.contactOffice && (
                        <button
                          type="button"
                          onClick={() => handleCopy(member.contactOffice, officeCopyKey)}
                          title="Copy Office Contact No."
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedKey === officeCopyKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Mail ID */}
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-pink-500 shrink-0" />
                          <span>Mail ID</span>
                        </dt>
                        <dd className="mt-0.5 font-semibold text-black truncate">
                          {member.mailId ? (
                            <a
                              href={`mailto:${member.mailId}`}
                              className="hover:text-orange-600 transition-colors"
                            >
                              {member.mailId}
                            </a>
                          ) : (
                            <span className="text-zinc-400 font-normal">—</span>
                          )}
                        </dd>
                      </div>
                      {member.mailId && (
                        <button
                          type="button"
                          onClick={() => handleCopy(member.mailId, mailCopyKey)}
                          title="Copy Mail ID"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedKey === mailCopyKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Address */}
                    <div className="pt-2.5">
                      <dt className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-purple-500 shrink-0" />
                        <span>Address</span>
                      </dt>
                      <dd className="mt-1 text-xs text-zinc-700 leading-relaxed whitespace-pre-line">
                        {member.address || <span className="text-zinc-400">—</span>}
                      </dd>
                    </div>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-black">
              <thead className="bg-zinc-50 text-xs font-bold text-zinc-700 border-b border-zinc-200">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Name &amp; Designation</th>
                  <th scope="col" className="px-5 py-3.5">Contact No. Personal</th>
                  <th scope="col" className="px-5 py-3.5">Contact No. Office</th>
                  <th scope="col" className="px-5 py-3.5">Mail ID</th>
                  <th scope="col" className="px-5 py-3.5">Address</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filteredMembers.map((member) => {
                  const personalCopyKey = `tbl-personal-${member.id}`;
                  const officeCopyKey = `tbl-office-${member.id}`;
                  const isDragging = draggedMemberId === member.id;
                  const isDragTarget = dragOverMemberId === member.id && draggedMemberId !== member.id;

                  return (
                    <tr
                      key={member.id}
                      draggable={Boolean(onReorderTeamMembers)}
                      onDragStart={(e) => handleMemberDragStart(e, member.id)}
                      onDragOver={(e) => handleMemberDragOver(e, member.id)}
                      onDragLeave={() => {
                        if (dragOverMemberId === member.id) setDragOverMemberId(null);
                      }}
                      onDrop={(e) => handleMemberDrop(e, member.id)}
                      onDragEnd={handleMemberDragEnd}
                      className={`transition-colors align-top ${
                        onReorderTeamMembers ? 'cursor-grab active:cursor-grabbing' : ''
                      } ${
                        isDragging
                          ? 'opacity-45 bg-orange-50/40'
                          : isDragTarget
                          ? 'bg-orange-50/70 outline outline-2 -outline-offset-2 outline-orange-400'
                          : 'hover:bg-orange-50/30'
                      }`}
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {onReorderTeamMembers && (
                            <GripVertical className="w-3.5 h-3.5 text-zinc-300 hover:text-orange-400 shrink-0" />
                          )}
                          <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(member.name)}
                          </div>
                          <div>
                            <p className="font-bold text-black text-xs">{member.name}</p>
                            <p className="text-[11px] font-semibold text-orange-700">
                              {member.designation}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {member.contactPersonal ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-black tabular-nums">
                              {member.contactPersonal}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(member.contactPersonal, personalCopyKey)}
                              title="Copy Personal Contact No."
                              className="p-1 rounded text-zinc-400 hover:text-black cursor-pointer"
                            >
                              {copiedKey === personalCopyKey ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {member.contactOffice ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-black tabular-nums">
                              {member.contactOffice}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(member.contactOffice, officeCopyKey)}
                              title="Copy Office Contact No."
                              className="p-1 rounded text-zinc-400 hover:text-black cursor-pointer"
                            >
                              {copiedKey === officeCopyKey ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {member.mailId ? (
                          <a
                            href={`mailto:${member.mailId}`}
                            className="font-medium text-zinc-800 hover:text-orange-600 transition-colors"
                          >
                            {member.mailId}
                          </a>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 min-w-[220px] max-w-xs text-zinc-700 leading-relaxed whitespace-pre-line">
                        {member.address || <span className="text-zinc-400">—</span>}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onRequireAdminAuth(() => onEditMember(member))}
                            title="Edit"
                            className="p-1.5 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequireAdminAuth(() => onDeleteMember(member.id))}
                            title="Delete"
                            className="p-1.5 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
