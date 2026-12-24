import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router";
import { api } from "../api";
import { useUser } from "../auth";
import { Status } from "../ui";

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
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-bold">{isNew ? "Create your account" : "Log in"}</h1>
      <form onSubmit={submit} className="card mt-4 space-y-4 p-5">
        {isNew && <label className="label">Name<input name="name" className="input" required maxLength={80} autoComplete="name" /></label>}
        <label className="label">Email<input name="email" type="email" className="input" required autoComplete="email" /></label>
        <label className="label">
          Password
          <input name="password" type="password" className="input" required minLength={isNew ? 8 : 1} maxLength={72} autoComplete={isNew ? "new-password" : "current-password"} />
        </label>
        <Status error={submitAuth.error} />
        <button className="btn w-full" disabled={submitAuth.isPending}>{isNew ? "Create account" : "Log in"}</button>
      </form>
      <button className="mt-4 text-sm underline" onClick={() => { setIsNew(!isNew); submitAuth.reset(); }}>
        {isNew ? "I already have an account" : "Create a new account"}
      </button>
    </div>
  );
}
