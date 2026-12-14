import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import {
  normalizeRole,
  roleHasPermission,
  type AdminPermission,
  type AdminRole,
} from '@/lib/admin-permissions'

export interface ActiveAdmin {
  id: string
  email: string
  role: AdminRole
}

/**
 * Returns the signed-in caller's active admin record, or null if the caller
 * is not signed in or is not an active admin. Use it where an endpoint is
 * public but must hide some fields from non-admins.
 */
export async function getActiveAdmin(): Promise<ActiveAdmin | null> {
  const supabase = await createServerSupabaseClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user?.email) return null

  const { data: adminUser, error: adminError } = await supabase
    .from('admin_users')
    .select('id, role')
    .eq('email', user.email)
    .eq('is_active', true)
    .single()

  if (adminError || !adminUser) return null

  return { id: adminUser.id, email: user.email, role: normalizeRole(adminUser.role) }
}

/**
 * Verifies the caller is a signed-in, active admin user and, if a permission
 * is given, that their role grants it. Returns the admin, or a 401/403
 * response to return as-is.
 */
export async function requireAdmin(
  permission?: AdminPermission
): Promise<ActiveAdmin | { response: NextResponse }> {
  const supabase = await createServerSupabaseClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user?.email) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }

  const admin = await getActiveAdmin()
  if (!admin) {
    return { response: NextResponse.json({ error: 'Forbidden - Admin access required' }, { status: 403 }) }
  }

  if (permission && !roleHasPermission(admin.role, permission)) {
    return {
      response: NextResponse.json(
        { error: 'Forbidden - your role does not have access to this' },
        { status: 403 }
      ),
    }
  }

  return admin
}
