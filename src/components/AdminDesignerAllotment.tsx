import React, { useState } from 'react';
import {
  UserCheck,
  Plus,
  Pencil,
  Trash2,
  Briefcase,
  Users,
  GripVertical,
  Columns,
  LayoutGrid,
} from 'lucide-react';
import { Admin, Designer } from '../types';

type DesignerDragState =
  | { kind: 'admin'; adminId: string }
  | { kind: 'designer'; designerId: string; fromAdminId: string | null }
  | null;

interface AdminDesignerAllotmentProps {
  admins: Admin[];
  designers: Designer[];
  onAddDesignerForAdmin: (adminId?: string) => void;
  onEditDesigner: (designer: Designer) => void;
  onDeleteDesigner: (designerId: string) => void;
  onReorderAdmins?: (sourceAdminId: string, targetAdminId: string) => void;
  onMoveDesignerCard?: (
    sourceDesignerId: string,
    sourceAdminId: string | null,
    targetAdminId: string | null,
    targetDesignerId?: string
  ) => void;
}

export function AdminDesignerAllotment({
  admins,
  designers,
  onAddDesignerForAdmin,
  onEditDesigner,
  onDeleteDesigner,
  onReorderAdmins,
  onMoveDesignerCard,
}: AdminDesignerAllotmentProps) {
  const [layoutMode, setLayoutMode] = useState<'lists' | 'grid'>('lists');
  const [dragState, setDragState] = useState<DesignerDragState>(null);
  const [overAdminId, setOverAdminId] = useState<string | 'unassigned' | null>(null);
  const [overDesignerKey, setOverDesignerKey] = useState<string | null>(null);

  const resetDrag = () => {
    setDragState(null);
    setOverAdminId(null);
    setOverDesignerKey(null);
  };

  return (
    <div id="admin-designer-allotment-section" className="mt-10 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 shadow-sm">
      {/* Section Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6 pb-4 border-b border-zinc-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-pink-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-black">Allotted Designers per Admin</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 text-[10px] font-bold">
                {designers.length} Designers
              </span>
            </div>
            <p className="text-xs font-medium text-zinc-500 mt-0.5">
              Drag admin lists left or right to reorder, and drag designer cards across lists.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1 shadow-2xs">
            <button
              id="designer-view-lists-btn"
              type="button"
              onClick={() => setLayoutMode('lists')}
              title="Horizontal Lists View (Drag Lists Left & Right)"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                layoutMode === 'lists'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Lists</span>
            </button>
            <button
              id="designer-view-grid-btn"
              type="button"
              onClick={() => setLayoutMode('grid')}
              title="Grid View"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                layoutMode === 'grid'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <button
            id="add-designer-main-btn"
            onClick={() => onAddDesignerForAdmin()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Designer</span>
          </button>
        </div>
      </div>

      {/* Admin Designer Cards Grid */}
      {admins.length === 0 && designers.length === 0 ? (
        <div className="bg-zinc-50 border border-dashed border-zinc-300 rounded-2xl p-8 text-center">
          <Users className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-black mb-1">No Designers Added Yet</h4>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mb-4">
            Add designers here and allot them to admins once you create admin columns.
          </p>
          <button
            onClick={() => onAddDesignerForAdmin()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Designer</span>
          </button>
        </div>
      ) : (
        <div
          className={
            layoutMode === 'lists'
              ? 'flex items-start gap-4 overflow-x-auto pb-4 scrollbar-thin'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
          }
        >
          {admins.map((admin, idx) => {
            const adminDesigners = designers.filter((d) =>
              d.allocatedAdminIds.includes(admin.id)
            );
            const isDraggingAdmin =
              dragState?.kind === 'admin' && dragState.adminId === admin.id;
            const isAdminDropTarget = overAdminId === admin.id && !isDraggingAdmin;
            const draggedAdminIdx =
              dragState?.kind === 'admin'
                ? admins.findIndex((a) => a.id === dragState.adminId)
                : -1;
            const adminDropSide =
              dragState?.kind === 'admin' &&
              isAdminDropTarget &&
              draggedAdminIdx !== -1
                ? idx < draggedAdminIdx
                  ? 'left'
                  : 'right'
                : null;

            return (
              <div
                key={admin.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/x-designer-admin', admin.id);
                  setDragState({ kind: 'admin', adminId: admin.id });
                }}
                onDragOver={(e) => {
                  if (!dragState) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setOverAdminId(admin.id);
                }}
                onDrop={(e) => {
                  if (!dragState) return;
                  e.preventDefault();
                  if (dragState.kind === 'admin' && dragState.adminId !== admin.id && onReorderAdmins) {
                    onReorderAdmins(dragState.adminId, admin.id);
                  } else if (dragState.kind === 'designer' && onMoveDesignerCard) {
                    onMoveDesignerCard(
                      dragState.designerId,
                      dragState.fromAdminId,
                      admin.id
                    );
                  }
                  resetDrag();
                }}
                onDragEnd={resetDrag}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col transition-all shadow-xs group ${
                  layoutMode === 'lists' ? 'w-[280px] sm:w-[300px] shrink-0' : ''
                } ${
                  isDraggingAdmin
                    ? 'opacity-45 border-orange-400 scale-[0.98]'
                    : adminDropSide === 'left'
                    ? 'border-orange-500 border-l-4 border-l-orange-500 ring-2 ring-orange-200'
                    : adminDropSide === 'right'
                    ? 'border-orange-500 border-r-4 border-r-orange-500 ring-2 ring-orange-200'
                    : isAdminDropTarget
                    ? 'border-orange-500 ring-2 ring-orange-200'
                    : 'border-zinc-200 hover:border-orange-300'
                }`}
              >
                {/* Admin Header Banner */}
                <div
                  className="p-3.5 border-b border-zinc-200 flex items-center justify-between gap-2 bg-zinc-50 cursor-grab active:cursor-grabbing"
                  style={{
                    borderLeft: `4px solid ${admin.color}`,
                  }}
                  title="Drag card up, down, left, or right to reorder"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <div
                      className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white"
                      style={{ backgroundColor: admin.color }}
                    />
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-black truncate">
                        {admin.name}
                      </h4>
                      <p className="text-[11px] font-semibold text-zinc-500 truncate">
                        {admin.department}
                      </p>
                    </div>
                  </div>

                  <button
                    id={`add-designer-to-${admin.id}-btn`}
                    onClick={() => onAddDesignerForAdmin(admin.id)}
                    title={`Add designer to ${admin.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>

                {/* Designers List for this Admin */}
                <div className="p-3.5 flex-1 flex flex-col gap-3 bg-white">
                  {adminDesigners.length === 0 ? (
                    <div className={`py-6 px-3 border border-dashed rounded-xl text-center my-auto shadow-2xs transition-colors ${
                      isAdminDropTarget && dragState?.kind === 'designer'
                        ? 'border-orange-500 bg-orange-50/70'
                        : 'border-zinc-300 bg-zinc-50/60'
                    }`}>
                      <Users className="w-6 h-6 text-zinc-400 mx-auto mb-1.5" />
                      <p className="text-xs font-bold text-black">
                        {isAdminDropTarget && dragState?.kind === 'designer'
                          ? 'Drop Designer Here'
                          : 'No Designer Allotted'}
                      </p>
                      <p className="text-[11px] font-medium text-zinc-500 mb-2">Assign a designer to handle {admin.name}&apos;s projects</p>
                      <button
                        onClick={() => onAddDesignerForAdmin(admin.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Designer</span>
                      </button>
                    </div>
                  ) : (
                    adminDesigners.map((designer) => {
                      const dKey = `${admin.id}:${designer.id}`;
                      const isDraggingDesigner =
                        dragState?.kind === 'designer' &&
                        dragState.designerId === designer.id &&
                        dragState.fromAdminId === admin.id;
                      const isDesignerTarget =
                        dragState?.kind === 'designer' &&
                        overDesignerKey === dKey &&
                        dragState.designerId !== designer.id;

                      return (
                        <div
                          key={designer.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/x-designer-card', designer.id);
                            setDragState({
                              kind: 'designer',
                              designerId: designer.id,
                              fromAdminId: admin.id,
                            });
                          }}
                          onDragOver={(e) => {
                            if (dragState?.kind !== 'designer') return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            setOverDesignerKey(dKey);
                            setOverAdminId(admin.id);
                          }}
                          onDrop={(e) => {
                            if (dragState?.kind !== 'designer') return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (onMoveDesignerCard) {
                              onMoveDesignerCard(
                                dragState.designerId,
                                dragState.fromAdminId,
                                admin.id,
                                designer.id
                              );
                            }
                            resetDrag();
                          }}
                          onDragEnd={(e) => {
                            e.stopPropagation();
                            resetDrag();
                          }}
                          className={`bg-zinc-50 border hover:bg-orange-50/40 rounded-xl p-3 transition-all flex flex-col gap-2 relative group/item cursor-grab active:cursor-grabbing ${
                            isDraggingDesigner
                              ? 'opacity-45 border-orange-400 scale-[0.98]'
                              : isDesignerTarget
                              ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/50'
                              : 'border-zinc-200 hover:border-orange-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover/item:text-orange-400 shrink-0" />
                              <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center font-black text-xs shrink-0">
                                {designer.name.split(' ').map((n) => n[0]).join('').substring(0, 2)}
                              </div>
                              <div className="min-w-0">
                                <h5 className="text-xs font-black text-black truncate">
                                  {designer.name}
                                </h5>
                                <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500">
                                  <Briefcase className="w-3 h-3 text-orange-500 shrink-0" />
                                  <span className="truncate">{designer.role}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                id={`edit-designer-${designer.id}-btn`}
                                onClick={() => onEditDesigner(designer)}
                                title="Edit Designer"
                                className="p-1.5 text-zinc-500 hover:text-orange-600 hover:bg-white rounded-md transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                id={`delete-designer-${designer.id}-btn`}
                                onClick={() => onDeleteDesigner(designer.id)}
                                title="Delete / Unallot Designer"
                                className="p-1.5 text-zinc-500 hover:text-pink-600 hover:bg-pink-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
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
            const adminIds = new Set(admins.map((a) => a.id));
            const unassignedDesigners = designers.filter(
              (d) =>
                !d.allocatedAdminIds ||
                d.allocatedAdminIds.length === 0 ||
                !d.allocatedAdminIds.some((id) => adminIds.has(id))
            );
            if (unassignedDesigners.length === 0) return null;

            return (
              <div
                onDragOver={(e) => {
                  if (dragState?.kind === 'designer') {
                    e.preventDefault();
                    setOverAdminId('unassigned');
                  }
                }}
                onDrop={(e) => {
                  if (dragState?.kind === 'designer' && onMoveDesignerCard) {
                    e.preventDefault();
                    onMoveDesignerCard(dragState.designerId, dragState.fromAdminId, null);
                  }
                  resetDrag();
                }}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col shadow-xs transition-all ${
                  layoutMode === 'lists' ? 'w-[280px] sm:w-[300px] shrink-0' : ''
                } ${
                  overAdminId === 'unassigned'
                    ? 'border-orange-500 ring-2 ring-orange-200'
                    : 'border-zinc-200'
                }`}
              >
                <div className="p-3.5 border-b border-zinc-200 flex items-center justify-between gap-2 bg-zinc-50 border-l-4 border-l-zinc-400">
                  <div className="min-w-0">
                    <h4 className="text-sm font-black text-black truncate">Unassigned Designers</h4>
                    <p className="text-[11px] font-semibold text-zinc-500 truncate">Drag to allot to an Admin</p>
                  </div>
                </div>
                <div className="p-3.5 flex-1 flex flex-col gap-3 bg-white">
                  {unassignedDesigners.map((designer) => {
                    const dKey = `unassigned:${designer.id}`;
                    return (
                      <div
                        key={designer.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/x-designer-card', designer.id);
                          setDragState({
                            kind: 'designer',
                            designerId: designer.id,
                            fromAdminId: null,
                          });
                        }}
                        onDragOver={(e) => {
                          if (dragState?.kind !== 'designer') return;
                          e.preventDefault();
                          e.stopPropagation();
                          setOverDesignerKey(dKey);
                          setOverAdminId('unassigned');
                        }}
                        onDrop={(e) => {
                          if (dragState?.kind !== 'designer') return;
                          e.preventDefault();
                          e.stopPropagation();
                          if (onMoveDesignerCard) {
                            onMoveDesignerCard(
                              dragState.designerId,
                              dragState.fromAdminId,
                              null,
                              designer.id
                            );
                          }
                          resetDrag();
                        }}
                        onDragEnd={resetDrag}
                        className={`bg-zinc-50 border hover:border-orange-300 hover:bg-orange-50/40 rounded-xl p-3 transition-all flex items-start justify-between gap-2 cursor-grab active:cursor-grabbing ${
                          overDesignerKey === dKey && dragState?.kind === 'designer'
                            ? 'border-orange-500 ring-2 ring-orange-200'
                            : 'border-zinc-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <GripVertical className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                          <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center font-black text-xs shrink-0">
                            {designer.name.split(' ').map((n) => n[0]).join('').substring(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-xs font-black text-black truncate">{designer.name}</h5>
                            <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500">
                              <Briefcase className="w-3 h-3 text-orange-500 shrink-0" />
                              <span className="truncate">{designer.role}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => onEditDesigner(designer)}
                            title="Edit Designer"
                            className="p-1.5 text-zinc-500 hover:text-orange-600 hover:bg-white rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteDesigner(designer.id)}
                            title="Delete Designer"
                            className="p-1.5 text-zinc-500 hover:text-pink-600 hover:bg-pink-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
