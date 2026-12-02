import { useState } from "react";
import { BookingClashError, formatCHF } from "@/lib/booking";
import {
  HOURS_PER_SONG,
  MAX_BOOKED_SONGS,
  PACKAGE_SESSION_IDS,
  answerLines,
  sendPackageBooking,
  songsLabel,
} from "@/lib/packages";
import PackageLayout, { ContactFields, SummaryCard, TotalRow } from "@/components/packages/PackageLayout";
import { contactErrors, emptyContact, prettySlot, shortDay } from "@/components/packages/helpers";
import type { SendStatus } from "@/components/packages/helpers";
import SlotPicker from "@/components/packages/SlotPicker";
import { ChoiceCards, Chips, Field, FormSection, SongStepper, StepsList, inputClass } from "@/components/packages/ui";
import type { PackageDone } from "@/components/packages/PackagePanel";
import Icon from "@/components/base/Icon";

const PRICE = 200;
const BEATS = [
  { value: "Stems", hint: "Separate tracks. Best result." },
  { value: "Two-track", hint: "One stereo file of the beat." },
  { value: "Still choosing", hint: "We can help you pick one." },
];
const VOICES = ["Just me", "2 people", "3 or more"];

export default function RecordMixForm({ onDone }: { onDone: (done: PackageDone) => void }) {
  const [songs, setSongs] = useState(1);
  const [beat, setBeat] = useState("Stems");
  const [beatLink, setBeatLink] = useState("");
  const [voices, setVoices] = useState("Just me");
  const [date, setDate] = useState("");
  const [startHour, setStartHour] = useState<number | null>(null);
  const [reference, setReference] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SendStatus>("idle");
  const [error, setError] = useState("");

  const hours = songs * HOURS_PER_SONG;
  const total = formatCHF(PRICE * songs);
  const slot = date && startHour !== null ? prettySlot(date, startHour, hours) : "";

  const submit = async () => {
    const next = contactErrors(contact, true);
    if (!date || startHour === null) next.slot = "Pick a day and a start time.";
    setErrors(next);
    if (Object.keys(next).length > 0 || startHour === null) return;

    setStatus("sending");
    setError("");
    try {
      const ref = await sendPackageBooking({
        sessionId: PACKAGE_SESSION_IDS["recording-mix"],
        songs,
        date,
        startHour,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        project: `Recording + Mix/Master, ${songsLabel(songs)}`,
        notes: answerLines([
          ["Beat", beat],
          ["Beat link", beatLink],
          ["Voices", voices],
          ["Sound like", reference],
        ]),
      });
      onDone({
        kind: "booking",
        ref,
        title: "You're booked",
        lines: [
          `Recording + Mix/Master, ${songsLabel(songs)}: ${slot}.`,
          `Your confirmation is on its way to ${contact.email}. Pay ${total} at the studio, cash or TWINT.`,
        ],
      });
    } catch (e) {
      setStatus("error");
      if (e instanceof BookingClashError) {
        setStartHour(null);
        setError("Someone just booked that time. Please pick another start time.");
      } else {
        setError(e instanceof Error ? e.message : "We couldn't save your booking.");
      }
    }
  };

  return (
    <PackageLayout
      intro="You have the beat. Pick a day to record your vocals here, and we mix and master the song after."
      total={total}
      barLabel={date && startHour !== null ? `${shortDay(date)} · ${songsLabel(songs)}` : songsLabel(songs)}
      cta={date && startHour !== null ? `Book ${shortDay(date)}` : "Book it"}
      footnote="Nothing to pay now. You get a confirmation email right away."
      status={status}
      error={error}
      invalid={Object.keys(errors).length > 0}
      onSubmit={submit}
      aside={
        <SummaryCard icon="ri-mic-line" name="Recording + Mix/Master">
          <div className="flex items-center justify-between gap-3 rounded-[12px] bg-background-50 px-3.5 py-3">
            <span className="flex items-center gap-2 text-[13px] text-foreground-700">
              <Icon name="ri-calendar-line" className="text-primary-500" />
              Recording
            </span>
            <span className="text-right font-display text-[14px] uppercase text-primary-500">
              {slot || "Pick a day"}
            </span>
          </div>
          <ul className="hidden space-y-2.5 lg:block">
            {["Vocal recording at the studio", "Mix and master included", "Stems of the beat give the best result"].map((l) => (
              <li key={l} className="flex gap-2.5 text-[13px] text-foreground-800">
                <Icon name="ri-check-line" className="mt-0.5 text-primary-500" />
                {l}
              </li>
            ))}
          </ul>
          <TotalRow label={`${songsLabel(songs)} × ${formatCHF(PRICE)}`} total={total} />
          <p className="text-[12px] leading-relaxed text-foreground-600">Pay at the studio, cash or TWINT.</p>
          <div className="hidden lg:block">
            <StepsList steps={["Book your slot", "Record your vocals here", "We mix and master the song"]} />
          </div>
        </SummaryCard>
      }
    >
      <FormSection n="01" title="Your beat">
        <SongStepper value={songs} onChange={setSongs} max={MAX_BOOKED_SONGS} />
        <ChoiceCards label="What do you have?" options={BEATS} value={beat} onChange={(v) => setBeat(v as string)} />
        <Field id="rm-beat" label="Link to the beat (optional now)">
          <input
            id="rm-beat"
            type="url"
            placeholder="Google Drive, WeTransfer or Dropbox link"
            value={beatLink}
            onChange={(e) => setBeatLink(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Chips label="Who's singing or rapping?" options={VOICES} value={voices} onChange={(v) => setVoices(v as string)} />
      </FormSection>

      <FormSection n="02" title="Pick a recording day">
        <p className="-mt-1 text-[13px] leading-relaxed text-foreground-600">
          We book {HOURS_PER_SONG} hours per song, so {songsLabel(songs)} is {hours} hours in the studio.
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
      </FormSection>

      <ContactFields
        n="03"
        idPrefix="rm"
        value={contact}
        onChange={setContact}
        errors={errors}
        extra={
          <Field id="rm-ref" label="A song it should sound like (optional)">
            <input
              id="rm-ref"
              type="text"
              placeholder="Artist – song, or a link"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={inputClass}
            />
          </Field>
        }
      />
    </PackageLayout>
  );
}
