"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { DisplayNameForm } from "@/components/groups/DisplayNameForm";
import { MyGroups } from "@/components/groups/MyGroups";
import { NewGroupForm } from "@/components/groups/NewGroupForm";

export default function Home() {
  const { user, loading, configured } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Friends Vacation Planner
      </h1>
      {configured && !loading ? (
        user ? (
          <>
            <p className="text-sm text-gray-700">
              Hello! Signed in as {user.email ?? "unknown"}
            </p>
            <DisplayNameForm userId={user.id} />
            <MyGroups userId={user.id} />
            <NewGroupForm />
            <SignOutButton />
          </>
        ) : (
          <>
            <p className="max-w-md text-base text-gray-600">
              Find the dates everyone is free and cheap places to go.
            </p>
            <Link
              href="/login/"
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Sign in
            </Link>
          </>
        )
      ) : (
        <p className="max-w-md text-base text-gray-600">
          Find the dates everyone is free and cheap places to go.
        </p>
      )}
    </main>
  );
}
