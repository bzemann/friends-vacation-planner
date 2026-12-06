"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { alertClass, linkClass, primaryButton } from "@/components/groups/ui";
import { isInviteToken } from "@/lib/auth/errors";
import { getInviteInfo, joinGroup } from "@/lib/groups/api";
import { mapGroupError } from "@/lib/groups/errors";
import { getSupabase } from "@/lib/supabase/client";

const INVALID =
  "This invite link is invalid or has expired. Ask for a new one.";

function JoinSignedIn({ token }: { token: string }) {
  const router = useRouter();
  const [groupName, setGroupName] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const sb = getSupabase();
    if (!sb) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      setError(mapGroupError(null));
      return;
    }
    getInviteInfo(sb, token)
      .then((info) => {
        if (!mounted.current) return;
        if (info) {
          setGroupName(info.groupName);
          setGroupId(info.groupId);
        } else {
          setError(INVALID);
        }
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!mounted.current) return;
        setError(mapGroupError(e));
        setLoading(false);
      });
    return () => {
      mounted.current = false;
    };
  }, [token]);

  async function onJoin() {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    try {
      const id = await joinGroup(sb, token);
      try {
        await sb.auth.updateUser({ data: { invite_token: null } });
      } catch {
        // ignored on purpose
      }
      router.replace(`/group/?id=${encodeURIComponent(id)}`);
    } catch (e) {
      if (mounted.current) {
        setError(mapGroupError(e));
        setBusy(false);
      }
    }
  }

  if (loading) return <p className="text-gray-600">Loading...</p>;

  return (
    <>
      {error ? (
        <p role="alert" className={alertClass}>
          {error}
        </p>
      ) : null}
      {groupName !== null && groupId !== null ? (
        <>
          <h1 className="text-2xl font-bold tracking-tight">
            You&apos;re invited to join {groupName}
          </h1>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void onJoin();
            }}
            className={primaryButton}
          >
            {busy ? "Joining..." : "Join group"}
          </button>
        </>
      ) : null}
      <Link href="/" className={linkClass}>
        Back to home
      </Link>
    </>
  );
}

export function JoinClient() {
  const searchParams = useSearchParams();
  const { session, loading, configured } = useAuth();
  const raw = searchParams.get("token")?.toLowerCase();
  const token = isInviteToken(raw) ? raw : null;

  if (!token) {
    return (
      <>
        <p role="alert" className={alertClass}>
          {INVALID}
        </p>
        <Link href="/" className={linkClass}>
          Back to home
        </Link>
      </>
    );
  }
  if (loading) return <p className="text-gray-600">Loading...</p>;
  if (!configured) return <p className="text-gray-700">Not configured.</p>;
  if (!session) {
    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">
          Sign in to join this group
        </h1>
        <Link href={`/login/?invite=${token}`} className={primaryButton}>
          Sign in
        </Link>
      </>
    );
  }
  return <JoinSignedIn key={token} token={token} />;
}
