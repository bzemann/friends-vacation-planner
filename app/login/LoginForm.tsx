"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { isValidEmail, normalizeEmail } from "@/lib/auth/email";
import { isInviteToken, mapAuthError } from "@/lib/auth/errors";
import {
  buildAuthRedirectUrlWithInvite,
  postLoginPath,
} from "@/lib/auth/redirect";
import { getSupabase } from "@/lib/supabase/client";

const RESEND_SECONDS = 60;

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600";
const primaryButton =
  "w-full rounded-md bg-blue-600 px-4 py-2 text-base font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2";
const linkButton =
  "text-sm text-blue-700 underline disabled:cursor-not-allowed disabled:text-gray-500 disabled:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, loading, configured } = useAuth();

  const inviteParam = searchParams.get("invite");
  const inviteLower = inviteParam?.toLowerCase();
  const inviteToken = isInviteToken(inviteLower) ? inviteLower : null;

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (session) {
      router.replace(postLoginPath(inviteParam));
    }
  }, [session, router, inviteParam]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  if (loading) {
    return <p className="text-gray-600">Loading...</p>;
  }
  if (!configured) {
    return <p className="text-gray-700">Login is not configured.</p>;
  }

  async function sendLink(): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) {
      setError(mapAuthError(null, "send"));
      return false;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email: normalizeEmail(email),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: buildAuthRedirectUrlWithInvite(
            window.location.origin,
            process.env.NEXT_PUBLIC_BASE_PATH ?? "",
            inviteToken,
          ),
          data: inviteToken ? { invite_token: inviteToken } : undefined,
        },
      });
      if (err) {
        setError(mapAuthError(err, "send"));
        return false;
      }
      setCooldown(RESEND_SECONDS);
      return true;
    } catch (e) {
      setError(mapAuthError(e, "send"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onSubmitEmail(e: FormEvent) {
    e.preventDefault();
    if (await sendLink()) {
      setStep("code");
      setCode("");
    }
  }

  async function onSubmitCode(e: FormEvent) {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) {
      setError(mapAuthError(null, "verify"));
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError("Please enter the 6-digit code from the email.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.verifyOtp({
        email: normalizeEmail(email),
        token: code,
        type: "email",
      });
      if (err) {
        setError(mapAuthError(err, "verify"));
        return;
      }
      router.replace(postLoginPath(inviteParam));
    } catch (e) {
      setError(mapAuthError(e, "verify"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <h1 className="mb-6 text-center text-2xl font-bold tracking-tight">
        Sign in
      </h1>
      {error ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      ) : null}
      {step === "email" ? (
        <form
          onSubmit={onSubmitEmail}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Sending..." : "Send login link"}
          </button>
        </form>
      ) : (
        <form onSubmit={onSubmitCode} className="flex flex-col gap-4">
          <p className="text-sm text-gray-700">
            Check your email. Click the link we sent, or enter the 6-digit code
            from the email here. Use either the link or the code. Opening the
            link uses up the code.
          </p>
          <div className="flex flex-col gap-1">
            <label htmlFor="code" className="text-sm font-medium">
              6-digit code
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
          <div className="flex justify-between">
            <button
              type="button"
              className={linkButton}
              onClick={() => {
                setStep("email");
                setError(null);
                setCode("");
              }}
            >
              Use a different email
            </button>
            <button
              type="button"
              className={linkButton}
              disabled={busy || cooldown > 0}
              onClick={() => {
                void sendLink();
              }}
            >
              {cooldown > 0 ? `Send again (${cooldown}s)` : "Send again"}
            </button>
          </div>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/" className={linkButton}>
          Back to home
        </Link>
      </p>
    </div>
  );
}
