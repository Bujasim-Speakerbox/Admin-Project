import {
  BillingCycle,
  ClientMovement,
  ClientMovementType,
  Designer,
  DeviceAllocation,
  Project,
  TeamMember,
} from '../types';

export function reorderByIds<T extends { id: string }>(
  items: T[],
  sourceId: string,
  targetId: string
): T[] {
  if (!sourceId || !targetId || sourceId === targetId) return items;
  const fromIndex = items.findIndex((item) => item.id === sourceId);
  const toIndex = items.findIndex((item) => item.id === targetId);
  if (fromIndex === -1 || toIndex === -1) return items;

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function reorderStringList(
  items: string[],
  sourceKey: string,
  targetKey: string
): string[] {
  if (!sourceKey || !targetKey || sourceKey === targetKey) return items;
  const fromIndex = items.indexOf(sourceKey);
  const toIndex = items.indexOf(targetKey);
  if (fromIndex === -1 || toIndex === -1) return items;

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveProjectCard(
  projects: Project[],
  sourceProjectId: string,
  targetAdminId: string,
  targetProjectId?: string
): Project[] {
  const fromIndex = projects.findIndex((p) => p.id === sourceProjectId);
  if (fromIndex === -1) return projects;

  const origTargetIndex = targetProjectId
    ? projects.findIndex((p) => p.id === targetProjectId)
    : -1;

  const next = [...projects];
  const [moved] = next.splice(fromIndex, 1);
  const isSameAdmin = moved.adminId === targetAdminId;
  const updatedMoved: Project = isSameAdmin
    ? moved
    : { ...moved, adminId: targetAdminId };

  if (targetProjectId && targetProjectId !== sourceProjectId && origTargetIndex !== -1) {
    if (isSameAdmin) {
      next.splice(origTargetIndex, 0, updatedMoved);
    } else {
      const postTargetIndex = next.findIndex((p) => p.id === targetProjectId);
      next.splice(postTargetIndex === -1 ? next.length : postTargetIndex, 0, updatedMoved);
    }
    return next;
  }

  if (isSameAdmin && !targetProjectId) {
    // Dropped on the same column's empty area -> move to end of that admin's projects
    next.push(updatedMoved);
    return next;
  }

  next.push(updatedMoved);
  return next;
}

export function moveProjectToCycle(
  projects: Project[],
  sourceProjectId: string,
  targetCycle: BillingCycle,
  targetProjectId?: string
): Project[] {
  const fromIndex = projects.findIndex((p) => p.id === sourceProjectId);
  if (fromIndex === -1) return projects;

  const origTargetIndex = targetProjectId
    ? projects.findIndex((p) => p.id === targetProjectId)
    : -1;

  const next = [...projects];
  const [moved] = next.splice(fromIndex, 1);
  const isSameCycle = moved.billingCycle === targetCycle;
  const updatedMoved: Project = isSameCycle
    ? moved
    : { ...moved, billingCycle: targetCycle };

  if (targetProjectId && targetProjectId !== sourceProjectId && origTargetIndex !== -1) {
    if (isSameCycle) {
      next.splice(origTargetIndex, 0, updatedMoved);
    } else {
      const postTargetIndex = next.findIndex((p) => p.id === targetProjectId);
      next.splice(postTargetIndex === -1 ? next.length : postTargetIndex, 0, updatedMoved);
    }
    return next;
  }

  next.push(updatedMoved);
  return next;
}

export function moveDesignerCard(
  designers: Designer[],
  sourceDesignerId: string,
  sourceAdminId: string | null,
  targetAdminId: string | null,
  targetDesignerId?: string
): Designer[] {
  const fromIndex = designers.findIndex((d) => d.id === sourceDesignerId);
  if (fromIndex === -1) return designers;

  const origTargetIndex = targetDesignerId
    ? designers.findIndex((d) => d.id === targetDesignerId)
    : -1;

  const next = [...designers];
  const [moved] = next.splice(fromIndex, 1);

  let nextAllocatedIds = Array.isArray(moved.allocatedAdminIds)
    ? [...moved.allocatedAdminIds]
    : [];

  if (sourceAdminId !== targetAdminId) {
    if (sourceAdminId) {
      nextAllocatedIds = nextAllocatedIds.filter((id) => id !== sourceAdminId);
    }
    if (targetAdminId) {
      if (!nextAllocatedIds.includes(targetAdminId)) {
        nextAllocatedIds.push(targetAdminId);
      }
    } else {
      nextAllocatedIds = [];
    }
  }

  const updatedMoved: Designer = {
    ...moved,
    allocatedAdminIds: nextAllocatedIds,
  };

  if (targetDesignerId && targetDesignerId !== sourceDesignerId && origTargetIndex !== -1) {
    if (sourceAdminId === targetAdminId) {
      next.splice(origTargetIndex, 0, updatedMoved);
    } else {
      const postTargetIndex = next.findIndex((d) => d.id === targetDesignerId);
      next.splice(postTargetIndex === -1 ? next.length : postTargetIndex, 0, updatedMoved);
    }
    return next;
  }

  next.push(updatedMoved);
  return next;
}

export function moveClientMovementCard(
  movements: ClientMovement[],
  sourceId: string,
  targetMonth: string,
  targetClientType: ClientMovementType,
  targetId?: string
): ClientMovement[] {
  const fromIndex = movements.findIndex((m) => m.id === sourceId);
  if (fromIndex === -1) return movements;

  const sourceItem = movements[fromIndex];
  if (sourceItem.clientType !== targetClientType) {
    return movements;
  }

  const origTargetIndex = targetId
    ? movements.findIndex((m) => m.id === targetId)
    : -1;

  const next = [...movements];
  const [moved] = next.splice(fromIndex, 1);
  const isSameMonth = moved.month === targetMonth;

  const updatedMoved: ClientMovement = isSameMonth
    ? moved
    : {
        ...moved,
        month: targetMonth,
      };

  if (targetId && targetId !== sourceId && origTargetIndex !== -1) {
    if (isSameMonth) {
      next.splice(origTargetIndex, 0, updatedMoved);
    } else {
      const postTargetIndex = next.findIndex((m) => m.id === targetId);
      next.splice(postTargetIndex === -1 ? next.length : postTargetIndex, 0, updatedMoved);
    }
    return next;
  }

  next.push(updatedMoved);
  return next;
}

export function moveDeviceToAdmin(
  devices: DeviceAllocation[],
  sourceId: string,
  targetAdminId: string,
  targetAdminName?: string,
  targetId?: string
): DeviceAllocation[] {
  const fromIndex = devices.findIndex((d) => d.id === sourceId);
  if (fromIndex === -1) return devices;

  const origTargetIndex = targetId
    ? devices.findIndex((d) => d.id === targetId)
    : -1;

  const next = [...devices];
  const [moved] = next.splice(fromIndex, 1);
  const isSameAdmin = moved.adminId === targetAdminId;
  const updatedMoved: DeviceAllocation = isSameAdmin
    ? moved
    : {
        ...moved,
        adminId: targetAdminId,
        adminName: targetAdminName ?? moved.adminName,
      };

  if (targetId && targetId !== sourceId && origTargetIndex !== -1) {
    if (isSameAdmin) {
      next.splice(origTargetIndex, 0, updatedMoved);
    } else {
      const postTargetIndex = next.findIndex((d) => d.id === targetId);
      next.splice(postTargetIndex === -1 ? next.length : postTargetIndex, 0, updatedMoved);
    }
    return next;
  }

  next.push(updatedMoved);
  return next;
}

export function moveTeamMemberToDesignation(
  members: TeamMember[],
  sourceId: string,
  targetDesignation: string,
  targetId?: string
): TeamMember[] {
  const fromIndex = members.findIndex((m) => m.id === sourceId);
  if (fromIndex === -1) return members;

  const origTargetIndex = targetId
    ? members.findIndex((m) => m.id === targetId)
    : -1;

  const next = [...members];
  const [moved] = next.splice(fromIndex, 1);
  const isSameDesignation =
    (moved.designation || '').trim() === targetDesignation.trim();
  const updatedMoved: TeamMember = isSameDesignation
    ? moved
    : {
        ...moved,
        designation: targetDesignation,
      };

  if (targetId && targetId !== sourceId && origTargetIndex !== -1) {
    if (isSameDesignation) {
      next.splice(origTargetIndex, 0, updatedMoved);
    } else {
      const postTargetIndex = next.findIndex((m) => m.id === targetId);
      next.splice(postTargetIndex === -1 ? next.length : postTargetIndex, 0, updatedMoved);
    }
    return next;
  }

  next.push(updatedMoved);
  return next;
}
