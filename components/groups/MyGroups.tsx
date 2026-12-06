"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listMyGroups, type GroupSummary } from "@/lib/groups/api";
import { mapGroupError } from "@/lib/groups/errors";
import { getSupabase } from "@/lib/supabase/client";
import { alertClass, linkClass } from "./ui";

export function MyGroups({ userId }: { userId: string }) {
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const sb = getSupabase();
    if (!sb) return;
    listMyGroups(sb, userId)
      .then((g) => {
        if (active) setGroups(g);
      })
      .catch((e: unknown) => {
        if (active) setError(mapGroupError(e));
      });
    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <section aria-labelledby="my-groups" className="w-full text-left">
      <h2 id="my-groups" className="mb-2 text-lg font-semibold">
        My groups
      </h2>
      {error ? (
        <p role="alert" className={alertClass}>
          {error}
        </p>
      ) : groups === null ? (
        <p className="text-sm text-gray-600">Loading...</p>
      ) : groups.length === 0 ? (
        <p className="text-sm text-gray-600">No groups yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {groups.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-md border border-gray-200 px-3 py-2"
            >
              <Link
                href={`/group/?id=${encodeURIComponent(g.id)}`}
                className={`${linkClass} break-words`}
              >
                {g.name}
              </Link>
              <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                {g.role === "owner" ? "Owner" : "Member"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
