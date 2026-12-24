import { useState, type ComponentProps } from "react";

/** Password input with an eye button to show or hide what was typed. */
export function PasswordField(props: ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="label">
      <label htmlFor="password">Password</label>
      <div className="relative">
        <input {...props} id="password" name="password" type={shown ? "text" : "password"} className="input pr-12" />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted hover:text-ink"
          aria-label="Show password"
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {shown && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
    </div>
  );
}
