"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useEffect, useRef, useState } from "react";

type Check =
  | { status: "verifying" | "interactive" | "failed"; token?: undefined }
  | { status: "ready"; token: string };

const VERIFYING: Check = { status: "verifying" };
const INTERACTIVE: Check = { status: "interactive" };
const FAILED: Check = { status: "failed" };

const WAITING_TEXT = {
  verifying: "Verificando…",
  interactive: "Completá la verificación",
  failed: "No pudimos cargar la verificación. Recargá la página.",
};

// Turnstile (Managed mode) for a form. `widget` goes inside the form: it renders the challenge and a hidden
// `captchaToken` input. `ready` says whether a token exists, and `label` swaps the submit text for the
// state of the check until then, so the user never thinks the wait is their fault.
// A token works once: whenever the form action returns (`state` changes), the widget asks for a new one.
export function useCaptcha(state: unknown, className = "") {
  const instance = useRef<TurnstileInstance>(null);
  const [check, setCheck] = useState<Check>(VERIFYING);
  const [checkedFor, setCheckedFor] = useState(state);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  // The token was spent by the submit that produced this state. It is dropped while rendering, not in an effect,
  // and the pass that notices already reads VERIFYING, so no render has the button enabled with a spent token.
  const stale = checkedFor !== state;
  if (stale) {
    setCheckedFor(state);
    setCheck(VERIFYING);
  }
  const current = stale ? VERIFYING : check;

  const lastState = useRef(state);
  useEffect(() => {
    if (lastState.current === state) return;
    lastState.current = state;
    instance.current?.reset();
  }, [state]);

  // Not a throw: the forms are prerendered at build time, when the variable may be absent. A missing key
  // must not look like an endless "Verificando…", so the user gets the failure text and the console the cause.
  useEffect(() => {
    if (!siteKey) {
      console.error(
        "NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set (see .env.example): the captcha cannot load.",
      );
    }
  }, [siteKey]);

  const status = siteKey ? current.status : "failed";

  // Managed with interaction-only appearance: the widget is visible only when the visitor must act. Until then
  // the wrapper is taken out of the layout (no space, no flex or grid gap); `className` places it once visible.
  const widget = siteKey && (
    <>
      <input type="hidden" name="captchaToken" value={current.token ?? ""} />
      <div className={current.status === "interactive" ? className : "sr-only"}>
        <Turnstile
          ref={instance}
          siteKey={siteKey}
          options={{
            language: "es",
            theme: "light",
            size: "flexible",
            refreshExpired: "auto",
            appearance: "interaction-only",
            responseField: false,
          }}
          scriptOptions={{ onError: () => setCheck(FAILED) }}
          onSuccess={(token) => setCheck({ status: "ready", token })}
          onBeforeInteractive={() => setCheck(INTERACTIVE)}
          onExpire={() => setCheck(VERIFYING)}
          onError={() => setCheck(FAILED)}
        />
      </div>
    </>
  );

  return {
    widget,
    ready: status === "ready",
    label: (text: string) => (status === "ready" ? text : WAITING_TEXT[status]),
  };
}
