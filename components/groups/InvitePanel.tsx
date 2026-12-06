"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createInvite,
  listActiveInvites,
  revokeInvite,
  type InviteInfo,
} from "@/lib/groups/api";
import { mapGroupError } from "@/lib/groups/errors";
import { buildInviteUrl } from "@/lib/groups/urls";
import { getSupabase } from "@/lib/supabase/client";
import { alertClass, inputClass, primaryButton, secondaryButton } from "./ui";

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

function inviteUrl(token: string): string {
  return buildInviteUrl(
    window.location.origin,
    process.env.NEXT_PUBLIC_BASE_PATH ?? "",
    token,
  );
}

export function InvitePanel({
  groupId,
  refreshKey = 0,
}: {
  groupId: string;
  refreshKey?: number;
}) {
  const [invites, setInvites] = useState<InviteInfo[]>([]);
  const [fresh, setFresh] = useState<InviteInfo | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const reload = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const list = await listActiveInvites(sb, groupId);
      if (mounted.current) setInvites(list);
    } catch (e) {
      if (mounted.current) setError(mapGroupError(e));
    }
  }, [groupId]);

  useEffect(() => {
    mounted.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFresh(null);
    setCopyMsg(null);
    void reload();
    return () => {
      mounted.current = false;
    };
  }, [reload, refreshKey]);

  async function onCreate() {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    setCopyMsg(null);
    try {
      const inv = await createInvite(sb, groupId);
      if (!mounted.current) return;
      setFresh(inv);
      await reload();
    } catch (e) {
      if (mounted.current) setError(mapGroupError(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    try {
      await revokeInvite(sb, id);
      if (!mounted.current) return;
      if (fresh?.id === id) setFresh(null);
      await reload();
    } catch (e) {
      if (mounted.current) setError(mapGroupError(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function onCopy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      if (mounted.current) setCopyMsg("Copied!");
    } catch {
      if (mounted.current) {
        setCopyMsg("Copy failed, select and copy manually");
      }
    }
  }

  return (
    <section aria-labelledby="invites" className="w-full text-left">
      <h2 id="invites" className="mb-2 text-lg font-semibold">
        Invite friends
      </h2>
      {error ? (
        <p role="alert" className={`mb-2 ${alertClass}`}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          void onCreate();
        }}
        className={primaryButton}
      >
        Create invite link
      </button>
      {fresh ? (
        <div className="mt-3 flex flex-col gap-2">
          <label htmlFor="invite-url" className="text-sm font-medium">
            Invite link
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="invite-url"
              readOnly
              value={inviteUrl(fresh.token)}
              onFocus={(e) => e.currentTarget.select()}
              className={inputClass}
            />
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                void onCopy(inviteUrl(fresh.token));
              }}
            >
              Copy
            </button>
          </div>
          <p className="text-sm text-gray-600" aria-live="polite">
            Valid until {formatDate(fresh.expiresAt)}
            {copyMsg ? ` - ${copyMsg}` : ""}
          </p>
        </div>
      ) : null}
      {invites.length > 0 ? (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold">Active invite links</h3>
          <ul className="flex flex-col gap-2">
            {invites.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 px-3 py-2 text-sm"
              >
                <span>
                  Created {formatDate(i.createdAt)}, expires{" "}
                  {formatDate(i.expiresAt)}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  className={secondaryButton}
                  onClick={() => {
                    void onRevoke(i.id);
                  }}
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
