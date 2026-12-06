"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getMyProfileName, updateDisplayName } from "@/lib/groups/api";
import { mapGroupError } from "@/lib/groups/errors";
import { validateDisplayName } from "@/lib/groups/validation";
import { getSupabase } from "@/lib/supabase/client";
import { alertClass, inputClass, primaryButton, secondaryButton } from "./ui";

export function DisplayNameForm({
  userId,
  onChange,
}: {
  userId: string;
  onChange?: (name: string | null) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const sb = getSupabase();
    if (!sb) return;
    getMyProfileName(sb, userId)
      .then((n) => {
        if (!mounted.current) return;
        setName(n);
        setDraft(n ?? "");
        setLoaded(true);
        onChange?.(n);
      })
      .catch((e: unknown) => {
        if (!mounted.current) return;
        setError(mapGroupError(e));
        setLoaded(true);
      });
    return () => {
      mounted.current = false;
    };
  }, [userId, onChange]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    const v = validateDisplayName(draft);
    if (!v.ok) {
      setError(v.message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateDisplayName(sb, userId, v.name);
      if (!mounted.current) return;
      setName(v.name);
      setEditing(false);
      onChange?.(v.name);
    } catch (err) {
      if (mounted.current) setError(mapGroupError(err));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  if (!loaded) return null;

  const showForm = name === null || editing;
  return (
    <section
      aria-label="Your name"
      className={
        name === null
          ? "w-full rounded-md border border-blue-300 bg-blue-50 p-4 text-left"
          : "w-full text-left"
      }
    >
      {error ? (
        <p role="alert" className={`mb-2 ${alertClass}`}>
          {error}
        </p>
      ) : null}
      {showForm ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-2" noValidate>
          <label htmlFor="display-name" className="text-sm font-medium">
            Your name
          </label>
          {name === null ? (
            <p className="text-sm text-gray-700">
              Your friends see this name in your groups.
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="display-name"
              type="text"
              maxLength={80}
              autoComplete="nickname"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className={inputClass}
            />
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Saving..." : "Save"}
            </button>
            {name !== null ? (
              <button
                type="button"
                disabled={busy}
                className={secondaryButton}
                onClick={() => {
                  setEditing(false);
                  setDraft(name);
                  setError(null);
                }}
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : (
        <p className="flex items-center gap-2 text-sm text-gray-700">
          <span>
            Your name: <strong>{name}</strong>
          </span>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
        </p>
      )}
    </section>
  );
}
