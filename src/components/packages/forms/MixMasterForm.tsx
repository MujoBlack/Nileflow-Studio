import { useState } from "react";
import { BookingClashError, formatCHF } from "@/lib/booking";
import {
  HOURS_PER_SONG,
  MAX_BOOKED_SONGS,
  PACKAGE_SESSION_IDS,
  answerLines,
  sendPackageBooking,
  sendPackageRequest,
  songsLabel,
} from "@/lib/packages";
import PackageLayout, { ContactFields, SummaryCard, TotalRow } from "@/components/packages/PackageLayout";
import { cleanPhone, contactErrors, emptyContact, prettySlot, shortDay } from "@/components/packages/helpers";
import type { SendStatus } from "@/components/packages/helpers";
import SlotPicker from "@/components/packages/SlotPicker";
import { ChoiceCards, Chips, Field, FormSection, SongStepper, StepsList, inputClass } from "@/components/packages/ui";
import type { PackageDone } from "@/components/packages/PackagePanel";
import Icon from "@/components/base/Icon";

const PRICE = 150;
const STUDIO = "In the studio";
const FILES = "Send files only";
const MODES = [
  { value: STUDIO, hint: "Sit in with the engineer and shape the mix together." },
  { value: FILES, hint: "Can't come in? We mix it and send it back." },
];
const CONTENTS = ["Vocal stems", "Beat stems", "Beat as one file", "My rough mix"];
const TUNING = [
  { value: "Natural", hint: "No tuning, just clean." },
  { value: "Light tuning", hint: "Fix the notes, keep it human." },
  { value: "Hard tune", hint: "The Auto-Tune effect." },
];
const WHEN = ["No rush", "By a date"];

export default function MixMasterForm({ onDone }: { onDone: (done: PackageDone) => void }) {
  const [mode, setMode] = useState(STUDIO);
  const [songs, setSongs] = useState(1);
  const [date, setDate] = useState("");
  const [startHour, setStartHour] = useState<number | null>(null);
  const [filesLink, setFilesLink] = useState("");
  const [contents, setContents] = useState<string[]>([]);
  const [tuning, setTuning] = useState("Light tuning");
  const [reference, setReference] = useState("");
  const [engineerNotes, setEngineerNotes] = useState("");
  const [when, setWhen] = useState("No rush");
  const [deadline, setDeadline] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SendStatus>("idle");
  const [error, setError] = useState("");

  const inStudio = mode === STUDIO;
  const maxSongs = inStudio ? MAX_BOOKED_SONGS : 10;
  const count = Math.min(songs, maxSongs);
  const hours = count * HOURS_PER_SONG;
  const total = formatCHF(PRICE * count);
  const slot = date && startHour !== null ? prettySlot(date, startHour, hours) : "";
  const picked = inStudio && date && startHour !== null;

  const details: Array<[string, string]> = [
    ["Files", filesLink],
    ["In the folder", contents.join(", ")],
    ["Vocal tuning", tuning],
    ["Sound like", reference],
    ["Needed by", when === "By a date" ? deadline : when],
    ["Notes for the engineer", engineerNotes],
  ];

  const submit = async () => {
    const next = contactErrors(contact, inStudio);
    if (inStudio && (!date || startHour === null)) next.slot = "Pick a day and a start time.";
    if (!inStudio && !/^https?:\/\/\S+\.\S+/i.test(filesLink.trim()))
      next.files = "Add a link to your files (Google Drive, WeTransfer or Dropbox).";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setStatus("sending");
    setError("");
    try {
      if (inStudio && startHour !== null) {
        const ref = await sendPackageBooking({
          sessionId: PACKAGE_SESSION_IDS["mix-master"],
          songs: count,
          date,
          startHour,
          name: contact.name,
          email: contact.email,
          phone: contact.phone,
          project: `Mix/Master, ${songsLabel(count)}`,
          notes: answerLines(details),
        });
        onDone({
          kind: "booking",
          ref,
          title: "You're booked",
          lines: [
            `Mix/Master session, ${songsLabel(count)}: ${slot}.`,
            `Your confirmation is on its way to ${contact.email}. Pay ${total} at the studio, cash or TWINT.`,
          ],
        });
      } else {
        const ref = await sendPackageRequest({
          service: "Mix/Master Bundle (files only)",
          name: contact.name,
          email: contact.email,
          phone: cleanPhone(contact.phone),
          scope: songsLabel(count),
          deadline: when === "By a date" ? deadline : "",
          file_link: filesLink,
          references: reference,
          budget: `${total} (fixed price)`,
          message: answerLines([["Package", `Mix/Master, files only, ${songsLabel(count)}, ${total}`], ...details]),
        });
        onDone({
          kind: "request",
          ref,
          title: "We got your files",
          lines: [
            `Mix/Master, ${songsLabel(count)}, ${total}.`,
            "We check the files and reply within one working day. You pay by TWINT before we send the final files.",
          ],
        });
      }
    } catch (e) {
      setStatus("error");
      if (e instanceof BookingClashError) {
        setStartHour(null);
        setError("Someone just booked that time. Please pick another start time.");
      } else {
        setError(e instanceof Error ? e.message : "We couldn't send that just now.");
      }
    }
  };

  return (
    <PackageLayout
      intro="Recorded somewhere else? Come in and mix it with us in the studio, or just send the files if you can't make it."
      total={total}
      barLabel={picked ? `${shortDay(date)} · ${songsLabel(count)}` : songsLabel(count)}
      cta={inStudio ? (picked ? `Book ${shortDay(date)}` : "Book it") : "Send files"}
      footnote={
        inStudio
          ? "Nothing to pay now. You get a confirmation email right away."
          : "We check your files and reply within one working day."
      }
      status={status}
      error={error}
      invalid={Object.keys(errors).length > 0}
      onSubmit={submit}
      aside={
        <SummaryCard
          icon="ri-equalizer-2-line"
          name="Mix/Master Bundle"
          sub={inStudio ? "Mix session at the studio" : "Files only, no visit"}
        >
          {inStudio && (
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-background-50 px-3.5 py-3">
              <span className="flex items-center gap-2 text-[13px] text-foreground-700">
                <Icon name="ri-calendar-line" className="text-primary-500" />
                Studio day
              </span>
              <span className="text-right font-display text-[14px] uppercase text-primary-500">{slot || "Pick a day"}</span>
            </div>
          )}
          <div className="hidden lg:block">
            <StepsList
              steps={
                inStudio
                  ? ["Bring your files or share a link", "Clean-up, mix and master with you in the room", "You leave with the finished song"]
                  : ["You share the link", "We check the files and confirm by email", "Clean-up, mix and master", "You listen and tell us what to change"]
              }
            />
          </div>
          <TotalRow label={`${songsLabel(count)} × ${formatCHF(PRICE)}`} total={total} />
          <p className="text-[12px] leading-relaxed text-foreground-600">
            {inStudio ? "Pay at the studio, cash or TWINT." : "Pay by TWINT before we send the final files."}
          </p>
        </SummaryCard>
      }
    >
      <FormSection n="01" title="Your session">
        <ChoiceCards label="How do you want to do it?" options={MODES} value={mode} onChange={(v) => setMode(v as string)} columns="sm:grid-cols-2" />
        <SongStepper value={count} onChange={setSongs} max={maxSongs} />
        {inStudio && (
          <>
            <p className="-mt-1 text-[13px] leading-relaxed text-foreground-600">
              We book {HOURS_PER_SONG} hours per song, so {songsLabel(count)} is {hours} hours in the studio.
            </p>
            <SlotPicker
              date={date}
              startHour={startHour}
              hours={hours}
              onChange={(d, h) => {
                setDate(d);
                setStartHour(h);
              }}
              error={errors.slot}
            />
          </>
        )}
      </FormSection>

      <FormSection n="02" title="Your files">
        <div className="rounded-card border border-dashed border-primary-500/70 bg-primary-500/[0.06] p-5">
          <label htmlFor="mm-files" className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.14em] text-primary-400">
            <Icon name="ri-links-line" className="text-base" />
            {inStudio ? "Link to your files (or bring them on the day)" : "Link to your files (required)"}
          </label>
          <input
            id="mm-files"
            type="url"
            placeholder="Google Drive, WeTransfer or Dropbox link"
            value={filesLink}
            onChange={(e) => setFilesLink(e.target.value)}
            className={`mt-3 ${inputClass} bg-background-50`}
          />
          <p className="mt-2.5 text-[12px] leading-relaxed text-foreground-700">
            {inStudio
              ? "Sharing a link first lets us prepare, so the session goes faster. WAV files, all starting at the same point."
              : "WAV files, all starting at the same point, no effects on the vocals."}
          </p>
          {errors.files && <p className="mt-1.5 text-[12.5px] text-accent-500">{errors.files}</p>}
        </div>
        <Chips label="What's in the folder? (pick all)" options={CONTENTS} value={contents} onChange={(v) => setContents(v as string[])} />
      </FormSection>

      <FormSection n="03" title="How it should sound">
        <ChoiceCards label="Vocal tuning" options={TUNING} value={tuning} onChange={(v) => setTuning(v as string)} />
        <Field id="mm-ref" label="A song it should sound like">
          <input
            id="mm-ref"
            type="text"
            placeholder="Artist – song, or a link"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field id="mm-notes" label="Notes for the engineer (optional)">
          <textarea
            id="mm-notes"
            rows={3}
            maxLength={1000}
            placeholder="Louder vocals, more space on the hook, keep the ad-libs dry…"
            value={engineerNotes}
            onChange={(e) => setEngineerNotes(e.target.value)}
            className={`resize-y ${inputClass}`}
          />
        </Field>
        <div>
          <Chips label="When do you need it?" options={WHEN} value={when} onChange={(v) => setWhen(v as string)} />
          {when === "By a date" && (
            <input
              type="date"
              aria-label="Date you need it by"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={`mt-3 max-w-[220px] ${inputClass}`}
            />
          )}
        </div>
      </FormSection>

      <ContactFields
        n="04"
        idPrefix="mm"
        value={contact}
        onChange={setContact}
        errors={errors}
        phoneLabel={inStudio ? "Phone" : "Phone (optional)"}
      />
    </PackageLayout>
  );
}
