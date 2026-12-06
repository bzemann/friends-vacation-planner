"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createGroup } from "@/lib/groups/api";
import { mapGroupError } from "@/lib/groups/errors";
import { validateGroupName } from "@/lib/groups/validation";
import { getSupabase } from "@/lib/supabase/client";
import { alertClass, inputClass, primaryButton } from "./ui";

export function NewGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    const v = validateGroupName(name);
    if (!v.ok) {
      setError(v.message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await createGroup(sb, v.name);
      router.push(`/group/?id=${encodeURIComponent(id)}`);
    } catch (err) {
      if (mounted.current) setError(mapGroupError(err));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full flex-col gap-2 text-left"
      noValidate
    >
      <label htmlFor="group-name" className="text-sm font-medium">
        New group name
      </label>
      {error ? (
        <p role="alert" className={alertClass}>
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="group-name"
          type="text"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Creating..." : "Create group"}
        </button>
      </div>
    </form>
  );
}
