"use client";

import type { MemberInfo } from "@/lib/groups/api";
import { ConfirmButton } from "./ConfirmButton";

export function MemberList({
  members,
  currentUserId,
  isOwner,
  busy,
  onRemove,
}: {
  members: MemberInfo[];
  currentUserId: string;
  isOwner: boolean;
  busy: boolean;
  onRemove: (userId: string) => void;
}) {
  return (
    <section aria-labelledby="members" className="w-full text-left">
      <h2 id="members" className="mb-2 text-lg font-semibold">
        Members
      </h2>
      <ul className="flex flex-col gap-2">
        {members.map((m) => {
          const label = m.displayName ?? "Unnamed member";
          return (
            <li
              key={m.userId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 px-3 py-2"
            >
              <span className="break-words">
                {label}
                {m.userId === currentUserId ? " (you)" : ""}
              </span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                  {m.role === "owner" ? "Owner" : "Member"}
                </span>
                {isOwner && m.userId !== currentUserId ? (
                  <ConfirmButton
                    label="Remove"
                    ariaLabel={`Remove ${label}`}
                    prompt={`Remove ${m.displayName ?? "this member"}? All active invite links will be revoked.`}
                    disabled={busy}
                    onConfirm={() => onRemove(m.userId)}
                  />
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
