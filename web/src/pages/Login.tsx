import { useMutation, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router";
import { api } from "../api";
import { useUser } from "../auth";
import { PasswordField } from "../PasswordField";
import { Status } from "../ui";

// Loaded only on this page, so the rest of the app stays small
const AuthArt = lazy(() => import("../AuthArt"));

export function Login() {
  const [params] = useSearchParams();
  const [isNew, setIsNew] = useState(false);
  const { data: user } = useUser();
  const queryClient = useQueryClient();
  // Only follow paths inside this site
  const wanted = params.get("next") ?? "/";
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : "/";

  const submitAuth = useMutation({
    mutationFn: (body: object) => api(`/auth/${isNew ? "register" : "login"}`, "POST", body),
    onSuccess: () => queryClient.resetQueries({ queryKey: ["me"] }),
  });

  if (user) return <Navigate to={next} replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitAuth.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <div className="mx-auto grid max-w-3xl items-center gap-4 md:grid-cols-2 md:gap-10">
      {/* The fixed shape holds the space while the art loads */}
      <div className="auth-art mx-auto aspect-[5/4] w-full max-w-56 md:max-w-none" aria-hidden="true">
        <Suspense>
          <AuthArt isNew={isNew} />
        </Suspense>
      </div>
      <div className="mx-auto w-full max-w-sm">
      <h1 className="text-2xl font-bold">{isNew ? "Create your account" : "Welcome back"}</h1>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-line bg-white p-1" role="group" aria-label="Account">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={isNew === value}
            className="min-h-10 rounded-full text-sm font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-white"
            onClick={() => { setIsNew(value); submitAuth.reset(); }}
          >
            {value ? "Create account" : "Log in"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="card mt-4 space-y-4 p-5">
        {isNew && <label className="label">Name<input name="name" className="input" required maxLength={80} autoComplete="name" /></label>}
        <label className="label">Email<input name="email" type="email" className="input" required autoComplete="email" /></label>
        <PasswordField required minLength={isNew ? 8 : 1} maxLength={72} autoComplete={isNew ? "new-password" : "current-password"} />
        <Status error={submitAuth.error} />
        <button className="btn w-full" disabled={submitAuth.isPending}>{isNew ? "Create account" : "Log in"}</button>
      </form>
      <p className="mt-4 rounded-lg border border-line bg-white p-3 text-sm text-muted">
        Reviewing this project? Log in with the admin details from the submission, then open Admin in the header.
      </p>
      </div>
    </div>
  );
}
