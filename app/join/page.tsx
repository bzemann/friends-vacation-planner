import { Suspense } from "react";
import { JoinClient } from "./JoinClient";

export default function JoinPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <Suspense fallback={<p className="text-gray-600">Loading...</p>}>
        <JoinClient />
      </Suspense>
    </main>
  );
}
