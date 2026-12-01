import { useState } from "react";
import type { FormEvent } from "react";
import Icon from "@/components/base/Icon";
import type { AdminMember } from "@/lib/adminApi";
import { Card, inputClass, labelClass, primaryButton } from "@/pages/admin/components/ui";

function PasswordField({ id, label, value, onChange, autoComplete }: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label htmlFor={id} className="block">
      <span className={labelClass}>{label}</span>
      <span className="relative block">
        <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value}
          onChange={(e) => onChange(e.target.value)} className={`${inputClass} pr-11`} />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-2 top-1/2 mt-[3px] flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-foreground-600 hover:text-foreground-950">
          <Icon name={show ? "ri-eye-off-line" : "ri-eye-line"} className="text-base" />
        </button>
      </span>
    </label>
  );
}

export default function TeamPanel({ admins, me, onChangePassword }: {
  admins: AdminMember[];
  me: string;
  onChangePassword: (current: string, next: string) => Promise<void>;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setDone(false);
    if (next.length < 8) return setError("Use at least 8 characters.");
    if (next !== again) return setError("The two new passwords don't match.");
    setBusy(true);
    try {
      await onChangePassword(current, next);
      setCurrent(""); setNext(""); setAgain("");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't change the password. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
      <Card title="Who can sign in">
        <ul className="divide-y divide-white/[0.08]">
          {admins.map((a) => (
            <li key={a.email} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-500/[0.14] font-display text-[13px] text-primary-500">
                {(a.name || a.email).charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] text-foreground-950">{a.name || "No display name"}{a.email.toLowerCase() === me.toLowerCase() && <span className="ml-2 text-[11px] text-primary-500">you</span>}</p>
                <p className="truncate text-[12px] text-foreground-600">{a.email}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <div id="password">
        <Card title="Change your password">
          <form onSubmit={submit} className="space-y-3.5">
            <input type="email" autoComplete="username" value={me} readOnly hidden />
            <PasswordField id="pw-current" label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
            <PasswordField id="pw-next" label="New password" value={next} onChange={setNext} autoComplete="new-password" />
            <PasswordField id="pw-again" label="New password again" value={again} onChange={setAgain} autoComplete="new-password" />
            {error && <p role="alert" className="text-[12.5px] text-rose-400">{error}</p>}
            {done && (
              <p role="status" className="flex items-center gap-2 text-[12.5px] text-primary-500">
                <Icon name="ri-checkbox-circle-line" className="text-sm" />Password changed. Use it next time you sign in.
              </p>
            )}
            <button type="submit" disabled={busy || !current || !next || !again} className={primaryButton}>
              {busy ? "Saving…" : "Change password"}
            </button>
          </form>
          <p className="mt-3 text-[11.5px] leading-relaxed text-foreground-500">Only changes your own password. At least 8 characters.</p>
        </Card>
      </div>
    </div>
  );
}
