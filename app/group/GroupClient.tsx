"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAuth } from "@/components/auth/AuthProvider";
import { ConfirmButton } from "@/components/groups/ConfirmButton";
import { InvitePanel } from "@/components/groups/InvitePanel";
import { MemberList } from "@/components/groups/MemberList";
import { alertClass, linkClass, secondaryButton } from "@/components/groups/ui";
import {
  deleteGroup,
  getGroup,
  listMembers,
  removeMember,
  type GroupInfo,
  type MemberInfo,
} from "@/lib/groups/api";
import { mapGroupError } from "@/lib/groups/errors";
import { isUuid } from "@/lib/groups/urls";
import { getSupabase } from "@/lib/supabase/client";

function NotFound() {
  return (
    <div className="flex flex-col gap-3">
      <p role="alert">Group not found.</p>
      <Link href="/" className={linkClass}>
        Back to home
      </Link>
    </div>
  );
}

function GroupView({ id, userId }: { id: string; userId: string }) {
  const router = useRouter();
  const [group, setGroup] = useState<GroupInfo | null>(null);
  const [members, setMembers] = useState<MemberInfo[]>([]);
  const [state, setState] = useState<
    "loading" | "ready" | "missing" | "failed"
  >("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [inviteRefresh, setInviteRefresh] = useState(0);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) {
      setError(mapGroupError(null));
      setState((s) => (s === "loading" ? "failed" : s));
      return;
    }
    try {
      const g = await getGroup(sb, id);
      if (!mounted.current) return;
      if (!g) {
        setState("missing");
        return;
      }
      const m = await listMembers(sb, id);
      if (!mounted.current) return;
      setGroup(g);
      setMembers(m);
      setState("ready");
    } catch (e) {
      if (!mounted.current) return;
      setError(mapGroupError(e));
      setState((s) => (s === "loading" ? "failed" : s));
    }
  }, [id]);

  useEffect(() => {
    mounted.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  async function run(
    action: (sb: NonNullable<ReturnType<typeof getSupabase>>) => Promise<void>,
    after: () => void,
  ) {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await action(sb);
      if (mounted.current) after();
    } catch (e) {
      if (mounted.current) setError(mapGroupError(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  if (state === "loading") {
    return <p className="text-gray-600">Loading...</p>;
  }
  if (state === "failed") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className={alertClass}>
          {error}
        </p>
        <button
          type="button"
          className={secondaryButton}
          onClick={() => {
            setError(null);
            setState("loading");
            void load();
          }}
        >
          Try again
        </button>
        <Link href="/" className={linkClass}>
          Back to home
        </Link>
      </div>
    );
  }
  if (state === "missing" || !group) {
    return <NotFound />;
  }

  const isOwner = members.some(
    (m) => m.userId === userId && m.role === "owner",
  );

  return (
    <>
      <div>
        <Link href="/" className={`${linkClass} text-sm`}>
          Back to home
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight break-words">
          {group.name}
        </h1>
      </div>
      {error ? (
        <p role="alert" className={alertClass}>
          {error}
        </p>
      ) : null}
      {status ? (
        <p
          role="status"
          className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800"
        >
          {status}
        </p>
      ) : null}
      <MemberList
        members={members}
        currentUserId={userId}
        isOwner={isOwner}
        busy={busy}
        onRemove={(uid) => {
          void run(
            (sb) => removeMember(sb, id, uid),
            () => {
              void load();
              setInviteRefresh((n) => n + 1);
              setStatus(
                "Member removed. All invite links were revoked. Create a new one to invite others.",
              );
            },
          );
        }}
      />
      {isOwner ? <InvitePanel groupId={id} refreshKey={inviteRefresh} /> : null}
      <div>
        {isOwner ? (
          <p className="mb-2 text-sm text-gray-600">
            As the owner you can&apos;t leave the group; you can delete it.
          </p>
        ) : null}
        {isOwner ? (
          <ConfirmButton
            label="Delete group"
            disabled={busy}
            onConfirm={() => {
              void run(
                (sb) => deleteGroup(sb, id),
                () => router.replace("/"),
              );
            }}
          />
        ) : (
          <ConfirmButton
            label="Leave group"
            disabled={busy}
            onConfirm={() => {
              void run(
                (sb) => removeMember(sb, id, userId),
                () => router.replace("/"),
              );
            }}
          />
        )}
      </div>
    </>
  );
}

function GroupInner() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const id = searchParams.get("id");
  if (!isUuid(id)) {
    return <NotFound />;
  }
  if (!user) {
    return null;
  }
  return <GroupView key={id} id={id} userId={user.id} />;
}

export function GroupClient() {
  return (
    <RequireAuth>
      <GroupInner />
    </RequireAuth>
  );
}
