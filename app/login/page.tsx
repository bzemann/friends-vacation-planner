import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <Suspense fallback={<p className="text-gray-600">Loading...</p>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
