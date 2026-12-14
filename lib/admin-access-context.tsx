'use client'

import { createContext, useContext } from 'react'
import type { AdminPermission, AdminRole } from '@/lib/admin-permissions'

export interface AdminAccess {
  /** False until /api/admin/check-access has answered. */
  loaded: boolean
  role: AdminRole | null
  permissions: AdminPermission[]
  can: (permission: AdminPermission) => boolean
}

const AdminAccessContext = createContext<AdminAccess>({
  loaded: false,
  role: null,
  permissions: [],
  can: () => false,
})

export const AdminAccessProvider = AdminAccessContext.Provider

export function useAdminAccess(): AdminAccess {
  return useContext(AdminAccessContext)
}

export function buildAdminAccess(
  loaded: boolean,
  role: AdminRole | null,
  permissions: AdminPermission[]
): AdminAccess {
  return {
    loaded,
    role,
    permissions,
    can: (permission) => permissions.includes(permission),
  }
}
