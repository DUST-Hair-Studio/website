import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { getActiveAdmin } from '@/lib/admin-auth'
import { permissionsForRole } from '@/lib/admin-permissions'

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ isAdmin: false }, { status: 401 })
    }

    const admin = await getActiveAdmin()
    if (!admin) {
      return NextResponse.json({ isAdmin: false }, { status: 403 })
    }

    return NextResponse.json({
      isAdmin: true,
      admin: { id: admin.id, email: admin.email, role: admin.role },
      role: admin.role,
      permissions: permissionsForRole(admin.role),
    })
  } catch (error) {
    console.error('Admin check access API error:', error)
    return NextResponse.json({ isAdmin: false }, { status: 500 })
  }
}
