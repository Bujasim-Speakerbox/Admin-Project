import React, { useState } from 'react';
import { 
  MoreHorizontal, 
  Plus, 
  Clock, 
  Edit2, 
  Trash2, 
  ArrowRightLeft,
  ChevronRight,
  GripVertical
} from 'lucide-react';
import { Admin, Project, ProjectStatus } from '../types';

export type KanbanDragItem =
  | { kind: 'column'; adminId: string }
  | { kind: 'project'; projectId: string; fromAdminId: string }
  | null;

interface AdminKanbanColumnProps {
  admin: Admin;
  projects: Project[];
  onEditAdmin: (admin: Admin) => void;
  onDeleteAdmin: (adminId: string) => void;
  onAddProjectForAdmin: (adminId: string) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => void;
  draggedItem: KanbanDragItem;
  dragOverColumnId: string | null;
  dragOverProjectId: string | null;
  columnDropSide?: 'left' | 'right' | null;
  onDragStartColumn: (adminId: string) => void;
  onDragStartProject: (projectId: string, fromAdminId: string) => void;
  onDragOverColumn: (adminId: string) => void;
  onDragOverProject: (projectId: string, adminId: string) => void;
  onDropOnColumn: (targetAdminId: string) => void;
  onDropOnProject: (targetAdminId: string, targetProjectId: string) => void;
  onDragEnd: () => void;
}

export const AdminKanbanColumn: React.FC<AdminKanbanColumnProps> = ({
  admin,
  projects,
  onEditAdmin,
  onDeleteAdmin,
  onAddProjectForAdmin,
  onEditProject,
  onDeleteProject,
  draggedItem,
  dragOverColumnId,
  dragOverProjectId,
  columnDropSide = null,
  onDragStartColumn,
  onDragStartProject,
  onDragOverColumn,
  onDragOverProject,
  onDropOnColumn,
  onDropOnProject,
  onDragEnd,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);

  // Format date helper (e.g., Jul 30)
  const formatDateBadge = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const formatProjectDates = (project: Project) => {
    if (project.billingCycle) {
      return project.billingCycle;
    }
    const start = formatDateBadge(project.startDate || project.createdAt);
    const end = formatDateBadge(project.endDate || project.dueDate);

    if (start && end) {
      return `${start} - ${end}`;
    }
    return start || end || '1 to 30 or 31';
  };

  // Status color helper
  const getDateBadgeClass = (status: ProjectStatus) => {
    switch (status) {
      case 'Active':
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'In Progress':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'On Hold':
        return 'bg-pink-50 text-pink-700 border-pink-200';
      default:
        return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    }
  };

  const isDraggingThisColumn =
    draggedItem?.kind === 'column' && draggedItem.adminId === admin.id;
  const isColumnDropTarget =
    dragOverColumnId === admin.id &&
    ((draggedItem?.kind === 'column' && draggedItem.adminId !== admin.id) ||
      draggedItem?.kind === 'project');

  return (
    <div 
      id={`kanban-column-${admin.id}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/x-kanban-column', admin.id);
        onDragStartColumn(admin.id);
      }}
      onDragOver={(e) => {
        if (!draggedItem) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOverColumn(admin.id);
      }}
      onDrop={(e) => {
        if (!draggedItem) return;
        e.preventDefault();
        onDropOnColumn(admin.id);
      }}
      onDragEnd={onDragEnd}
      className={`w-[260px] sm:w-[275px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-170px)] shadow-xs overflow-hidden group/col transition-all ${
        isDraggingThisColumn
          ? 'opacity-50 border-orange-400 scale-[0.99]'
          : columnDropSide === 'left'
          ? 'border-orange-500 border-l-4 border-l-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
          : columnDropSide === 'right'
          ? 'border-orange-500 border-r-4 border-r-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
          : isColumnDropTarget
          ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
          : 'border-zinc-200'
      }`}
    >
      {/* Column Header */}
      <div 
        className="px-3 py-2.5 border-b border-zinc-200 flex items-center justify-between bg-white cursor-grab active:cursor-grabbing"
        style={{ borderTop: `3px solid ${admin.color}` }}
        title="Drag column left or right to reorder"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <h3 className="text-xs font-black text-black tracking-wider uppercase truncate">
            {admin.name}
          </h3>
          <span className="px-2 py-0.5 text-[10px] font-bold text-zinc-700 bg-zinc-100 rounded-full shrink-0 tabular-nums">
            {projects.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button 
            type="button"
            className="p-1 text-zinc-400 hover:text-orange-600 rounded hover:bg-orange-50 transition-colors"
            title="Drag column left/right or cards across columns"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              id={`column-menu-btn-${admin.id}`}
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 text-zinc-400 hover:text-black rounded hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {showMenu && (
              <div className="absolute right-0 mt-1 w-40 bg-white rounded-xl shadow-xl border border-zinc-200 py-1 z-30 animate-fadeIn">
                <button
                  id={`edit-admin-col-${admin.id}`}
                  onClick={() => {
                    setShowMenu(false);
                    onEditAdmin(admin);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs font-semibold text-zinc-700 hover:bg-orange-50 hover:text-black flex items-center gap-2 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3 text-orange-600" />
                  <span>Edit Admin</span>
                </button>
                <button
                  id={`delete-admin-col-${admin.id}`}
                  onClick={() => {
                    setShowMenu(false);
                    onDeleteAdmin(admin.id);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs font-semibold text-pink-600 hover:bg-pink-50 flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete Admin</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cards Scrollable Body */}
      <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
        {projects.length === 0 ? (
          <div className={`p-4 text-center border border-dashed rounded-xl bg-white shadow-2xs transition-colors ${
            isColumnDropTarget && draggedItem?.kind === 'project'
              ? 'border-orange-500 bg-orange-50/70'
              : 'border-zinc-300'
          }`}>
            <p className="text-[11px] font-semibold text-zinc-500 mb-2">
              {isColumnDropTarget && draggedItem?.kind === 'project'
                ? 'Drop card here'
                : 'No cards assigned'}
            </p>
            <button
              onClick={() => onAddProjectForAdmin(admin.id)}
              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add Card</span>
            </button>
          </div>
        ) : (
          projects.map((project) => {
            const isHovered = hoveredCardId === project.id;
            const isDraggingThisCard =
              draggedItem?.kind === 'project' && draggedItem.projectId === project.id;
            const isCardDropTarget =
              draggedItem?.kind === 'project' &&
              dragOverProjectId === project.id &&
              draggedItem.projectId !== project.id;

            return (
              <div
                key={project.id}
                id={`kanban-card-${project.id}`}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/x-kanban-project', project.id);
                  onDragStartProject(project.id, admin.id);
                }}
                onDragOver={(e) => {
                  if (draggedItem?.kind !== 'project') return;
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  onDragOverProject(project.id, admin.id);
                }}
                onDrop={(e) => {
                  if (draggedItem?.kind !== 'project') return;
                  e.preventDefault();
                  e.stopPropagation();
                  onDropOnProject(admin.id, project.id);
                }}
                onDragEnd={(e) => {
                  e.stopPropagation();
                  onDragEnd();
                }}
                onMouseEnter={() => setHoveredCardId(project.id)}
                onMouseLeave={() => setHoveredCardId(null)}
                className={`bg-white hover:bg-zinc-50/70 border rounded-xl p-3 shadow-xs transition-all group relative cursor-grab active:cursor-grabbing ${
                  isDraggingThisCard
                    ? 'opacity-45 border-orange-400 scale-[0.98]'
                    : isCardDropTarget
                    ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/50'
                    : 'border-zinc-200 hover:border-orange-300'
                }`}
              >
                {/* Category Banner / Header Tag with Date on Right */}
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[9px] font-bold uppercase tracking-wider text-zinc-700 min-w-0 max-w-[calc(100%-80px)] truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                    <span className="truncate">{project.category || 'General'}</span>
                  </div>

                  <span 
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${getDateBadgeClass(
                      project.status
                    )}`}
                    title={project.startDate && project.endDate ? `Start: ${project.startDate} | End: ${project.endDate}` : undefined}
                  >
                    <Clock className="w-2.5 h-2.5" />
                    <span>{formatProjectDates(project)}</span>
                  </span>
                </div>

                {/* Main Card Title */}
                <div className="flex items-start justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <GripVertical className="w-3 h-3 text-zinc-300 group-hover:text-orange-400 shrink-0 transition-colors" />
                    <h4 className="text-xs font-black text-black uppercase tracking-tight leading-snug group-hover:text-orange-600 transition-colors truncate">
                      {project.name}
                    </h4>
                  </div>

                  {/* Card Quick Actions */}
                  {isHovered && (
                    <div className="flex items-center gap-0.5 bg-white rounded p-0.5 border border-zinc-200 shadow-md absolute top-1.5 right-1.5 z-10">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditProject(project);
                        }}
                        className="p-1 text-zinc-500 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer"
                        title="Edit Project"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(project.id);
                        }}
                        className="p-1 text-zinc-500 hover:text-pink-600 hover:bg-pink-50 rounded transition-colors cursor-pointer"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Column Footer: + Add a card */}
      <div className="p-2 border-t border-zinc-200 bg-white">
        <button
          id={`add-card-footer-${admin.id}`}
          onClick={() => onAddProjectForAdmin(admin.id)}
          className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-zinc-600 hover:text-orange-600 hover:bg-orange-50 rounded-xl transition-all group/btn cursor-pointer"
        >
          <div className="flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 transition-colors" />
            <span>Add a card</span>
          </div>
          <ChevronRight className="w-3 h-3 opacity-0 group-hover/btn:opacity-100 text-orange-600 transition-all" />
        </button>
      </div>
    </div>
  );
};
