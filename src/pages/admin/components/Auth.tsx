import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Icon from "@/components/base/Icon";
import {
  isAdmin,
  needsSignInCode,
  rememberDevice,
  sendPasswordReset,
  sendSignInCode,
  setPassword,
  signIn,
  signOut,
  verifySignInCode,
} from "@/lib/adminApi";
import type { AdminSession } from "@/lib/adminApi";

const inputClass =
  "mt-2 w-full box-border rounded-[10px] border border-white/[0.12] bg-background-100 px-3.5 py-3 text-sm text-foreground-950 placeholder:text-foreground-500 focus:border-primary-500 focus:outline-none";
const submitClass =
  "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-pill bg-primary-500 px-5 py-3.5 font-display text-[12px] uppercase tracking-[0.12em] text-background-50 transition-colors hover:bg-primary-400 disabled:cursor-not-allowed disabled:opacity-50";
const linkClass = "cursor-pointer text-[12px] text-primary-500 underline-offset-4 hover:underline";
const labelClass = "block text-[11px] uppercase tracking-[0.14em] text-foreground-600";

const REMEMBER_KEY = "nfh-admin-email";

/* ------------------------------------------------------------------ *
 * Live password checks, shared with Team and password
 * ------------------------------------------------------------------ */

export function passwordChecks(password: string, email = "") {
  const local = email.split("@")[0].toLowerCase();
  const lower = password.toLowerCase();
  return [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "letters and numbers", ok: /[a-z]/i.test(password) && /\d/.test(password) },
    { label: "not your email or name", ok: password.length > 0 && !(local.length >= 3 && lower.includes(local)) && !/password|nileflow|123456|qwerty/.test(lower) },
  ];
}

/** 0–4: how hard the password is to guess (length + variety), for the bar. */
export function passwordScore(password: string, email = "") {
  if (!password) return 0;
  const checks = passwordChecks(password, email);
  if (!checks[0].ok || !checks[2].ok) return 1;
  let score = 1;
  if (checks[1].ok) score += 1;
  if (password.length >= 12) score += 1;
  if (/[^a-z0-9]/i.test(password) && /[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  return Math.min(score, 4);
}

export const passwordOk = (password: string, email = "") => passwordChecks(password, email).every((c) => c.ok);

export function PasswordStrength({ password, email = "", again }: { password: string; email?: string; again?: string }) {
  const score = passwordScore(password, email);
  const words = ["", "Too weak", "Okay", "Good", "Strong"];
  const tone = score <= 1 ? "bg-rose-400" : score === 2 ? "bg-amber-400" : "bg-primary-500";
  const checks = passwordChecks(password, email);
  if (again !== undefined) checks.push({ label: "both match", ok: again.length > 0 && again === password });
  return (
    <div aria-live="polite">
      <div className="mt-2 flex items-center gap-2">
        <span className="flex h-1.5 flex-1 gap-1">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className={`flex-1 rounded-full ${n <= score ? tone : "bg-white/[0.08]"}`} />
          ))}
        </span>
        <span className="w-14 text-right text-[11px] text-foreground-600">{words[score]}</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {checks.map((c) => (
          <li key={c.label} className={`flex items-center gap-1 text-[11.5px] ${c.ok ? "text-primary-500" : "text-foreground-500"}`}>
            <Icon name={c.ok ? "ri-check-line" : "ri-close-line"} className="text-xs" />
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PasswordInput({ id, value, onChange, autoComplete, autoFocus, icon = true, className = inputClass }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
  icon?: boolean;
  className?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      {icon && <Icon name="ri-lock-line" className="pointer-events-none absolute left-3.5 top-1/2 mt-1 -translate-y-1/2 text-sm text-foreground-500" />}
      <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} autoFocus={autoFocus} value={value}
        onChange={(e) => onChange(e.target.value)} className={`${className} ${icon ? "pl-10" : ""} pr-11`} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 mt-1 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-foreground-600 hover:text-foreground-950">
        <Icon name={show ? "ri-eye-off-line" : "ri-eye-line"} className="text-base" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Screen shell: studio photo + form column
 * ------------------------------------------------------------------ */

function Shell({ eyebrow, title, accent, intro, children }: { eyebrow: string; title: string; accent: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background-50 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="relative h-[220px] overflow-hidden sm:h-[280px] lg:sticky lg:top-0 lg:h-screen">
        <img src="/images/guitar-1600.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_45%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-background-50 via-background-50/40 to-background-50/10 lg:bg-gradient-to-r lg:from-background-50/10 lg:via-background-50/30 lg:to-background-50" />
        <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2.5 p-5 lg:p-8">
          <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-[10px]" />
          <span className="font-heading text-[14px] font-semibold text-foreground-950">Nile Flow House</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 hidden h-64 bg-gradient-to-t from-background-50/95 to-transparent lg:block" />
        <div className="absolute inset-x-0 top-0 hidden h-28 bg-gradient-to-b from-background-50/70 to-transparent lg:block" />
        <div className="absolute inset-x-0 bottom-0 hidden p-8 lg:block">
          <p className="text-[11px] uppercase tracking-[0.2em] text-primary-500">Zurich · Recording studio</p>
          <p className="mt-3 max-w-[380px] text-[15px] leading-relaxed text-foreground-800">
            Bookings, holds, quotes and money in one place. Everything the website takes in lands here.
          </p>
        </div>
      </div>
      <div className="flex items-start justify-center px-5 pb-12 pt-2 sm:px-8 lg:min-h-screen lg:items-center lg:py-12">
        <div className="w-full max-w-[400px]">
          <p className="text-[11px] uppercase tracking-[0.2em] text-primary-500">{eyebrow}</p>
          <h1 className="headline mt-2 text-[clamp(2rem,4.4vw,2.8rem)] text-foreground-950">
            {title} <em>{accent}</em>
          </h1>
          <div className="mt-3 text-[13.5px] leading-relaxed text-foreground-700">{intro}</div>
          {children}
          <a href="/" className="mt-8 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.14em] text-foreground-600 transition-colors hover:text-primary-500">
            <Icon name="ri-arrow-left-line" className="text-sm" />
            Back to the site
          </a>
        </div>
      </div>
    </div>
  );
}

const Alert = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-[10px] bg-rose-400/[0.08] px-3 py-2.5 text-[13px] text-rose-300">{children}</p>
);
const Note = ({ children }: { children: ReactNode }) => (
  <p role="status" className="flex items-start gap-2 rounded-[10px] bg-primary-500/[0.08] px-3 py-2.5 text-[13px] text-primary-200">
    <Icon name="ri-mail-check-line" className="mt-0.5 text-sm text-primary-500" />
    <span>{children}</span>
  </p>
);
const Spinner = ({ label }: { label: string }) => (
  <>
    <Icon name="ri-loader-4-line" className="animate-spin text-sm" />
    {label}
  </>
);

/* ------------------------------------------------------------------ *
 * Sign in: password, then (owners on a new device) an email code
 * ------------------------------------------------------------------ */

export function Login({ onSignedIn, notice }: { onSignedIn: (s: AdminSession) => void; notice?: string }) {
  const [step, setStep] = useState<"password" | "code" | "forgot" | "sent">("password");
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [password, setPasswordValue] = useState("");
  const [code, setCode] = useState("");
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState(notice ?? "");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const greeting = hour < 5 ? "Late session?" : hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";

  const enter = async (session: AdminSession) => {
    if (!(await isAdmin(session))) {
      await signOut(session);
      throw new Error("This account doesn't have admin access.");
    }
    try {
      localStorage.setItem(REMEMBER_KEY, email.trim());
    } catch {
      /* private mode: nothing to remember */
    }
    onSignedIn(session);
  };

  const run = (fn: () => Promise<void>) => async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = run(async () => {
    let session: AdminSession;
    try {
      session = await signIn(email.trim(), password);
    } catch {
      throw new Error("That email and password don't match. Check for typos and try again.");
    }
    if (await needsSignInCode(session)) {
      await sendSignInCode(email.trim());
      setInfo(`We emailed a 6-digit code to ${email.trim()}.`);
      setCode("");
      setStep("code");
      return;
    }
    await enter(session);
  });

  const submitCode = run(async () => {
    const session = await verifySignInCode(email.trim(), code.replace(/\D/g, ""));
    rememberDevice(session, keep);
    await enter(session);
  });

  const resend = run(async () => {
    await sendSignInCode(email.trim());
    setInfo("New code sent. Use the newest email.");
  });

  const submitForgot = run(async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) throw new Error("Type the email you sign in with.");
    await sendPasswordReset(email.trim());
    setStep("sent");
  });

  if (step === "code") {
    return (
      <Shell eyebrow="One more step" title="Check your" accent="email." intro="Owners confirm each new phone or laptop with a code, because they can see money and change the team.">
        <form onSubmit={submitCode} className="mt-8 space-y-4" noValidate>
          {info && <Note>{info} It can take a minute. Or tap the link in that email.</Note>}
          <div>
            <label htmlFor="admin-code" className={labelClass}>6-digit code</label>
            <input id="admin-code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={8} value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} placeholder="123456"
              className={`${inputClass} text-center font-display text-[22px] tracking-[0.4em]`} />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-foreground-800">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-4 w-4 accent-[#5EC4B6]" />
            Keep this device signed in for 30 days
          </label>
          {error && <Alert>{error}</Alert>}
          <button type="submit" disabled={busy || code.replace(/\D/g, "").length < 6} className={submitClass}>
            {busy ? <Spinner label="Checking…" /> : <>Confirm and sign in<Icon name="ri-arrow-right-line" className="text-sm" /></>}
          </button>
        </form>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
          <button type="button" onClick={() => resend()} disabled={busy} className={linkClass}>Send a new code</button>
          <button type="button" onClick={() => { setStep("password"); setError(""); }} className={linkClass}>Use another account</button>
        </div>
      </Shell>
    );
  }

  if (step === "forgot" || step === "sent") {
    return (
      <Shell eyebrow="Forgot your password?" title="Reset" accent="it." intro="We'll email you a link. It opens this page so you can pick a new password.">
        {step === "sent" ? (
          <div className="mt-8 space-y-4">
            <Note>If {email.trim()} has admin access, the link is on its way. Check spam too. The link works once and expires after an hour.</Note>
            <button type="button" onClick={() => setStep("password")} className={submitClass}>Back to sign in</button>
          </div>
        ) : (
          <form onSubmit={submitForgot} className="mt-8 space-y-4" noValidate>
            <div>
              <label htmlFor="reset-email" className={labelClass}>Email</label>
              <input id="reset-email" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" className={inputClass} />
            </div>
            {error && <Alert>{error}</Alert>}
            <button type="submit" disabled={busy || !email} className={submitClass}>
              {busy ? <Spinner label="Sending…" /> : <>Email me a reset link<Icon name="ri-send-plane-line" className="text-sm" /></>}
            </button>
            <button type="button" onClick={() => { setStep("password"); setError(""); }} className={linkClass}>Back to sign in</button>
          </form>
        )}
      </Shell>
    );
  }

  return (
    <Shell eyebrow={greeting} title="Studio" accent="admin." intro="Sign in to run the room. Team members only.">
      <form onSubmit={submitPassword} className="mt-8 space-y-4" noValidate>
        <div>
          <label htmlFor="admin-email" className={labelClass}>Email</label>
          <div className="relative">
            <Icon name="ri-mail-line" className="pointer-events-none absolute left-3.5 top-1/2 mt-1 -translate-y-1/2 text-sm text-foreground-500" />
            <input id="admin-email" type="email" autoComplete="username" placeholder="you@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)} className={`${inputClass} pl-10`} />
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="admin-password" className={labelClass}>Password</label>
            <button type="button" onClick={() => { setStep("forgot"); setError(""); }} className="cursor-pointer text-[11.5px] text-primary-500 hover:underline">
              Forgot password?
            </button>
          </div>
          <PasswordInput id="admin-password" value={password} onChange={setPasswordValue} autoComplete="current-password" autoFocus={Boolean(email)} />
        </div>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy || !email || !password} className={submitClass}>
          {busy ? <Spinner label="Signing in…" /> : <>Sign in<Icon name="ri-arrow-right-line" className="text-sm" /></>}
        </button>
      </form>
      <p className="mt-5 text-[12px] leading-relaxed text-foreground-500">Need access? Ask a studio owner to invite you.</p>
    </Shell>
  );
}

/* ------------------------------------------------------------------ *
 * After a reset or invite link: pick a password
 * ------------------------------------------------------------------ */

export function SetPasswordScreen({ session, invited, onDone }: { session: AdminSession; invited: boolean; onDone: () => void }) {
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ok = passwordOk(next, session.email) && next === again;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await setPassword(session, next);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell eyebrow={invited ? "Welcome to the team" : "Reset your password"} title={invited ? "Pick a" : "New"} accent="password."
      intro={<>For <span className="text-foreground-950">{session.email}</span>. You'll use it with this email to sign in.</>}>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <input type="email" autoComplete="username" value={session.email} readOnly hidden />
        <div>
          <label htmlFor="new-password" className={labelClass}>New password</label>
          <PasswordInput id="new-password" value={next} onChange={setNext} autoComplete="new-password" autoFocus />
          <PasswordStrength password={next} email={session.email} />
        </div>
        <div>
          <label htmlFor="new-password-again" className={labelClass}>Type it again</label>
          <PasswordInput id="new-password-again" value={again} onChange={setAgain} autoComplete="new-password" />
          {again.length > 0 && again !== next && <p className="mt-1.5 text-[11.5px] text-rose-300">The two passwords don't match yet.</p>}
        </div>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy || !ok} className={submitClass}>
          {busy ? <Spinner label="Saving…" /> : <>Save and open the admin<Icon name="ri-arrow-right-line" className="text-sm" /></>}
        </button>
      </form>
    </Shell>
  );
}
