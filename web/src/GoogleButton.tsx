import { useEffect, useRef } from "react";

type GoogleId = {
  initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";

/** Google's own sign-in button; it hands back a signed token for the server to check. */
export function GoogleButton({ clientId, onCredential }: { clientId: string; onCredential: (credential: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(onCredential);
  latest.current = onCredential;

  useEffect(() => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!script) {
      script = document.head.appendChild(document.createElement("script"));
      script.src = SCRIPT;
      script.async = true;
    }
    function draw() {
      const id = window.google?.accounts.id;
      if (!id || !box.current) return;
      id.initialize({ client_id: clientId, callback: ({ credential }) => latest.current(credential) });
      id.renderButton(box.current, { theme: "outline", size: "large", text: "continue_with", width: box.current.offsetWidth });
    }
    if (window.google) draw();
    else script.addEventListener("load", draw);
    return () => script.removeEventListener("load", draw);
  }, [clientId]);

  return <div ref={box} className="flex min-h-11 justify-center" />;
}
