"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { SignOutButton } from "@/components/auth/SignOutButton";

export default function Home() {
  const { user, loading, configured } = useAuth();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Friends Vacation Planner
      </h1>
      <p className="max-w-md text-base text-gray-600">
        Coming soon: find the dates everyone is free and cheap places to go.
      </p>
      {configured && !loading ? (
        user ? (
          <div className="flex flex-col items-center gap-3">
            <p className="text-sm text-gray-700">
              Signed in as {user.email ?? "unknown"}
            </p>
            <SignOutButton />
          </div>
        ) : (
          <Link
            href="/login/"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Sign in
          </Link>
        )
      ) : null}
    </main>
  );
}
