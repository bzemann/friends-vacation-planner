import { Suspense } from "react";
import { CallbackClient } from "./CallbackClient";

export default function AuthCallbackPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <Suspense fallback={<p className="text-gray-600">Signing you in...</p>}>
        <CallbackClient />
      </Suspense>
    </main>
  );
}
