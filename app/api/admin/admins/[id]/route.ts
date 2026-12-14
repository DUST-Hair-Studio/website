import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createAdminSupabaseClient } from '@/lib/supabase-server'
import { requireAdmin } from '@/lib/admin-auth'
import { isAdminRole } from '@/lib/admin-permissions'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminCheck = await requireAdmin('manage_admins')
  if ('response' in adminCheck) return adminCheck.response

  try {
    const supabase = await createServerSupabaseClient()
    const { id } = await params

    // Verify current user is admin
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: currentAdmin, error: adminError } = await supabase
      .from('admin_users')
      .select('id')
      .eq('email', user.email)
      .eq('is_active', true)
      .single()

    if (adminError || !currentAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { is_active, role } = body

    if (is_active === undefined && role === undefined) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }
    if (is_active !== undefined && typeof is_active !== 'boolean') {
      return NextResponse.json({ error: 'is_active must be a boolean' }, { status: 400 })
    }
    if (role !== undefined && !isAdminRole(role)) {
      return NextResponse.json({ error: 'role must be "admin" or "assistant"' }, { status: 400 })
    }

    const { data: targetAdmin } = await supabase
      .from('admin_users')
      .select('email')
      .eq('id', id)
      .single()

    if (!targetAdmin) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 })
    }

    const isSelf = targetAdmin.email?.toLowerCase() === user.email?.toLowerCase()

    // Prevent locking yourself out
    if (isSelf && is_active === false) {
      return NextResponse.json(
        { error: 'You cannot deactivate your own account' },
        { status: 400 }
      )
    }
    if (isSelf && role !== undefined && role !== 'admin') {
      return NextResponse.json(
        { error: 'You cannot change your own role' },
        { status: 400 }
      )
    }

    const changes: { is_active?: boolean; role?: string; updated_at: string } = {
      updated_at: new Date().toISOString(),
    }
    if (is_active !== undefined) changes.is_active = is_active
    if (role !== undefined) changes.role = role

    const adminSupabase = createAdminSupabaseClient()
    const { data: updated, error } = await adminSupabase
      .from('admin_users')
      .update(changes)
      .eq('id', id)
      .select('id, email, name, role, is_active, last_login, created_at')
      .single()

    if (error) {
      console.error('Update admin error:', error)
      return NextResponse.json({ error: 'Failed to update admin' }, { status: 500 })
    }

    return NextResponse.json({ admin: updated })
  } catch (error) {
    console.error('Admin update API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminCheck = await requireAdmin('manage_admins')
  if ('response' in adminCheck) return adminCheck.response

  try {
    const supabase = await createServerSupabaseClient()
    const { id } = await params

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: currentAdmin, error: adminError } = await supabase
      .from('admin_users')
      .select('id')
      .eq('email', user.email)
      .eq('is_active', true)
      .single()

    if (adminError || !currentAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { data: targetAdmin } = await supabase
      .from('admin_users')
      .select('email')
      .eq('id', id)
      .single()

    if (!targetAdmin) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 })
    }

    if (targetAdmin.email?.toLowerCase() === user.email?.toLowerCase()) {
      return NextResponse.json(
        { error: 'You cannot remove your own account' },
        { status: 400 }
      )
    }

    const adminSupabase = createAdminSupabaseClient()
    const { error } = await adminSupabase
      .from('admin_users')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Delete admin error:', error)
      return NextResponse.json({ error: 'Failed to remove admin' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Admin delete API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
