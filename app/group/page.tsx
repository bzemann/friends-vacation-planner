import { Suspense } from "react";
import { GroupClient } from "./GroupClient";

export default function GroupPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6">
      <Suspense fallback={<p className="text-gray-600">Loading...</p>}>
        <GroupClient />
      </Suspense>
    </main>
  );
}
