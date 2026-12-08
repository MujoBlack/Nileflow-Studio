import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Icon from "@/components/base/Icon";
import type { ActivityEntry, AdminMember, ProfilePatch } from "@/lib/adminApi";
import { PasswordInput, PasswordStrength, passwordOk } from "@/pages/admin/components/Auth";
import { Card, Pill, ghostButton, inputClass, labelClass, primaryButton } from "@/pages/admin/components/ui";

export const COLORS = ["#5EC4B6", "#c39bf0", "#f2c14e", "#ef7a6c", "#7fb2ff", "#9be38a", "#f59fc4", "#e8e5dc"];
const DEFAULT_COLOR = "#f2c14e";

type Me = { name: string; email: string; color: string; phone: string; role: string };

const Avatar = ({ name, color, size = 36 }: { name: string; color: string; size?: number }) => (
  <span className="flex shrink-0 items-center justify-center rounded-full font-display text-background-50"
    style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}>
    {name.charAt(0).toUpperCase()}
  </span>
);

function Toggle({ on, onChange, label, note, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; note: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
      className="flex w-full cursor-pointer items-center gap-3 py-3 text-left disabled:cursor-not-allowed disabled:opacity-50">
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] text-foreground-950">{label}</span>
        <span className="block text-[11.5px] text-foreground-600">{note}</span>
      </span>
      <span className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors ${on ? "bg-primary-500" : "bg-white/[0.14]"}`}>
        <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-background-50 transition-all ${on ? "left-[19px]" : "left-[3px]"}`} />
      </span>
    </button>
  );
}

const ACTION_ICON: Record<string, string> = {
  added: "ri-calendar-event-line",
  moved: "ri-time-line",
  cancelled: "ri-close-line",
  no_show: "ri-user-unfollow-line",
  paid: "ri-wallet-3-line",
  removed: "ri-close-line",
  note: "ri-sticky-note-line",
  banned: "ri-forbid-line",
  unbanned: "ri-check-line",
  quote: "ri-mail-line",
  team: "ri-user-add-line",
};

function when(iso: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(d);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
  const yesterday = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date(Date.now() - 86_400_000));
  const label = day === today ? "Today" : day === yesterday ? "Yesterday"
    : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Zurich" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
  return { label, time };
}

export default function TeamPanel({ admins, me, onChangePassword, onSaveProfile, loadActivity, onInvite }: {
  admins: AdminMember[];
  me: Me;
  onChangePassword: (current: string, next: string) => Promise<void>;
  onSaveProfile: (patch: ProfilePatch) => Promise<void>;
  loadActivity: () => Promise<ActivityEntry[]>;
  onInvite: (input: { email: string; name: string; role: "owner" | "admin" }) => Promise<{ emailed: boolean }>;
}) {
  // profiles, roles, activity and invites need the team SQL (20261205120000) in Supabase
  const ready = admins.some((a) => a.role !== undefined);
  const self = admins.find((a) => a.email.toLowerCase() === me.email.toLowerCase());
  const owner = me.role === "owner";
  const colorOf = (a: AdminMember) => a.color || DEFAULT_COLOR;

  return (
    <div className="space-y-5">
      {!ready && (
        <div className="flex items-start gap-3 rounded-card border border-amber-400/25 bg-amber-400/[0.05] p-4 text-[13px] text-foreground-800">
          <Icon name="ri-information-line" className="mt-0.5 text-base text-amber-300" />
          <span>Profiles, the activity log, email settings and invites switch on once the team SQL has run in Supabase. Password changes work already.</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
          <ProfileCard me={me} ready={ready} onSave={onSaveProfile} />
          <PasswordCard email={me.email} onChangePassword={onChangePassword} />
          <Card title="Emails I get">
            <div className="divide-y divide-white/[0.06]">
              <Toggle on={Boolean(self?.notify_bookings)} disabled={!ready} onChange={(v) => onSaveProfile({ notify_bookings: v })}
                label="New bookings" note={`A copy of each website booking to ${me.email}`} />
              <Toggle on={self?.notify_team !== false} disabled={!ready} onChange={(v) => onSaveProfile({ notify_team: v })}
                label="Holds and bookings by the team" note="When another admin holds the studio, adds a booking or frees a time" />
              <Toggle on={Boolean(self?.notify_quotes)} disabled={!ready} onChange={(v) => onSaveProfile({ notify_quotes: v })}
                label="Quote requests" note="When someone asks about a project" />
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-foreground-500">The studio inbox always gets every website booking and request. These are extra emails just for you.</p>
          </Card>
          <Card title="Sign-in security">
            <div className="flex items-start gap-3">
              <Icon name="ri-shield-check-line" className="mt-0.5 text-lg text-primary-500" />
              <div className="text-[13px] leading-relaxed text-foreground-800">
                {owner ? (
                  <>You're an <b className="text-foreground-950">owner</b>, so a new phone or laptop needs a 6-digit code from your email after the password. A device you ticked "keep signed in" on stays in for 30 days, until you sign out there.</>
                ) : (
                  <>Owners confirm new devices with a code from their email. You sign in with your password. Forgot it? Use "Forgot password?" on the sign-in page.</>
                )}
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Who can sign in">
            <ul className="divide-y divide-white/[0.08]">
              {admins.map((a) => {
                const you = a.email.toLowerCase() === me.email.toLowerCase();
                return (
                  <li key={a.email} className="flex items-center gap-3 py-3">
                    <Avatar name={a.name || a.email} color={colorOf(a)} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 text-[13.5px] text-foreground-950">
                        {a.name || "No display name"}
                        {you && <span className="text-[11px] text-primary-500">you</span>}
                        {a.role === "owner" && <Pill tone="teal">Owner</Pill>}
                      </p>
                      <p className="truncate text-[12px] text-foreground-600">{a.email}</p>
                    </div>
                    {a.phone && !you && (
                      <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${a.name || a.email}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] text-foreground-700 hover:text-primary-500">
                        <Icon name="ri-phone-line" className="text-sm" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            {owner && ready ? (
              <InviteForm onInvite={onInvite} />
            ) : (
              <p className="mt-3 text-[11.5px] text-foreground-500">{ready ? "Only owners can invite people." : ""}</p>
            )}
          </Card>
          {ready && <ActivityCard load={loadActivity} />}
        </div>
      </div>
    </div>
  );
}

function ProfileCard({ me, ready, onSave }: { me: Me; ready: boolean; onSave: (patch: ProfilePatch) => Promise<void> }) {
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [color, setColor] = useState(me.color);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const dirty = name.trim() !== me.name || phone.trim() !== me.phone || color !== me.color;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      await onSave({ name: name.trim() || null, phone: phone.trim() || null, color });
      setMsg("Saved.");
    } catch {
      setMsg("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="My profile">
      <form onSubmit={save} className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar name={name || me.email} color={color} size={48} />
          <div className="min-w-0">
            <p className="truncate font-display text-[18px] uppercase leading-none text-foreground-950">{name || "Your name"}</p>
            <p className="mt-1 truncate text-[12px] text-foreground-600">{me.role === "owner" ? "Owner" : "Admin"} · {me.email}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Display name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} disabled={!ready} maxLength={40} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Phone</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!ready} placeholder="+41 79 …" className={inputClass} />
          </label>
        </div>
        <div>
          <span className={labelClass}>Hold colour</span>
          <div className="mt-2 flex flex-wrap gap-2.5">
            {COLORS.map((c) => (
              <button key={c} type="button" disabled={!ready} onClick={() => setColor(c)} aria-label={`Colour ${c}`} aria-pressed={color === c}
                className="h-8 w-8 cursor-pointer rounded-full disabled:cursor-not-allowed"
                style={{ background: c, outline: color === c ? "2px solid #f3f2ef" : "none", outlineOffset: 2 }} />
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-foreground-500">Your holds use this colour on the calendar. Your phone shows on your holds so the team can call you.</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={!ready || busy || !dirty} className={primaryButton}>{busy ? "Saving…" : "Save profile"}</button>
          {msg && <span role="status" className="text-[12px] text-primary-500">{msg}</span>}
        </div>
      </form>
    </Card>
  );
}

function PasswordCard({ email, onChangePassword }: { email: string; onChangePassword: (current: string, next: string) => Promise<void> }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const ok = Boolean(current) && passwordOk(next, email) && next === again;
  const field = `${inputClass} mt-1.5`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    setError("");
    setDone(false);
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
    <div id="password">
      <Card title="Change your password">
        <form onSubmit={submit} className="space-y-3.5">
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <label className="block">
            <span className={labelClass}>Current password</span>
            <PasswordInput id="pw-current" value={current} onChange={setCurrent} autoComplete="current-password" icon={false} className={field} />
          </label>
          <div>
            <label htmlFor="pw-next" className={labelClass}>New password</label>
            <PasswordInput id="pw-next" value={next} onChange={(v) => { setNext(v); setDone(false); }} autoComplete="new-password" icon={false} className={field} />
            {next && <PasswordStrength password={next} email={email} again={again} />}
          </div>
          <label className="block">
            <span className={labelClass}>New password again</span>
            <PasswordInput id="pw-again" value={again} onChange={setAgain} autoComplete="new-password" icon={false} className={field} />
          </label>
          {error && <p role="alert" className="text-[12.5px] text-rose-400">{error}</p>}
          {done && (
            <p role="status" className="flex items-center gap-2 text-[12.5px] text-primary-500">
              <Icon name="ri-checkbox-circle-line" className="text-sm" />Password changed. Use it next time you sign in.
            </p>
          )}
          <button type="submit" disabled={busy || !ok} className={primaryButton}>{busy ? "Saving…" : "Change password"}</button>
        </form>
      </Card>
    </div>
  );
}

function InviteForm({ onInvite }: { onInvite: (input: { email: string; name: string; role: "owner" | "admin" }) => Promise<{ emailed: boolean }> }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"owner" | "admin">("admin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await onInvite({ email: email.trim(), name: name.trim(), role });
      setDone(res.emailed
        ? `Invite sent to ${email.trim()}. The email link lets them pick a password.`
        : `${email.trim()} can sign in now, but the email didn't go out. Ask them to use "Forgot password?".`);
      setEmail(""); setName(""); setRole("admin"); setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the invite.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <div className="mt-3 space-y-2">
        {done && <p role="status" className="text-[12.5px] text-primary-500">{done}</p>}
        <button type="button" onClick={() => { setOpen(true); setDone(""); }} className={ghostButton}>
          <Icon name="ri-user-add-line" className="text-sm" />Invite someone
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-[12px] border border-white/[0.08] bg-background-50 p-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>Email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tee J" className={inputClass} />
        </label>
      </div>
      <div role="radiogroup" aria-label="Role" className="grid grid-cols-2 gap-2">
        {([["admin", "Admin", "Bookings, holds, quotes"], ["owner", "Owner", "Also invites people, needs email code"]] as const).map(([id, label, note]) => (
          <button key={id} type="button" role="radio" aria-checked={role === id} onClick={() => setRole(id)}
            className={`cursor-pointer rounded-[10px] border px-3 py-2.5 text-left ${role === id ? "border-primary-500 bg-primary-500/[0.08]" : "border-white/[0.1]"}`}>
            <span className="block text-[13px] text-foreground-950">{label}</span>
            <span className="block text-[11px] text-foreground-600">{note}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-[12.5px] text-rose-400">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())} className={primaryButton}>
          {busy ? "Sending…" : "Send invite"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={ghostButton}>Cancel</button>
      </div>
    </form>
  );
}

function ActivityCard({ load }: { load: () => Promise<ActivityEntry[]> }) {
  const [rows, setRows] = useState<ActivityEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [who, setWho] = useState("all");
  // load once when the section opens (the page passes a new function on every render)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load().then(setRows).catch(() => setFailed(true)); }, []);

  const people = Array.from(new Set((rows ?? []).map((r) => r.actor)));
  const shown = (rows ?? []).filter((r) => who === "all" || r.actor === who);
  let lastLabel = "";

  return (
    <Card title="Activity" action={<Icon name="ri-history-line" className="text-base text-foreground-500" />}>
      {people.length > 1 && (
        <div className="-mt-1 mb-3 flex flex-wrap gap-1.5">
          {["all", ...people].map((p) => (
            <button key={p} type="button" onClick={() => setWho(p)}
              className={`cursor-pointer rounded-pill border px-3 py-1 text-[11px] ${who === p ? "border-primary-500 bg-primary-500/[0.12] text-primary-500" : "border-white/[0.12] text-foreground-700"}`}>
              {p === "all" ? "Everyone" : p}
            </button>
          ))}
        </div>
      )}
      {failed ? (
        <p className="text-[13px] text-foreground-600">Couldn't load the activity. Refresh to try again.</p>
      ) : rows === null ? (
        <p className="text-[13px] text-foreground-600">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="text-[13px] text-foreground-600">Nothing yet. From now on, every booking, hold, payment, cancellation and ban shows up here with who did it.</p>
      ) : (
        <ol className="max-h-[520px] overflow-y-auto pr-1">
          {shown.map((r) => {
            const { label, time } = when(r.at);
            const head = label !== lastLabel ? label : "";
            lastLabel = label;
            return (
              <li key={r.id}>
                {head && <p className="pb-1 pt-3 text-[10px] uppercase tracking-[0.16em] text-foreground-500 first:pt-0">{head}</p>}
                <div className="flex items-start gap-3 py-2">
                  <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${r.actor === "Website" ? "bg-primary-500/[0.14] text-primary-500" : "bg-white/[0.06] text-foreground-700"}`}>
                    <Icon name={ACTION_ICON[r.action] ?? "ri-information-line"} className="text-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-snug text-foreground-950"><b className="font-semibold">{r.actor}</b> · {r.summary}</p>
                    <p className="text-[11px] text-foreground-500">{time}{r.ref ? ` · ${r.ref}` : ""}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
