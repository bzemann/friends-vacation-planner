"use client";

import { useState } from "react";
import { dangerButton, secondaryButton } from "./ui";

export function ConfirmButton({
  label,
  onConfirm,
  disabled = false,
  ariaLabel,
  prompt = "Are you sure?",
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  prompt?: string;
}) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => setAsking(true)}
        className={dangerButton}
      >
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2" role="group">
      <span className="text-sm">{prompt}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
        className={dangerButton}
      >
        Yes
      </button>
      <button
        type="button"
        onClick={() => setAsking(false)}
        className={secondaryButton}
      >
        Cancel
      </button>
    </span>
  );
}
