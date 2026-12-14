import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { createAdminSupabaseClient } from '@/lib/supabase-server'
import { requireAdmin } from '@/lib/admin-auth'
import { isAdminRole } from '@/lib/admin-permissions'

export async function POST(request: NextRequest) {
  const adminCheck = await requireAdmin('manage_admins')
  if ('response' in adminCheck) return adminCheck.response

  try {
    const supabase = await createServerSupabaseClient()
    const { email, name, role: requestedRole } = await request.json()

    if (requestedRole !== undefined && !isAdminRole(requestedRole)) {
      return NextResponse.json({ error: 'role must be "admin" or "assistant"' }, { status: 400 })
    }
    const role = requestedRole ?? 'admin'

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const normalizedEmail = email.toLowerCase().trim()

    // Check if email already has admin portal access
    const { data: existingAdmin } = await supabase
      .from('admin_users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle()

    if (existingAdmin) {
      return NextResponse.json({ error: 'This email already has admin portal access' }, { status: 400 })
    }

    const adminSupabase = createAdminSupabaseClient()
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
    const redirectTo = `${baseUrl}/admin/accept-invite`

    // Add the admin_users row first, so a database error stops us before any
    // invite email goes out (otherwise the person gets an email for an
    // account that has no portal access).
    const now = new Date().toISOString()
    const { data: insertedAdmin, error: insertError } = await adminSupabase
      .from('admin_users')
      .insert({
        email: normalizedEmail,
        password_hash: 'supabase_auth_user',
        name: (name || normalizedEmail.split('@')[0]).trim(),
        role,
        is_active: true,
        created_at: now,
        updated_at: now
      })
      .select('id')
      .single()

    if (insertError || !insertedAdmin) {
      if (insertError?.code === '23505') {
        return NextResponse.json({ error: 'This email already has admin portal access' }, { status: 400 })
      }
      console.error('Insert admin_users error:', insertError)
      const errorDetail = insertError?.message || insertError?.code || 'Unknown database error'
      return NextResponse.json({ error: `Failed to add admin record: ${errorDetail}` }, { status: 500 })
    }

    // Invite user via Supabase Auth - creates auth user and sends invite email
    const { error: inviteError } = await adminSupabase.auth.admin.inviteUserByEmail(
      normalizedEmail,
      {
        redirectTo,
        data: { name: name || normalizedEmail.split('@')[0] }
      }
    )

    if (inviteError) {
      const message = inviteError.message?.toLowerCase() ?? ''
      const isUserExists =
        message.includes('already been registered') ||
        message.includes('already exists') ||
        message.includes('user_already_exists') ||
        message.includes('email_exists')

      if (isUserExists) {
        // They already have an account (e.g. a customer, or an earlier invite).
        // Keep the admin_users row: they sign in with their existing password.
        return NextResponse.json({
          success: true,
          message: 'This person already has an account, so no invite email was sent. They now have admin portal access and can log in at /admin/login with their existing password, or use "Forgot password" to set one.'
        })
      }

      // Invite failed for another reason: undo the row so nothing is half-created.
      console.error('Invite admin error:', JSON.stringify(inviteError, null, 2))
      await adminSupabase.from('admin_users').delete().eq('id', insertedAdmin.id)
      return NextResponse.json(
        { error: inviteError.message || 'Failed to send invite', details: inviteError.status || inviteError.code },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Invite sent successfully. The user will receive an email to set their password and access the admin portal.'
    })
  } catch (error) {
    console.error('Invite admin API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
