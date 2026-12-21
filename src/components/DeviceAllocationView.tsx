import React, { useState, useMemo } from 'react';
import {
  Smartphone,
  Tablet,
  Laptop,
  Wifi,
  Hash,
  User,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  LayoutGrid,
  Table as TableIcon,
  Copy,
  Check,
  Lock,
  GripVertical,
  Columns,
} from 'lucide-react';
import { Admin, DeviceAllocation, DeviceType } from '../types';
import { formatToDMY } from '../utils/dateFormat';

interface DeviceAllocationViewProps {
  devices: DeviceAllocation[];
  admins: Admin[];
  isAdminLoggedIn: boolean;
  onOpenAddDevice: (adminId?: string) => void;
  onEditDevice: (device: DeviceAllocation) => void;
  onDeleteDevice: (deviceId: string) => void;
  onRequireAdminAuth: (action: () => void) => void;
  onLockSection?: () => void;
  onReorderDevices?: (sourceId: string, targetId: string) => void;
  onReorderAdmins?: (sourceAdminId: string, targetAdminId: string) => void;
  onMoveDeviceToAdmin?: (
    sourceId: string,
    targetAdminId: string,
    targetAdminName?: string,
    targetId?: string
  ) => void;
}

export const DeviceAllocationView: React.FC<DeviceAllocationViewProps> = ({
  devices,
  admins,
  onOpenAddDevice,
  onEditDevice,
  onDeleteDevice,
  onRequireAdminAuth,
  onLockSection,
  onReorderDevices,
  onReorderAdmins,
  onMoveDeviceToAdmin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAdminId, setSelectedAdminId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'lists'>('cards');
  const [copiedSimId, setCopiedSimId] = useState<string | null>(null);
  const [draggedDeviceId, setDraggedDeviceId] = useState<string | null>(null);
  const [dragOverDeviceId, setDragOverDeviceId] = useState<string | null>(null);
  const [draggedAdminId, setDraggedAdminId] = useState<string | null>(null);
  const [dragOverAdminId, setDragOverAdminId] = useState<string | null>(null);

  const handleDeviceDragStart = (e: React.DragEvent, deviceId: string) => {
    if (!onReorderDevices && !onMoveDeviceToAdmin) return;
    setDraggedDeviceId(deviceId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', deviceId);
  };

  const handleDeviceDragOver = (e: React.DragEvent, deviceId: string) => {
    if (!draggedDeviceId || draggedDeviceId === deviceId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDeviceId !== deviceId) {
      setDragOverDeviceId(deviceId);
    }
  };

  const handleDeviceDrop = (e: React.DragEvent, targetDeviceId: string) => {
    e.preventDefault();
    const sourceId = draggedDeviceId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetDeviceId && onReorderDevices) {
      onReorderDevices(sourceId, targetDeviceId);
    }
    setDraggedDeviceId(null);
    setDragOverDeviceId(null);
  };

  const handleDeviceDragEnd = () => {
    setDraggedDeviceId(null);
    setDragOverDeviceId(null);
    setDraggedAdminId(null);
    setDragOverAdminId(null);
  };

  // Copy SIM number to clipboard with feedback
  const handleCopySim = (simNumber: string, id: string) => {
    navigator.clipboard.writeText(simNumber);
    setCopiedSimId(id);
    setTimeout(() => {
      setCopiedSimId(null);
    }, 2000);
  };

  // Device icon resolver
  const getDeviceIcon = (type?: DeviceType) => {
    switch (type) {
      case 'tablet':
        return <Tablet className="w-5 h-5 text-orange-600" />;
      case 'laptop':
        return <Laptop className="w-5 h-5 text-orange-600" />;
      case 'hotspot':
        return <Wifi className="w-5 h-5 text-orange-600" />;
      case 'smartphone':
      default:
        return <Smartphone className="w-5 h-5 text-orange-600" />;
    }
  };

  // Filtered devices
  const filteredDevices = useMemo(() => {
    return devices.filter((device) => {
      // Admin filter
      if (selectedAdminId !== 'all' && device.adminId !== selectedAdminId) {
        return false;
      }
      // Type filter
      if (selectedType !== 'all' && device.deviceType !== selectedType) {
        return false;
      }
      // Status filter
      if (selectedStatus !== 'all' && device.status !== selectedStatus) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const admin = admins.find((a) => a.id === device.adminId);
        const matchesAdmin = admin?.name.toLowerCase().includes(query) || device.adminName?.toLowerCase().includes(query);
        const matchesDevice = device.deviceName.toLowerCase().includes(query);
        const matchesSim = device.simNumber.toLowerCase().includes(query);
        const matchesCarrier = device.carrier?.toLowerCase().includes(query);
        const matchesSerial = device.imeiOrSerial?.toLowerCase().includes(query);
        const matchesNotes = device.notes?.toLowerCase().includes(query);

        if (!matchesAdmin && !matchesDevice && !matchesSim && !matchesCarrier && !matchesSerial && !matchesNotes) {
          return false;
        }
      }
      return true;
    });
  }, [devices, selectedAdminId, selectedType, selectedStatus, searchQuery, admins]);

  // Aggregate stats
  const stats = useMemo(() => {
    const total = devices.length;
    const active = devices.filter((d) => d.status === 'Active').length;
    const spare = devices.filter((d) => d.status === 'Spare').length;
    const smartphones = devices.filter((d) => d.deviceType === 'smartphone' || !d.deviceType).length;
    const tabletsOrLaptops = devices.filter((d) => d.deviceType === 'tablet' || d.deviceType === 'laptop').length;

    // Distinct admins with assigned devices
    const assignedAdminIds = new Set(devices.map((d) => d.adminId));

    return {
      total,
      active,
      spare,
      smartphones,
      tabletsOrLaptops,
      assignedAdminsCount: assignedAdminIds.size,
    };
  }, [devices]);

  return (
    <div id="device-allocation-page" className="space-y-6">
      {/* Top Banner & Header */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-pink-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-black tracking-tight">
                Admin Device & SIM Allocation
              </h2>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2.5">
            <button
              id="add-device-btn"
              onClick={() => {
                onRequireAdminAuth(() => onOpenAddDevice());
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Allocate Device</span>
            </button>

            {onLockSection && (
              <button
                id="lock-devices-section-btn"
                type="button"
                onClick={onLockSection}
                title="Lock Device Allocation Section"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 rounded-xl transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-zinc-100">
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Total Devices</span>
              <Smartphone className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-black tabular-nums">{stats.total}</span>
              <span className="text-[11px] text-zinc-500 font-semibold">units allocated</span>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Active SIM Lines</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-emerald-700 tabular-nums">{stats.active}</span>
              <span className="text-[11px] text-emerald-600 font-semibold">in service</span>
            </div>
          </div>

          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Phones / Laptops</span>
              <Laptop className="w-3.5 h-3.5 text-purple-500" />
            </div>
            <p className="text-xl font-black text-black mt-1 tabular-nums">
              {stats.smartphones} <span className="text-sm text-zinc-400 font-normal">/</span> {stats.tabletsOrLaptops}
            </p>
          </div>

          <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-orange-700 uppercase tracking-wider">Admins Equipped</span>
              <User className="w-3.5 h-3.5 text-orange-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-orange-700 tabular-nums">{stats.assignedAdminsCount}</span>
              <span className="text-[11px] text-orange-600 font-semibold">of {admins.length} admins</span>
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
            id="device-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Admin Name, Device Name, or SIM Number..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 text-black placeholder-zinc-400 font-medium shadow-2xs"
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

        {/* Filters */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          {/* Admin Filter */}
          <select
            id="filter-device-admin"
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

          {/* Status Filter */}
          <select
            id="filter-device-status"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs bg-white border border-zinc-300 rounded-xl px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 shadow-2xs cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="Active">Active</option>
            <option value="Spare">Spare</option>
            <option value="In Repair">In Repair</option>
            <option value="Returned">Returned</option>
          </select>

          {/* View Mode Toggle */}
          <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-xl p-1 shadow-2xs">
            <button
              id="view-mode-lists"
              type="button"
              onClick={() => setViewMode('lists')}
              title="Admin Lists View (Drag Lists Left & Right)"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'lists'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              id="view-mode-cards"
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
              id="view-mode-table"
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

      {/* Main Content Display */}
      {filteredDevices.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto mb-3">
            <Smartphone className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-black">No device allocations found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
            {searchQuery
              ? `No devices match "${searchQuery}". Try clearing the search query.`
              : 'No devices currently allocated under the selected filters.'}
          </p>
          <button
            onClick={() => {
              onRequireAdminAuth(() => onOpenAddDevice(selectedAdminId !== 'all' ? selectedAdminId : undefined));
            }}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Allocate New Device</span>
          </button>
        </div>
      ) : viewMode === 'lists' ? (
        /* ADMIN LISTS VIEW (Drag Admin Lists Left & Right + Drag Device Cards Across Admins) */
        <div className="flex items-start gap-4 overflow-x-auto pb-4 scrollbar-thin">
          {(selectedAdminId === 'all'
            ? admins
            : admins.filter((a) => a.id === selectedAdminId)
          ).map((admin, idx, visibleAdmins) => {
            const adminDevices = filteredDevices.filter((d) => d.adminId === admin.id);
            const isDraggingCol = draggedAdminId === admin.id;
            const isColTarget =
              dragOverAdminId === admin.id &&
              ((draggedAdminId && draggedAdminId !== admin.id) || Boolean(draggedDeviceId));
            const draggedColIdx = draggedAdminId
              ? visibleAdmins.findIndex((a) => a.id === draggedAdminId)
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
                key={admin.id}
                id={`device-admin-list-${admin.id}`}
                draggable={Boolean(onReorderAdmins)}
                onDragStart={(e) => {
                  if (!onReorderAdmins) return;
                  setDraggedAdminId(admin.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/x-device-admin', admin.id);
                }}
                onDragOver={(e) => {
                  if (!draggedAdminId && !draggedDeviceId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverAdminId !== admin.id) setDragOverAdminId(admin.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedAdminId && draggedAdminId !== admin.id && onReorderAdmins) {
                    onReorderAdmins(draggedAdminId, admin.id);
                  } else if (draggedDeviceId && onMoveDeviceToAdmin) {
                    onMoveDeviceToAdmin(draggedDeviceId, admin.id, admin.name);
                  }
                  handleDeviceDragEnd();
                }}
                onDragEnd={handleDeviceDragEnd}
                className={`w-[285px] sm:w-[305px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-220px)] shadow-xs overflow-hidden transition-all ${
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
                      {adminDevices.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequireAdminAuth(() => onOpenAddDevice(admin.id))}
                    title={`Allocate device to ${admin.name}`}
                    className="p-1 text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
                  {adminDevices.length === 0 ? (
                    <div className="p-4 text-center border border-dashed border-zinc-300 rounded-xl bg-white text-[11px] font-semibold text-zinc-500">
                      {draggedDeviceId ? 'Drop device card here' : 'No devices assigned'}
                    </div>
                  ) : (
                    adminDevices.map((device) => {
                      const isCopied = copiedSimId === device.id;
                      const isDragging = draggedDeviceId === device.id;
                      const isDragTarget =
                        dragOverDeviceId === device.id && draggedDeviceId !== device.id;

                      return (
                        <div
                          key={device.id}
                          draggable={Boolean(onMoveDeviceToAdmin || onReorderDevices)}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            handleDeviceDragStart(e, device.id);
                          }}
                          onDragOver={(e) => {
                            if (!draggedDeviceId) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            setDragOverDeviceId(device.id);
                            setDragOverAdminId(admin.id);
                          }}
                          onDrop={(e) => {
                            if (!draggedDeviceId) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (draggedDeviceId !== device.id) {
                              if (onMoveDeviceToAdmin) {
                                onMoveDeviceToAdmin(
                                  draggedDeviceId,
                                  admin.id,
                                  admin.name,
                                  device.id
                                );
                              } else if (onReorderDevices) {
                                onReorderDevices(draggedDeviceId, device.id);
                              }
                            }
                            handleDeviceDragEnd();
                          }}
                          onDragEnd={(e) => {
                            e.stopPropagation();
                            handleDeviceDragEnd();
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
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                              <div className="min-w-0">
                                <h5 className="text-xs font-black text-black truncate">
                                  {device.deviceName}
                                </h5>
                                <p className="text-[10px] font-mono font-semibold text-zinc-600 truncate">
                                  {device.simNumber}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleCopySim(device.simNumber, device.id)}
                                title="Copy SIM Number"
                                className="p-1 text-zinc-400 hover:text-black rounded transition-colors cursor-pointer"
                              >
                                {isCopied ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequireAdminAuth(() => onEditDevice(device))}
                                title="Edit Allocation"
                                className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequireAdminAuth(() => onDeleteDevice(device.id))}
                                title="Delete Allocation"
                                className="p-1 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-zinc-100 text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                device.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : device.status === 'Spare'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-pink-50 text-pink-700 border border-pink-200'
                              }`}
                            >
                              {device.status}
                            </span>
                            <span className="text-zinc-500 font-medium truncate">
                              {device.carrier || device.deviceType || 'Device'}
                            </span>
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
            const unassignedDevices = filteredDevices.filter(
              (d) => !d.adminId || !adminIdSet.has(d.adminId)
            );
            if (unassignedDevices.length === 0) return null;

            return (
              <div
                id="device-admin-list-unassigned"
                onDragOver={(e) => {
                  if (!draggedDeviceId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverAdminId !== '__unassigned__') {
                    setDragOverAdminId('__unassigned__');
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedDeviceId && onMoveDeviceToAdmin) {
                    onMoveDeviceToAdmin(draggedDeviceId, '', 'Unassigned');
                  }
                  handleDeviceDragEnd();
                }}
                className={`w-[285px] sm:w-[305px] shrink-0 bg-zinc-100/80 rounded-2xl border flex flex-col max-h-[calc(100vh-220px)] shadow-xs overflow-hidden transition-all ${
                  dragOverAdminId === '__unassigned__' && draggedDeviceId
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
                      {unassignedDevices.length}
                    </span>
                  </div>
                </div>

                <div className="p-2 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
                  {unassignedDevices.map((device) => {
                    const isCopied = copiedSimId === device.id;
                    const isDragging = draggedDeviceId === device.id;
                    const isDragTarget =
                      dragOverDeviceId === device.id && draggedDeviceId !== device.id;

                    return (
                      <div
                        key={device.id}
                        draggable={Boolean(onMoveDeviceToAdmin || onReorderDevices)}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          handleDeviceDragStart(e, device.id);
                        }}
                        onDragOver={(e) => {
                          if (!draggedDeviceId) return;
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                          setDragOverDeviceId(device.id);
                          setDragOverAdminId('__unassigned__');
                        }}
                        onDrop={(e) => {
                          if (!draggedDeviceId) return;
                          e.preventDefault();
                          e.stopPropagation();
                          if (draggedDeviceId !== device.id) {
                            if (onMoveDeviceToAdmin) {
                              onMoveDeviceToAdmin(draggedDeviceId, '', 'Unassigned', device.id);
                            } else if (onReorderDevices) {
                              onReorderDevices(draggedDeviceId, device.id);
                            }
                          }
                          handleDeviceDragEnd();
                        }}
                        onDragEnd={(e) => {
                          e.stopPropagation();
                          handleDeviceDragEnd();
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
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                            <div className="min-w-0">
                              <h5 className="text-xs font-black text-black truncate">
                                {device.deviceName}
                              </h5>
                              <p className="text-[10px] font-mono font-semibold text-zinc-600 truncate">
                                {device.simNumber}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopySim(device.simNumber, device.id)}
                              title="Copy SIM Number"
                              className="p-1 text-zinc-400 hover:text-black rounded transition-colors cursor-pointer"
                            >
                              {isCopied ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequireAdminAuth(() => onEditDevice(device))}
                              title="Edit Allocation"
                              className="p-1 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequireAdminAuth(() => onDeleteDevice(device.id))}
                              title="Delete Allocation"
                              className="p-1 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-zinc-100 text-[10px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold ${
                              device.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : device.status === 'Spare'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-pink-50 text-pink-700 border border-pink-200'
                            }`}
                          >
                            {device.status}
                          </span>
                          <span className="text-zinc-500 font-medium truncate">
                            {device.carrier || device.deviceType || 'Device'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      ) : viewMode === 'cards' ? (
        /* CARDS GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDevices.map((device) => {
            const admin = admins.find((a) => a.id === device.adminId);
            const isCopied = copiedSimId === device.id;
            const isDragging = draggedDeviceId === device.id;
            const isDragTarget = dragOverDeviceId === device.id && draggedDeviceId !== device.id;

            return (
              <div
                key={device.id}
                id={`device-card-${device.id}`}
                draggable={Boolean(onReorderDevices)}
                onDragStart={(e) => handleDeviceDragStart(e, device.id)}
                onDragOver={(e) => handleDeviceDragOver(e, device.id)}
                onDragLeave={() => {
                  if (dragOverDeviceId === device.id) setDragOverDeviceId(null);
                }}
                onDrop={(e) => handleDeviceDrop(e, device.id)}
                onDragEnd={handleDeviceDragEnd}
                className={`group rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                  onReorderDevices ? 'cursor-grab active:cursor-grabbing' : ''
                } ${
                  isDragging
                    ? 'opacity-45 border-dashed border-orange-400 bg-orange-50/40'
                    : isDragTarget
                    ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/30 shadow-md'
                    : 'bg-white border-zinc-200 hover:border-orange-300 shadow-2xs hover:shadow-md'
                }`}
              >
                <div>
                  {/* Card Header: Drag Handle, Status and Device Icon */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-100">
                    <div className="flex items-center gap-2">
                      {onReorderDevices && (
                        <GripVertical className="w-4 h-4 text-zinc-300 group-hover:text-orange-400 shrink-0" />
                      )}
                      <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
                        {getDeviceIcon(device.deviceType)}
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block">
                          {device.deviceType || 'Smartphone'}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mt-0.5 ${
                            device.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : device.status === 'Spare'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-pink-50 text-pink-700 border border-pink-200'
                          }`}
                        >
                          {device.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        id={`edit-device-${device.id}`}
                        onClick={() => {
                          onRequireAdminAuth(() => onEditDevice(device));
                        }}
                        title="Edit Allocation"
                        className="p-1.5 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        id={`delete-device-${device.id}`}
                        onClick={() => {
                          onRequireAdminAuth(() => onDeleteDevice(device.id));
                        }}
                        title="Delete Allocation"
                        className="p-1.5 text-zinc-400 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Primary Info: Device Name */}
                  <div className="mt-4">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                      Device Name
                    </label>
                    <h3 className="text-base font-black text-black tracking-tight mt-0.5">
                      {device.deviceName}
                    </h3>
                    {device.imeiOrSerial && (
                      <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                        SN / IMEI: {device.imeiOrSerial}
                      </p>
                    )}
                  </div>

                  {/* SIM Number Box */}
                  <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl mt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                        <Hash className="w-3 h-3 text-orange-500" />
                        Allocated SIM Number
                      </span>
                      <p className="text-sm font-bold text-black font-mono mt-0.5 truncate">
                        {device.simNumber}
                      </p>
                      {device.carrier && (
                        <p className="text-[11px] text-zinc-500 mt-0.5 font-medium">
                          Carrier: {device.carrier}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handleCopySim(device.simNumber, device.id)}
                      title="Copy SIM Number"
                      className="p-2 rounded-lg bg-white border border-zinc-200 text-zinc-500 hover:text-black hover:border-orange-300 transition-colors cursor-pointer shrink-0 shadow-2xs"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Notes */}
                  {device.notes && (
                    <p className="text-xs text-zinc-500 mt-3 line-clamp-2 italic">
                      {device.notes}
                    </p>
                  )}
                </div>

                {/* Card Footer: Admin Name */}
                <div className="pt-3 mt-4 border-t border-zinc-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 text-white"
                      style={{ backgroundColor: admin?.color || '#f97316' }}
                    >
                      {(admin?.name || device.adminName || 'A')[0]}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">
                        Assigned Admin
                      </span>
                      <p className="text-xs font-bold text-black truncate">
                        {admin?.name || device.adminName || 'Unassigned'}
                      </p>
                    </div>
                  </div>

                  {device.allocatedDate && (
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-zinc-400 font-bold uppercase block">Since</span>
                      <span className="text-[11px] text-zinc-600 font-semibold tabular-nums">
                        {formatToDMY(device.allocatedDate)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-black">
              <thead className="bg-zinc-50 text-[11px] font-bold text-zinc-700 uppercase tracking-wider border-b border-zinc-200">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Admin Name</th>
                  <th scope="col" className="px-5 py-3.5">Device Name</th>
                  <th scope="col" className="px-5 py-3.5">SIM Number</th>
                  <th scope="col" className="px-5 py-3.5">Carrier / Network</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                  <th scope="col" className="px-5 py-3.5">Allocated Date</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filteredDevices.map((device) => {
                  const admin = admins.find((a) => a.id === device.adminId);
                  const isCopied = copiedSimId === device.id;
                  const isDragging = draggedDeviceId === device.id;
                  const isDragTarget = dragOverDeviceId === device.id && draggedDeviceId !== device.id;

                  return (
                    <tr
                      key={device.id}
                      draggable={Boolean(onReorderDevices)}
                      onDragStart={(e) => handleDeviceDragStart(e, device.id)}
                      onDragOver={(e) => handleDeviceDragOver(e, device.id)}
                      onDragLeave={() => {
                        if (dragOverDeviceId === device.id) setDragOverDeviceId(null);
                      }}
                      onDrop={(e) => handleDeviceDrop(e, device.id)}
                      onDragEnd={handleDeviceDragEnd}
                      className={`transition-colors ${
                        onReorderDevices ? 'cursor-grab active:cursor-grabbing' : ''
                      } ${
                        isDragging
                          ? 'opacity-45 bg-orange-50/40'
                          : isDragTarget
                          ? 'bg-orange-50/70 outline outline-2 -outline-offset-2 outline-orange-400'
                          : 'hover:bg-orange-50/30'
                      }`}
                    >
                      {/* Admin Name */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {onReorderDevices && (
                            <GripVertical className="w-3.5 h-3.5 text-zinc-300 hover:text-orange-400 shrink-0" />
                          )}
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: admin?.color || '#f97316' }}
                          >
                            {(admin?.name || device.adminName || 'A')[0]}
                          </div>
                          <div>
                            <p className="font-bold text-black text-xs">
                              {admin?.name || device.adminName || 'Unassigned'}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {admin?.department || 'Operations'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Device Name */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-orange-600 shrink-0">
                            {getDeviceIcon(device.deviceType)}
                          </span>
                          <div>
                            <p className="font-bold text-black text-xs">
                              {device.deviceName}
                            </p>
                            {device.imeiOrSerial && (
                              <p className="text-[11px] text-zinc-500 font-mono truncate max-w-[160px]">
                                {device.imeiOrSerial}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* SIM Number */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-black bg-zinc-50 px-2 py-1 rounded-md border border-zinc-200">
                            {device.simNumber}
                          </span>
                          <button
                            onClick={() => handleCopySim(device.simNumber, device.id)}
                            title="Copy SIM Number"
                            className="p-1 rounded text-zinc-400 hover:text-black"
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Carrier */}
                      <td className="px-5 py-4 whitespace-nowrap font-medium text-zinc-600">
                        {device.carrier || 'Standard SIM'}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            device.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : device.status === 'Spare'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-pink-50 text-pink-700 border border-pink-200'
                          }`}
                        >
                          {device.status}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="px-5 py-4 whitespace-nowrap text-zinc-600 font-medium tabular-nums">
                        {device.allocatedDate ? formatToDMY(device.allocatedDate) : '—'}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              onRequireAdminAuth(() => onEditDevice(device));
                            }}
                            title="Edit"
                            className="p-1.5 text-zinc-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              onRequireAdminAuth(() => onDeleteDevice(device.id));
                            }}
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
