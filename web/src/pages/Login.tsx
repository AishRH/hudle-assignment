import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router";
import { api } from "../api";
import { NAME_PATTERN } from "../format";
import { useUser } from "../auth";
import { GoogleButton } from "../GoogleButton";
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

  const config = useQuery({
    queryKey: ["auth-config"],
    queryFn: () => api<{ emailVerification: boolean; googleClientId: string | null }>("/auth/config"),
    staleTime: Infinity,
  }).data;
  // The address a code has been sent to; the form then asks for the code
  const [codeSentTo, setCodeSentTo] = useState("");
  const loggedIn = () => queryClient.resetQueries({ queryKey: ["me"] });

  const sendCode = useMutation({
    mutationFn: (email: string) => api("/auth/register/code", "POST", { email }),
    onSuccess: (_data, email) => setCodeSentTo(email),
  });
  const submitAuth = useMutation({
    mutationFn: (body: object) => api(`/auth/${isNew ? "register" : "login"}`, "POST", body),
    onSuccess: loggedIn,
  });
  const google = useMutation({
    mutationFn: (credential: string) => api("/auth/google", "POST", { credential }),
    onSuccess: loggedIn,
  });

  if (user) return <Navigate to={next} replace />;

  const needsCode = isNew && Boolean(config?.emailVerification);

  function reset() {
    setCodeSentTo("");
    sendCode.reset();
    submitAuth.reset();
    google.reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (needsCode && codeSentTo !== values.email) sendCode.mutate(values.email!);
    else submitAuth.mutate(values);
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
            onClick={() => { setIsNew(value); reset(); }}
          >
            {value ? "Create account" : "Log in"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="card mt-4 space-y-4 p-5">
        {isNew && <label className="label">Name<input name="name" className="input" required maxLength={100} pattern={NAME_PATTERN} title="Letters, spaces, hyphens and apostrophes only" autoComplete="name" /></label>}
        <label className="label">Email<input name="email" type="email" className="input" required autoComplete="email" onChange={() => codeSentTo && reset()} /></label>
        <PasswordField required minLength={isNew ? 8 : 1} maxLength={72} autoComplete={isNew ? "new-password" : "current-password"} />
        {needsCode && codeSentTo && (
          <label className="label">
            Code sent to {codeSentTo}
            <input name="code" className="input tracking-[0.4em]" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} />
          </label>
        )}
        <Status error={submitAuth.error ?? sendCode.error} />
        <button className="btn w-full" disabled={submitAuth.isPending || sendCode.isPending}>
          {!isNew ? "Log in" : needsCode && !codeSentTo ? (sendCode.isPending ? "Sending..." : "Email me a code") : "Create account"}
        </button>
        {needsCode && codeSentTo && (
          <button type="button" className="w-full text-sm font-medium text-emerald-800 underline underline-offset-4" disabled={sendCode.isPending} onClick={() => sendCode.mutate(codeSentTo)}>
            Send a new code
          </button>
        )}
      </form>
      {config?.googleClientId && (
        <div className="mt-4 space-y-3">
          <p className="text-center text-sm text-muted">or</p>
          <GoogleButton clientId={config.googleClientId} onCredential={google.mutate} />
          <Status error={google.error} />
        </div>
      )}
      <p className="mt-4 rounded-lg border border-line bg-white p-3 text-sm text-muted">
        Reviewing this project? Log in with the admin details from the submission, then open Admin in the header.
      </p>
      </div>
    </div>
  );
}
