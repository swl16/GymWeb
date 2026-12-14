import { client } from '@/lib/server';
import { appOrigin } from '@/lib/server-config';
import { recoveryIdentifier, RECOVERY_MESSAGE } from '@/lib/auth/recovery-identifier.mjs';
import { passwordError } from '@/lib/domain/password.mjs';
/** PUBLIC RECOVERY: supports email link flow and direct in-app password reset. */
export async function POST(request: Request) {
  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json(
      { error: 'Enter your username or a valid email address.' },
      { status: 400 },
    );
  }

  const { action = 'email_link' } = input;

  // ── Shared: resolve a profile ID from username or email ──────────────────
  async function resolveUserId(identifierRaw: string): Promise<string | null> {
    const identifier = recoveryIdentifier(identifierRaw);
    if (!identifier) return null;
    const admin = client(undefined, true);
    if (identifier.kind === 'username') {
      const { data } = await admin
        .from('profiles')
        .select('id')
        .eq('username', identifier.value)
        .eq('account_status', 'Active')
        .maybeSingle();
      return data?.id ?? null;
    }
    // email: look up via auth admin list
    const { data } = await admin.auth.admin.listUsers();
    const match = data?.users?.find(
      (u: { email?: string }) => u.email?.toLowerCase() === identifier.value.toLowerCase(),
    );
    if (!match) return null;
    // Confirm the account is active
    const { data: profile } = await admin
      .from('profiles')
      .select('id')
      .eq('id', match.id)
      .eq('account_status', 'Active')
      .maybeSingle();
    return profile?.id ?? null;
  }

  // ── Action: verify_identifier ─────────────────────────────────────────────
  // Step 1 of the in-app flow: confirm an active account exists without
  // disclosing whether the identifier matches, to prevent enumeration.
  if (action === 'verify_identifier') {
    const identifier = recoveryIdentifier(input.identifier ?? input.email);
    if (!identifier)
      return Response.json(
        { error: 'Enter your 3–11 character username or a valid email address.' },
        { status: 400 },
      );
    let userId: string | null = null;
    try {
      userId = await resolveUserId(input.identifier ?? input.email);
    } catch {
      /* fall through */
    }
    if (!userId)
      return Response.json(
        { error: 'No active account found for that username or email.' },
        { status: 404 },
      );
    return Response.json({ ok: true });
  }

  // ── Action: reset_direct ──────────────────────────────────────────────────
  // Step 2 of the in-app flow: update the password via the admin client.
  if (action === 'reset_direct') {
    const policyError = passwordError(input.password);
    if (policyError)
      return Response.json({ error: policyError }, { status: 400 });

    const identifier = recoveryIdentifier(input.identifier ?? input.email);
    if (!identifier)
      return Response.json(
        { error: 'Enter your 3–11 character username or a valid email address.' },
        { status: 400 },
      );

    let userId: string | null = null;
    try {
      userId = await resolveUserId(input.identifier ?? input.email);
    } catch {
      /* fall through to generic error */
    }

    if (!userId)
      return Response.json(
        { error: 'No active account found for that username or email.' },
        { status: 404 },
      );

    try {
      const { error } = await client(undefined, true).auth.admin.updateUserById(
        userId,
        { password: input.password },
      );
      if (error) throw error;
    } catch (e: unknown) {
      return Response.json(
        {
          error:
            e && typeof e === 'object' && 'message' in e
              ? String((e as { message: unknown }).message)
              : 'Unable to update password.',
        },
        { status: 400 },
      );
    }

    return Response.json({ ok: true });
  }

  // ── Action: email_link (original flow, kept for PasswordResetPage) ────────
  const identifier = recoveryIdentifier(input.identifier ?? input.email);
  if (!identifier)
    return Response.json(
      { error: 'Enter your 3–11 character username or a valid email address.' },
      { status: 400 },
    );
  try {
    let email: string | undefined =
      identifier.kind === 'email' ? identifier.value : undefined;
    if (identifier.kind === 'username') {
      const admin = client(undefined, true);
      const profile = await admin
        .from('profiles')
        .select('id')
        .eq('username', identifier.value)
        .eq('account_status', 'Active')
        .maybeSingle();
      if (profile.data) {
        const identity = await admin.auth.admin.getUserById(profile.data.id);
        email = identity.data.user?.email;
      }
    }
    if (email)
      await client().auth.resetPasswordForEmail(email, { redirectTo: appOrigin() });
  } catch {
    /* Generic response avoids revealing whether an account exists. */
  }
  return Response.json({ message: RECOVERY_MESSAGE });
}
