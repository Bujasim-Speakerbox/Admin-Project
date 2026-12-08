import React, { useState } from 'react';
import { AdminKanbanColumn, KanbanDragItem } from './AdminKanbanColumn';
import { Admin, Project, ProjectStatus, ProjectType } from '../types';
import { UserPlus } from 'lucide-react';

interface AdminKanbanBoardProps {
  admins: Admin[];
  projects: Project[];
  projectType?: ProjectType;
  onEditAdmin: (admin: Admin) => void;
  onDeleteAdmin: (adminId: string) => void;
  onAddProjectForAdmin: (adminId: string, projectType?: ProjectType) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => void;
  onOpenAddAdmin: () => void;
  onReorderAdmins?: (sourceAdminId: string, targetAdminId: string) => void;
  onMoveProjectCard?: (
    sourceProjectId: string,
    targetAdminId: string,
    targetProjectId?: string
  ) => void;
}

export const AdminKanbanBoard: React.FC<AdminKanbanBoardProps> = ({
  admins,
  projects,
  projectType = 'social_media',
  onEditAdmin,
  onDeleteAdmin,
  onAddProjectForAdmin,
  onEditProject,
  onDeleteProject,
  onQuickStatusChange,
  onOpenAddAdmin,
  onReorderAdmins,
  onMoveProjectCard,
}) => {
  const [draggedItem, setDraggedItem] = useState<KanbanDragItem>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const [dragOverProjectId, setDragOverProjectId] = useState<string | null>(null);

  const resetDrag = () => {
    setDraggedItem(null);
    setDragOverColumnId(null);
    setDragOverProjectId(null);
  };

  const handleDropOnColumn = (targetAdminId: string) => {
    if (!draggedItem) {
      resetDrag();
      return;
    }
    if (draggedItem.kind === 'column') {
      if (draggedItem.adminId !== targetAdminId && onReorderAdmins) {
        onReorderAdmins(draggedItem.adminId, targetAdminId);
      }
    } else if (draggedItem.kind === 'project') {
      if (onMoveProjectCard) {
        onMoveProjectCard(draggedItem.projectId, targetAdminId);
      }
    }
    resetDrag();
  };

  const handleDropOnProject = (targetAdminId: string, targetProjectId: string) => {
    if (draggedItem?.kind === 'project' && onMoveProjectCard) {
      onMoveProjectCard(draggedItem.projectId, targetAdminId, targetProjectId);
    }
    resetDrag();
  };

  return (
    <div className="w-full">
      {/* Kanban Board Horizontal Scrolling Column Layout */}
      <div 
        id={`admin-kanban-board-container-${projectType}`}
        className="flex items-start gap-4 overflow-x-auto pb-6 min-h-[380px] scrollbar-thin"
      >
        {admins.map((admin, idx) => {
          const adminProjects = projects.filter((p) => p.adminId === admin.id);
          const draggedColIdx =
            draggedItem?.kind === 'column'
              ? admins.findIndex((a) => a.id === draggedItem.adminId)
              : -1;
          const columnDropSide =
            draggedItem?.kind === 'column' &&
            dragOverColumnId === admin.id &&
            draggedItem.adminId !== admin.id &&
            draggedColIdx !== -1
              ? idx < draggedColIdx
                ? 'left'
                : 'right'
              : null;

          return (
            <AdminKanbanColumn
              key={`${admin.id}-${projectType}`}
              admin={admin}
              projects={adminProjects}
              columnDropSide={columnDropSide}
              onEditAdmin={onEditAdmin}
              onDeleteAdmin={onDeleteAdmin}
              onAddProjectForAdmin={(adminId) => onAddProjectForAdmin(adminId, projectType)}
              onEditProject={onEditProject}
              onDeleteProject={onDeleteProject}
              onQuickStatusChange={onQuickStatusChange}
              draggedItem={draggedItem}
              dragOverColumnId={dragOverColumnId}
              dragOverProjectId={dragOverProjectId}
              onDragStartColumn={(adminId) =>
                setDraggedItem({ kind: 'column', adminId })
              }
              onDragStartProject={(projectId, fromAdminId) =>
                setDraggedItem({ kind: 'project', projectId, fromAdminId })
              }
              onDragOverColumn={(adminId) => {
                setDragOverColumnId(adminId);
                setDragOverProjectId(null);
              }}
              onDragOverProject={(projectId, adminId) => {
                setDragOverProjectId(projectId);
                setDragOverColumnId(adminId);
              }}
              onDropOnColumn={handleDropOnColumn}
              onDropOnProject={handleDropOnProject}
              onDragEnd={resetDrag}
            />
          );
        })}

        {/* Add New Admin Column Card */}
        <div className="w-[260px] sm:w-[275px] shrink-0">
          <button
            id={`add-admin-column-btn-${projectType}`}
            onClick={onOpenAddAdmin}
            className="w-full bg-zinc-50 hover:bg-orange-50/70 border border-dashed border-zinc-300 hover:border-orange-400 rounded-2xl p-3 text-zinc-600 hover:text-orange-600 flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer h-12 shadow-2xs group"
          >
            <UserPlus className="w-4 h-4 text-zinc-400 group-hover:text-orange-500" />
            <span>+ Add Admin Column</span>
          </button>
        </div>
      </div>
    </div>
  );
};
