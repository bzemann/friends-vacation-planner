import type { SupabaseClient } from "@supabase/supabase-js";

export type Role = "owner" | "member";

export type GroupSummary = { id: string; name: string; role: Role };
export type GroupInfo = { id: string; name: string };
export type MemberInfo = {
  userId: string;
  role: Role;
  displayName: string | null;
};
export type InviteInfo = {
  id: string;
  token: string;
  createdAt: string;
  expiresAt: string;
};
export type InvitePreview = { groupId: string; groupName: string };

function fail(error: unknown): never {
  throw error;
}

function notFound(): never {
  throw { code: "not_found", message: "not_found" };
}

function asRole(v: unknown): Role {
  return v === "owner" ? "owner" : "member";
}

export async function getMyProfileName(
  sb: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await sb
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();
  if (error) fail(error);
  const v = (data as { display_name: string | null } | null)?.display_name;
  return v ?? null;
}

export async function updateDisplayName(
  sb: SupabaseClient,
  userId: string,
  name: string,
): Promise<void> {
  const { error } = await sb
    .from("profiles")
    .update({ display_name: name })
    .eq("id", userId);
  if (error) fail(error);
}

export async function listMyGroups(
  sb: SupabaseClient,
  userId: string,
): Promise<GroupSummary[]> {
  const { data, error } = await sb
    .from("group_members")
    .select("role, groups(id, name)")
    .eq("user_id", userId);
  if (error) fail(error);
  const rows = (data ?? []) as unknown as {
    role: string;
    groups:
      { id: string; name: string } | { id: string; name: string }[] | null;
  }[];
  const out: GroupSummary[] = [];
  for (const r of rows) {
    const g = Array.isArray(r.groups) ? r.groups[0] : r.groups;
    if (g) out.push({ id: g.id, name: g.name, role: asRole(r.role) });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export async function createGroup(
  sb: SupabaseClient,
  name: string,
): Promise<string> {
  const { data, error } = await sb.rpc("create_group", { p_name: name });
  if (error) fail(error);
  return String(data);
}

export async function getGroup(
  sb: SupabaseClient,
  id: string,
): Promise<GroupInfo | null> {
  const { data, error } = await sb
    .from("groups")
    .select("id, name")
    .eq("id", id)
    .maybeSingle();
  if (error) fail(error);
  return data ? { id: String(data.id), name: String(data.name) } : null;
}

export async function listMembers(
  sb: SupabaseClient,
  groupId: string,
): Promise<MemberInfo[]> {
  const { data: members, error } = await sb
    .from("group_members")
    .select("user_id, role, joined_at")
    .eq("group_id", groupId)
    .order("joined_at", { ascending: true });
  if (error) fail(error);
  const rows = (members ?? []) as { user_id: string; role: string }[];
  const ids = rows.map((r) => r.user_id);
  const names = new Map<string, string | null>();
  if (ids.length > 0) {
    const { data: profs, error: pErr } = await sb
      .from("profiles")
      .select("id, display_name")
      .in("id", ids);
    if (pErr) fail(pErr);
    for (const p of (profs ?? []) as {
      id: string;
      display_name: string | null;
    }[]) {
      names.set(p.id, p.display_name);
    }
  }
  return rows.map((r) => ({
    userId: r.user_id,
    role: asRole(r.role),
    displayName: names.get(r.user_id) ?? null,
  }));
}

export async function removeMember(
  sb: SupabaseClient,
  groupId: string,
  userId: string,
): Promise<void> {
  const { data, error } = await sb
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .select();
  if (error) fail(error);
  if (!data || data.length === 0) notFound();
}

export async function deleteGroup(
  sb: SupabaseClient,
  groupId: string,
): Promise<void> {
  const { data, error } = await sb
    .from("groups")
    .delete()
    .eq("id", groupId)
    .select();
  if (error) fail(error);
  if (!data || data.length === 0) notFound();
}

export async function listActiveInvites(
  sb: SupabaseClient,
  groupId: string,
): Promise<InviteInfo[]> {
  const { data, error } = await sb
    .from("invites")
    .select("id, token, created_at, expires_at")
    .eq("group_id", groupId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) fail(error);
  return ((data ?? []) as Record<string, string>[]).map((r) => ({
    id: r.id,
    token: r.token,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  }));
}

export async function createInvite(
  sb: SupabaseClient,
  groupId: string,
): Promise<InviteInfo> {
  const { data, error } = await sb
    .from("invites")
    .insert({ group_id: groupId })
    .select("id, token, created_at, expires_at")
    .single();
  if (error) fail(error);
  const r = data as Record<string, string>;
  return {
    id: r.id,
    token: r.token,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  };
}

export async function revokeInvite(
  sb: SupabaseClient,
  inviteId: string,
): Promise<void> {
  const { data, error } = await sb
    .from("invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .is("revoked_at", null)
    .select();
  if (error) fail(error);
  if (!data || data.length === 0) notFound();
}

export async function getInviteInfo(
  sb: SupabaseClient,
  token: string,
): Promise<InvitePreview | null> {
  const { data, error } = await sb.rpc("get_invite_info", { p_token: token });
  if (error) fail(error);
  const rows = (data ?? []) as { group_id: string; group_name: string }[];
  const first = rows[0];
  return first
    ? { groupId: first.group_id, groupName: first.group_name }
    : null;
}

export async function joinGroup(
  sb: SupabaseClient,
  token: string,
): Promise<string> {
  const { data, error } = await sb.rpc("join_group", { p_token: token });
  if (error) fail(error);
  return String(data);
}
