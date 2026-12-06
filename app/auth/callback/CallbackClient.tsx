"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { postLoginPath } from "@/lib/auth/redirect";
import { getSupabase } from "@/lib/supabase/client";

const SAFETY_TIMEOUT_MS = 15000;

export function CallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasError =
    searchParams.has("error") || searchParams.has("error_description");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (hasError) return;
    let active = true;
    const supabase = getSupabase();
    if (!supabase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true);
      return;
    }
    const timer = setTimeout(() => {
      if (active) setFailed(true);
    }, SAFETY_TIMEOUT_MS);
    // getSession() awaits client initialisation, which runs the PKCE exchange.
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        clearTimeout(timer);
        if (data.session) {
          router.replace(postLoginPath(searchParams.get("invite")));
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!active) return;
        clearTimeout(timer);
        setFailed(true);
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hasError, router, searchParams]);

  if (failed || hasError) {
    return (
      <>
        <p role="alert" className="max-w-md text-gray-800">
          This login link didn&apos;t work in this browser. Go back to the login
          page, request a new email and type the 6-digit code without opening
          the link.
        </p>
        <Link
          href="/login/"
          className="text-blue-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Back to login
        </Link>
      </>
    );
  }
  return <p className="text-gray-600">Signing you in...</p>;
}
