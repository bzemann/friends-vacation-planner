"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onClick() {
    setBusy(true);
    setFailed(false);
    try {
      const result = await getSupabase()?.auth.signOut();
      if (!result || result.error) {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          void onClick();
        }}
        className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Signing out..." : "Sign out"}
      </button>
      {failed ? (
        <p role="alert" className="text-sm text-red-800">
          Couldn&apos;t sign out. Please try again.
        </p>
      ) : null}
    </div>
  );
}
