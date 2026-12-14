// Shared by API routes and admin pages. Keep free of server-only imports.

export type AdminRole = 'admin' | 'assistant'

export type AdminPermission =
  | 'reports'        // Reports pages and APIs
  | 'revenue'        // Revenue totals on the dashboard
  | 'manage_admins'  // Invite, remove, activate and change roles of admin users
  | 'payments'       // Square payment settings
  | 'campaigns'      // Email campaigns: create, view, send
  | 'segments'       // Customer segments (lists used for campaigns)
  | 'services'       // Services page and editing services (reading the list stays open for booking)
  | 'reminders'      // Reminder templates, history and manual sends
  | 'settings'       // Settings page and changing business hours, block-out dates, calendar, blocked customers

export const ALL_PERMISSIONS: AdminPermission[] = [
  'reports',
  'revenue',
  'manage_admins',
  'payments',
  'campaigns',
  'segments',
  'services',
  'reminders',
  'settings',
]

const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  admin: ALL_PERMISSIONS,
  assistant: [],
}

export const ADMIN_ROLE_OPTIONS: { value: AdminRole; label: string; description: string }[] = [
  { value: 'admin', label: 'Admin', description: 'Full access' },
  {
    value: 'assistant',
    label: 'Assistant',
    description: 'Bookings, waitlist and customers only. No settings, reports, revenue, services, reminders, campaigns or segments',
  },
]

export function isAdminRole(value: unknown): value is AdminRole {
  return value === 'admin' || value === 'assistant'
}

/** Any unknown or missing role gets the most restricted role. */
export function normalizeRole(value: unknown): AdminRole {
  return value === 'admin' ? 'admin' : 'assistant'
}

export function permissionsForRole(role: AdminRole): AdminPermission[] {
  return ROLE_PERMISSIONS[role]
}

export function roleHasPermission(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

/** Admin pages that need a permission, by path prefix. */
export const PAGE_PERMISSIONS: { prefix: string; permission: AdminPermission }[] = [
  { prefix: '/admin/reports', permission: 'reports' },
  { prefix: '/admin/campaigns', permission: 'campaigns' },
  { prefix: '/admin/campaign', permission: 'campaigns' },
  { prefix: '/admin/segments', permission: 'segments' },
  { prefix: '/admin/services', permission: 'services' },
  { prefix: '/admin/reminders', permission: 'reminders' },
  { prefix: '/admin/settings', permission: 'settings' },
]

export function permissionForPath(pathname: string): AdminPermission | null {
  const match = PAGE_PERMISSIONS.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(prefix + '/')
  )
  return match ? match.permission : null
}
