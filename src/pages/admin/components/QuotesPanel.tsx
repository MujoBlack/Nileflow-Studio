import { useState } from "react";
import Icon from "@/components/base/Icon";
import type { AdminQuote, QuoteStatus } from "@/lib/adminApi";
import { Empty, Pill, ghostButton, prettyDay } from "@/pages/admin/components/ui";
import type { PillTone } from "@/pages/admin/components/ui";

const TABS: { id: QuoteStatus | "all"; label: string }[] = [
  { id: "new", label: "New" },
  { id: "replied", label: "Replied" },
  { id: "won", label: "Won" },
  { id: "archived", label: "Archived" },
  { id: "all", label: "All" },
];
const TONE: Record<QuoteStatus, PillTone> = { new: "amber", replied: "teal", won: "teal", archived: "grey" };

export default function QuotesPanel({ quotes, onStatus }: {
  quotes: AdminQuote[];
  onStatus: (id: string, status: QuoteStatus) => Promise<void>;
}) {
  const [tab, setTab] = useState<QuoteStatus | "all">("new");
  const shown = tab === "all" ? quotes : quotes.filter((q) => q.status === tab);
  const count = (id: QuoteStatus) => quotes.filter((q) => q.status === id).length;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)}
            className={`cursor-pointer rounded-pill border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
              tab === t.id ? "border-primary-500 bg-primary-500/[0.12] text-primary-500" : "border-white/[0.12] text-foreground-700 hover:border-primary-500/50"}`}>
            {t.label}
            {t.id !== "all" && count(t.id) > 0 && <span className="ml-1.5 opacity-70">{count(t.id)}</span>}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-foreground-600">Requests from the “Ask about a project” form. Each one is also emailed to bookings@nileflowhouse.com.</p>

      <div className="mt-5">
        {shown.length === 0 ? (
          <Empty>{tab === "new" ? "No new requests. You're up to date." : "Nothing here."}</Empty>
        ) : (
          <ul className="space-y-3">
            {shown.map((q) => {
              const subject = encodeURIComponent(`Your project at Nile Flow House (${q.ref})`);
              return (
                <li key={q.id} className="rounded-card border border-white/[0.08] bg-background-100 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-[15px] uppercase tracking-[0.04em] text-foreground-950">{q.service || "Project"} · {q.name}</p>
                      <p className="mt-1 text-[12px] text-foreground-600">
                        {q.ref} · {new Date(q.created_at).toLocaleString("en-GB", { timeZone: "Europe/Zurich", dateStyle: "medium", timeStyle: "short" })}
                      </p>
                    </div>
                    <Pill tone={TONE[q.status]}>{q.status}</Pill>
                  </div>
                  <div className="mt-4 grid gap-x-6 gap-y-1.5 text-[13px] text-foreground-800 sm:grid-cols-2">
                    <p className="truncate"><span className="text-foreground-500">Email </span><a href={`mailto:${q.email}`} className="hover:text-primary-500">{q.email}</a></p>
                    <p><span className="text-foreground-500">Phone </span>{q.phone || "—"}</p>
                    {q.amount && <p><span className="text-foreground-500">Songs / minutes </span>{q.amount}</p>}
                    {q.deadline && <p><span className="text-foreground-500">Deadline </span>{prettyDay(q.deadline)}</p>}
                    {q.budget && <p><span className="text-foreground-500">Budget </span>{q.budget}</p>}
                    {q.files_link && (
                      <p className="truncate"><span className="text-foreground-500">Files </span>
                        {/^https?:\/\//i.test(q.files_link) ? <a href={q.files_link} target="_blank" rel="noreferrer" className="text-primary-500">{q.files_link}</a> : q.files_link}
                      </p>
                    )}
                    {q.references_ && <p className="sm:col-span-2"><span className="text-foreground-500">References </span>{q.references_}</p>}
                    {q.message && <p className="whitespace-pre-line sm:col-span-2"><span className="text-foreground-500">Message </span>{q.message}</p>}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
                    <a href={`mailto:${q.email}?subject=${subject}`} onClick={() => q.status === "new" && onStatus(q.id, "replied")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-primary-500 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] text-background-50 hover:bg-primary-400">
                      <Icon name="ri-reply-line" className="text-xs" />Reply by email
                    </a>
                    {q.phone && (
                      <a href={`https://wa.me/${q.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className={ghostButton}>WhatsApp</a>
                    )}
                    {q.status !== "replied" && q.status !== "won" && <button type="button" className={ghostButton} onClick={() => onStatus(q.id, "replied")}>Mark replied</button>}
                    {q.status !== "won" && <button type="button" className={ghostButton} onClick={() => onStatus(q.id, "won")}>Won the job</button>}
                    {q.status !== "archived" ? (
                      <button type="button" className={ghostButton} onClick={() => onStatus(q.id, "archived")}>Archive</button>
                    ) : (
                      <button type="button" className={ghostButton} onClick={() => onStatus(q.id, "new")}>Move back to new</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
