"use client";

import Script from "next/script";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  premiumInput,
  premiumPrimaryCta,
} from "@/components/ui/premium";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import {
  submitAuthCredentials,
} from "@/modules/auth/services/authCredentials";
import {
  getNewPasswordLengthMessage,
  isNewPasswordAllowed,
} from "@/modules/auth/services/passwordPolicy";

const CAPTCHA_REQUIRED_MESSAGE = {
  login: "Please complete the security check before logging in.",
  signup: "Please complete the security check before creating an account.",
} as const;
const CAPTCHA_LOAD_FAILURE_MESSAGE =
  "Security check could not load. Check your connection or browser settings, then reload this page.";
const CAPTCHA_WIDGET_FAILURE_MESSAGE =
  "Security check failed. Reload this page to try again.";
const CAPTCHA_EXPIRED_MESSAGE =
  "Security check expired. Complete it again to continue.";
const CAPTCHA_CONSUMED_MESSAGE =
  "Security check was used. Complete a new challenge before retrying.";

const CAPTCHA_CALLBACKS = {
  login: {
    success: "skillmintLoginTurnstileSuccess",
    expired: "skillmintLoginTurnstileExpired",
    error: "skillmintLoginTurnstileError",
    tokenEvent: "skillmint-login-turnstile",
    expiredEvent: "skillmint-login-turnstile-expired",
    errorEvent: "skillmint-login-turnstile-error",
  },
  signup: {
    success: "skillmintSignupTurnstileSuccess",
    expired: "skillmintSignupTurnstileExpired",
    error: "skillmintSignupTurnstileError",
    tokenEvent: "skillmint-signup-turnstile",
    expiredEvent: "skillmint-signup-turnstile-expired",
    errorEvent: "skillmint-signup-turnstile-error",
  },
} as const;

type AuthFormProps =
  | { mode: "login" }
  | {
      mode: "signup";
      publicSignupEnabled: boolean;
      emailRedirectTo: string | null;
    };

export default function AuthForm(props: AuthFormProps) {
  const { mode } = props;
  const router = useRouter();
  const configStatus = useMemo(() => getSupabaseConfigStatus(), []);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const captchaCallbacks = CAPTCHA_CALLBACKS[mode];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaFailureMessage, setCaptchaFailureMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const handleToken = (event: Event) => {
      const token = (event as CustomEvent<string>).detail ?? "";
      setCaptchaToken(token);
      if (token) setCaptchaFailureMessage("");
    };
    const handleExpired = () => {
      setCaptchaToken("");
      setCaptchaFailureMessage(CAPTCHA_EXPIRED_MESSAGE);
    };
    const handleWidgetError = () => {
      setCaptchaToken("");
      setCaptchaFailureMessage(CAPTCHA_WIDGET_FAILURE_MESSAGE);
    };

    window.addEventListener(captchaCallbacks.tokenEvent, handleToken);
    window.addEventListener(captchaCallbacks.expiredEvent, handleExpired);
    window.addEventListener(
      captchaCallbacks.errorEvent,
      handleWidgetError,
    );
    return () => {
      window.removeEventListener(captchaCallbacks.tokenEvent, handleToken);
      window.removeEventListener(captchaCallbacks.expiredEvent, handleExpired);
      window.removeEventListener(
        captchaCallbacks.errorEvent,
        handleWidgetError,
      );
    };
  }, [captchaCallbacks]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      mode === "signup" &&
      props.publicSignupEnabled !== true
    ) {
      setError("Account creation is currently closed.");
      setMessage("");
      return;
    }

    const validationError = getValidationError(email, password, mode);

    if (validationError) {
      setError(validationError);
      setMessage("");
      return;
    }

    if (turnstileSiteKey && !captchaToken) {
      setError(CAPTCHA_REQUIRED_MESSAGE[mode]);
      setMessage("");
      return;
    }

    const supabase = createSupabaseBrowserClient();

    if (!configStatus.isConfigured || !supabase) {
      setError(configStatus.message);
      setMessage("");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setMessage("");

    const result = await submitAuthCredentials(
      supabase,
      mode === "login"
        ? {
            mode,
            email,
            password,
            captchaToken: captchaToken || undefined,
          }
        : {
            mode,
            email,
            password,
            publicSignupEnabled: props.publicSignupEnabled,
            emailRedirectTo: props.emailRedirectTo,
            captchaToken: captchaToken || undefined,
          },
    );

    try {
      if (result.status === "signup_disabled") {
        setError("Account creation is currently closed.");
        return;
      }

      if (result.status === "failure") {
        if (turnstileSiteKey) {
          setCaptchaFailureMessage(CAPTCHA_CONSUMED_MESSAGE);
        }
        setError(
          mode === "login"
            ? "Login could not be completed. Please try again."
            : "Account creation could not be completed. Please try again.",
        );
        return;
      }

      if (mode === "login") {
        router.push("/auth/persona");
        router.refresh();
        return;
      }

      if (result.sessionCreated) {
        router.push("/auth/persona");
        router.refresh();
        return;
      }

      setMessage(
        "Account created. Check your email if confirmation is required, then use Data & privacy to import any anonymous browser workspace.",
      );
    } finally {
      if (turnstileSiteKey) {
        setCaptchaToken("");
        try {
          (
            window as Window & { turnstile?: { reset: () => void } }
          ).turnstile?.reset();
        } catch {
          // Never reuse a consumed token when the widget cannot reset.
        }
      }
      setIsSubmitting(false);
    }
  }

  if (
    mode === "signup" &&
    props.publicSignupEnabled !== true
  ) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
        <h2 className="text-xl font-bold text-slate-950">
          Account creation is currently closed
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-600">
          Existing users can continue to log in.
        </p>
      </section>
    );
  }

  if (!configStatus.isConfigured) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <h2 className="text-xl font-bold">
          Account sync is unavailable
        </h2>

        <p className="mt-3 text-sm leading-6">
          {configStatus.message}
        </p>

        <div className="mt-4 rounded-2xl border border-amber-200 bg-white p-4 text-sm">
          <p className="font-semibold">
            Missing environment values
          </p>

          <ul className="mt-2 space-y-1">
            {configStatus.missingEnvVars.map((envVarName) => (
              <li key={envVarName}>
                {envVarName}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  return (
    <>
      {turnstileSiteKey ? (
        <>
          <Script id={`skillmint-${mode}-turnstile-callbacks`} strategy="afterInteractive">
            {`window.${captchaCallbacks.success} = function(token) { window.dispatchEvent(new CustomEvent('${captchaCallbacks.tokenEvent}', { detail: token })); }; window.${captchaCallbacks.expired} = function() { window.dispatchEvent(new CustomEvent('${captchaCallbacks.expiredEvent}')); }; window.${captchaCallbacks.error} = function() { window.dispatchEvent(new CustomEvent('${captchaCallbacks.errorEvent}')); };`}
          </Script>
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js"
            strategy="afterInteractive"
            onError={() => {
              setCaptchaToken("");
              setCaptchaFailureMessage(CAPTCHA_LOAD_FAILURE_MESSAGE);
            }}
          />
        </>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)] sm:p-6"
      >
        <div>
          <label
            htmlFor="email"
            className="text-sm font-semibold text-slate-700"
          >
            Email
          </label>

          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`mt-2 ${premiumInput}`}
            placeholder="you@example.com"
          />
        </div>

        <div className="mt-4">
          <label
            htmlFor="password"
            className="text-sm font-semibold text-slate-700"
          >
            Password
          </label>

          <input
            id="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={`mt-2 ${premiumInput}`}
            placeholder="Enter your password"
          />
        </div>

        {turnstileSiteKey ? (
          <div className="-mx-8 mt-4 flex justify-center sm:mx-0" aria-label="Security check">
            <div
              className="cf-turnstile"
              data-sitekey={turnstileSiteKey}
              data-size="flexible"
              data-callback={captchaCallbacks.success}
              data-expired-callback={captchaCallbacks.expired}
              data-error-callback={captchaCallbacks.error}
            />
          </div>
        ) : null}

        <div role="alert" aria-atomic="true">
          {captchaFailureMessage ? (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-800">
              {captchaFailureMessage}
            </p>
          ) : null}
          {error ? (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-800">
              {error}
            </p>
          ) : null}
        </div>

        {message && (
          <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-800">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || Boolean(turnstileSiteKey && !captchaToken)}
          className={`${premiumPrimaryCta} mt-5 w-full`}
        >
          {isSubmitting ? "Please wait..." : getSubmitLabel(mode)}
        </button>
      </form>
    </>
  );
}

function getValidationError(
  email: string,
  password: string,
  mode: AuthFormProps["mode"],
): string {
  if (!email.trim()) {
    return "Email is required.";
  }

  if (!password) {
    return "Password is required.";
  }

  if (mode === "signup" && !isNewPasswordAllowed(password)) {
    return getNewPasswordLengthMessage();
  }

  return "";
}

function getSubmitLabel(mode: AuthFormProps["mode"]): string {
  return mode === "login" ? "Log in" : "Create account";
}
