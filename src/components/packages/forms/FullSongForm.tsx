import { useState } from "react";
import { formatCHF } from "@/lib/booking";
import { answerLines, sendPackageRequest, songsLabel } from "@/lib/packages";
import PackageLayout, { ContactFields, SummaryCard, TotalRow } from "@/components/packages/PackageLayout";
import { cleanPhone, contactErrors, emptyContact } from "@/components/packages/helpers";
import type { SendStatus } from "@/components/packages/helpers";
import { Chips, Field, FormSection, SongStepper, StepsList, inputClass } from "@/components/packages/ui";
import type { PackageDone } from "@/components/packages/PackagePanel";

const PRICE = 400;
const SOUNDS = ["Afrobeat", "Dancehall", "Amapiano", "Hip-hop", "R&B", "Pop", "Not sure yet"];
const LYRICS = ["Written", "Half written", "Need help writing"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIMES = ["Morning", "Afternoon", "Evening"];

export default function FullSongForm({ onDone }: { onDone: (done: PackageDone) => void }) {
  const [songs, setSongs] = useState(1);
  const [sound, setSound] = useState<string[]>([]);
  const [lyrics, setLyrics] = useState("");
  const [reference, setReference] = useState("");
  const [release, setRelease] = useState("");
  const [days, setDays] = useState<string[]>([]);
  const [times, setTimes] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SendStatus>("idle");
  const [error, setError] = useState("");

  const total = formatCHF(PRICE * songs);

  const submit = async () => {
    const next = contactErrors(contact, true);
    if (days.length === 0) next.days = "Pick at least one day that suits you.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setStatus("sending");
    setError("");
    try {
      const ref = await sendPackageRequest({
        service: "Full Song Bundle",
        name: contact.name,
        email: contact.email,
        phone: cleanPhone(contact.phone),
        scope: songsLabel(songs),
        deadline: release,
        references: reference,
        budget: `${total} (fixed price)`,
        message: answerLines([
          ["Package", `Full Song Bundle, ${songsLabel(songs)}, ${total}`],
          ["Sound", sound.join(", ")],
          ["Lyrics", lyrics],
          ["Days that suit", days.join(", ")],
          ["Time of day", times.join(", ")],
          ["Notes", notes],
        ]),
      });
      onDone({
        kind: "request",
        ref,
        title: "We got your song idea",
        lines: [
          `Full Song Bundle, ${songsLabel(songs)}, ${total}.`,
          "We'll email you within one working day to set the dates for your beat and vocal sessions.",
        ],
      });
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "We couldn't send that just now.");
    }
  };

  return (
    <PackageLayout
      intro="Tee J builds the beat with you, you record your vocals here, and we mix and master it. Tell us the idea and when you can come in, and we set the session dates with you by email."
      total={total}
      barLabel={songsLabel(songs)}
      cta="Send request"
      footnote="Nothing to pay now. We reply within one working day."
      status={status}
      error={error}
      invalid={Object.keys(errors).length > 0}
      onSubmit={submit}
      aside={
        <SummaryCard icon="ri-music-2-line" name="Full Song Bundle" sub="Everything included" featured>
          <div className="hidden lg:block">
            <StepsList
              steps={["Beat session with Tee J", "You record your vocals here", "We mix and master, you get the final song"]}
            />
          </div>
          <TotalRow label={`${songsLabel(songs)} × ${formatCHF(PRICE)}`} total={total} />
          <p className="text-[12px] leading-relaxed text-foreground-600">Pay at the studio, cash or TWINT.</p>
        </SummaryCard>
      }
    >
      <FormSection n="01" title="The song">
        <SongStepper value={songs} onChange={setSongs} />
        <Chips label="The sound (pick any)" options={SOUNDS} value={sound} onChange={(v) => setSound(v as string[])} />
        <Chips label="Your lyrics" options={LYRICS} value={lyrics} onChange={(v) => setLyrics(v as string)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="fs-ref" label="A song it should feel like">
            <input
              id="fs-ref"
              type="text"
              placeholder="Artist – song, or a link"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field id="fs-release" label="Release date (if you have one)">
            <input
              id="fs-release"
              type="date"
              value={release}
              onChange={(e) => setRelease(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      </FormSection>

      <FormSection n="02" title="When can you come in?">
        <p className="-mt-1 text-[13px] leading-relaxed text-foreground-600">
          A song usually takes two visits: one for the beat, one for the vocals.
        </p>
        <Chips label="Days that suit you" options={DAYS} value={days} onChange={(v) => setDays(v as string[])} error={errors.days} />
        <Chips label="Time of day" options={TIMES} value={times} onChange={(v) => setTimes(v as string[])} />
      </FormSection>

      <ContactFields
        n="03"
        idPrefix="fs"
        value={contact}
        onChange={setContact}
        errors={errors}
        extra={
          <Field id="fs-notes" label="Anything else? (optional)">
            <input
              id="fs-notes"
              type="text"
              placeholder="A voice memo link, the story behind the song…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </Field>
        }
      />
    </PackageLayout>
  );
}
