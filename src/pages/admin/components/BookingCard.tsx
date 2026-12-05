import { useState } from "react";
import Icon from "@/components/base/Icon";
import type { AdminBooking } from "@/lib/adminApi";
import { PAYMENT_LABEL, Pill, STATUS_LABEL, STATUS_TONE, chf, hasStarted, isHold, prettyDay, range, shownStatus } from "@/pages/admin/components/ui";

export type BookingPatch = Partial<Pick<AdminBooking, "status" | "payment" | "notes">>;

const btn =
  "cursor-pointer whitespace-nowrap rounded-pill border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export default function BookingCard({
  me,
  booking,
  onUpdate,
  onDelete,
  banned = false,
  onBan,
}: {
  /** Signed-in admin's email: only the admin who made a hold can change or remove it. */
  me: string;
  booking: AdminBooking;
  onUpdate: (patch: BookingPatch) => Promise<void>;
  onDelete: () => Promise<void>;
  banned?: boolean;
  onBan?: (reason: string | null) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"cancel" | "delete" | "ban" | null>(null);
  const [reason, setReason] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState(booking.notes ?? "");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };
  const hold = isHold(booking);
  const othersHold = hold && booking.email.trim().toLowerCase() !== me.trim().toLowerCase();
  const digits = booking.phone.replace(/\D/g, "");
  const live = booking.status === "requested" || booking.status === "confirmed";
  const status = shownStatus(booking);
  const started = hasStarted(booking);
  const noShow = booking.status === "no_show";
  const paid = booking.payment === "paid_cash" || booking.payment === "paid_twint";

  return (
    <li className={`rounded-card border bg-background-100 p-5 ${hold ? "border-amber-400/25" : "border-white/[0.08]"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[15px] uppercase tracking-[0.04em] text-foreground-950">
            {prettyDay(booking.day)} · {range(booking)}
          </p>
          <p className="mt-1 text-[13px] text-foreground-700">
            {hold ? booking.project || "Studio hold" : booking.session_name} · {booking.hours} h
            {booking.extras.length > 0 && ` · + ${booking.extras.join(", ")}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hold ? <Pill tone="amber">Studio hold</Pill> : <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>}
          {banned && !hold && <Pill tone="red">Banned</Pill>}
          {!hold && <span className="font-display text-[15px] text-foreground-950">{chf(booking.total_chf)}</span>}
        </div>
      </div>

      <div className="mt-4 grid gap-x-6 gap-y-1.5 text-[13px] text-foreground-800 sm:grid-cols-2">
        <p>
          <span className="text-foreground-500">{hold ? "Held by " : "Name "}</span>
          {booking.name}
          {booking.first_time === "yes" && <span className="ml-2 text-[11px] text-primary-500">first time</span>}
        </p>
        {!hold && (
          <>
            <p className="truncate">
              <span className="text-foreground-500">Email </span>
              <a href={`mailto:${booking.email}`} className="hover:text-primary-500">{booking.email}</a>
            </p>
            <p>
              <span className="text-foreground-500">Phone </span>
              {booking.phone ? (
                <>
                  <a href={`tel:+${digits}`} className="hover:text-primary-500">{booking.phone}</a>
                  <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="ml-2 text-primary-500">WhatsApp</a>
                </>
              ) : "—"}
            </p>
          </>
        )}
        <p>
          <span className="text-foreground-500">Ref </span>
          {booking.ref}
          {!hold && <> · <span className="text-foreground-600">{PAYMENT_LABEL[booking.payment]}</span></>}
        </p>
        {booking.project && !hold && (
          <p className="sm:col-span-2"><span className="text-foreground-500">Project </span>{booking.project}</p>
        )}
        {editingNotes ? (
          <div className="sm:col-span-2">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
              className="w-full box-border rounded-[10px] border border-white/[0.12] bg-background-50 px-3 py-2 text-[13px] text-foreground-950 focus:border-primary-500 focus:outline-none" />
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} className={`${btn} border-primary-500 text-primary-500`}
                onClick={() => run(async () => { await onUpdate({ notes: notes.trim() || null }); setEditingNotes(false); })}>
                Save note
              </button>
              <button type="button" className={`${btn} border-white/[0.15] text-foreground-700`} onClick={() => setEditingNotes(false)}>Close</button>
            </div>
          </div>
        ) : booking.notes ? (
          <p className="whitespace-pre-line sm:col-span-2"><span className="text-foreground-500">Notes </span>{booking.notes}</p>
        ) : null}
        <p className="text-[11.5px] text-foreground-500 sm:col-span-2">
          Added {new Date(booking.created_at).toLocaleString("en-GB", { timeZone: "Europe/Zurich", dateStyle: "medium", timeStyle: "short" })}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
        {!hold && !noShow && booking.status !== "cancelled" && booking.payment === "on_site" && (
          <>
            <button type="button" disabled={busy} onClick={() => run(() => onUpdate({ payment: "paid_cash" }))}
              className={`${btn} border-white/[0.15] text-foreground-800 hover:border-primary-500/60`}>
              Paid cash
            </button>
            <button type="button" disabled={busy} onClick={() => run(() => onUpdate({ payment: "paid_twint" }))}
              className={`${btn} border-white/[0.15] text-foreground-800 hover:border-primary-500/60`}>
              Paid TWINT
            </button>
          </>
        )}
        {!hold && paid && (
          <button type="button" disabled={busy} onClick={() => run(() => onUpdate({ payment: "on_site" }))}
            className={`${btn} border-white/[0.15] text-foreground-600`}>
            Undo payment
          </button>
        )}
        {!hold && started && !paid && (live || booking.status === "completed") && (
          <button type="button" disabled={busy} onClick={() => run(() => onUpdate({ status: "no_show" }))}
            className={`${btn} border-amber-400/40 text-amber-300 hover:bg-amber-400/10`}>
            <Icon name="ri-user-unfollow-line" className="mr-1 text-xs" />No-show
          </button>
        )}
        {!hold && noShow && (
          <button type="button" disabled={busy} onClick={() => run(() => onUpdate({ status: "confirmed" }))}
            className={`${btn} border-white/[0.15] text-foreground-600`}>
            Undo no-show
          </button>
        )}
        {!editingNotes && !othersHold && (
          <button type="button" onClick={() => setEditingNotes(true)} className={`${btn} border-white/[0.15] text-foreground-700`}>
            <Icon name="ri-sticky-note-line" className="mr-1 text-xs" />{booking.notes ? "Edit note" : "Add note"}
          </button>
        )}
        {othersHold ? (
          <p className="flex items-center gap-1.5 self-center text-[11.5px] text-foreground-500">
            <Icon name="ri-lock-line" className="text-xs" />
            Only {booking.name.split(" ")[0]} can change or remove this hold
            {booking.phone && (
              <a href={`tel:${booking.phone.replace(/[^\d+]/g, "")}`} className="ml-1 inline-flex items-center gap-1 text-primary-500">
                <Icon name="ri-phone-line" className="text-xs" />Call {booking.name.split(" ")[0]}
              </a>
            )}
          </p>
        ) : hold ? (
          confirm === "delete" ? (
            <>
              <button type="button" disabled={busy} onClick={() => run(onDelete)} className={`${btn} border-rose-400 bg-rose-400/15 text-rose-200`}>
                Yes, free the time
              </button>
              <button type="button" onClick={() => setConfirm(null)} className={`${btn} border-white/[0.15] text-foreground-700`}>Keep</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirm("delete")}
              className={`${btn} border-white/[0.15] text-foreground-600 hover:border-rose-400/60 hover:text-rose-300`}>
              Remove hold
            </button>
          )
        ) : live && (
          confirm === "cancel" ? (
            <>
              <button type="button" disabled={busy} onClick={() => run(() => onUpdate({ status: "cancelled" }))}
                className={`${btn} border-rose-400 bg-rose-400/15 text-rose-200`}>
                Yes, cancel it
              </button>
              <button type="button" onClick={() => setConfirm(null)} className={`${btn} border-white/[0.15] text-foreground-700`}>Keep</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirm("cancel")}
              className={`${btn} border-white/[0.15] text-foreground-600 hover:border-rose-400/60 hover:text-rose-300`}>
              Cancel booking
            </button>
          )
        )}
        {!hold && onBan && !banned && confirm !== "ban" && (
          <button type="button" onClick={() => setConfirm("ban")}
            className={`${btn} border-white/[0.15] text-foreground-600 hover:border-rose-400/60 hover:text-rose-300`}>
            <Icon name="ri-forbid-line" className="mr-1 text-xs" />Ban client
          </button>
        )}
      </div>
      {confirm === "ban" && onBan && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (only the team sees it)"
            className="min-w-0 flex-1 box-border rounded-[10px] border border-white/[0.12] bg-background-50 px-3 py-2 text-[13px] text-foreground-950 placeholder:text-foreground-500 focus:border-rose-400 focus:outline-none" />
          <button type="button" disabled={busy} onClick={() => run(() => onBan(reason.trim() || null))}
            className={`${btn} border-rose-400 bg-rose-400/15 text-rose-200`}>
            Ban {booking.name.split(" ")[0]}
          </button>
          <button type="button" onClick={() => setConfirm(null)} className={`${btn} border-white/[0.15] text-foreground-700`}>Keep</button>
          <p className="w-full text-[11.5px] text-foreground-600">Their email and phone can't book or send quote requests any more. This booking stays as it is.</p>
        </div>
      )}
      {confirm === "cancel" && (
        <p className="mt-2 text-[11.5px] text-foreground-600">The customer isn't emailed automatically. Let them know by email or WhatsApp.</p>
      )}
    </li>
  );
}
