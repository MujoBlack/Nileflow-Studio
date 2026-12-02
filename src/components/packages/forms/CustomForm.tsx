import { useState } from "react";
import { siteInfo } from "@/mocks/site";
import { answerLines, sendPackageRequest } from "@/lib/packages";
import PackageLayout, { ContactFields, SummaryCard } from "@/components/packages/PackageLayout";
import { cleanPhone, contactErrors, emptyContact } from "@/components/packages/helpers";
import type { SendStatus } from "@/components/packages/helpers";
import { ChoiceCards, Chips, Field, FormSection, StepsList, inputClass } from "@/components/packages/ui";
import type { PackageDone } from "@/components/packages/PackagePanel";

const TYPES = [
  { value: "Beat only", hint: "A beat made for you, no recording." },
  { value: "EP or album", hint: "Several songs as one project." },
  { value: "Songwriting", hint: "Help with lyrics or melody." },
  { value: "Podcast series", hint: "Many episodes, one price." },
  { value: "Feature or vocals", hint: "A voice for your track." },
  { value: "Something different", hint: "Tell us below." },
];
const WHEN = ["Flexible", "This month", "By a date"];
const BUDGETS = ["Under CHF 250", "CHF 250 – 500", "CHF 500 – 1,000", "CHF 1,000 – 2,500", "Over CHF 2,500", "Not sure yet"];

export default function CustomForm({ onDone }: { onDone: (done: PackageDone) => void }) {
  const [types, setTypes] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [size, setSize] = useState("");
  const [link, setLink] = useState("");
  const [when, setWhen] = useState("Flexible");
  const [deadline, setDeadline] = useState("");
  const [budget, setBudget] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SendStatus>("idle");
  const [error, setError] = useState("");

  const submit = async () => {
    const next = contactErrors(contact, false);
    if (types.length === 0 && !description.trim()) next.description = "Tell us a little about the project.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setStatus("sending");
    setError("");
    try {
      const ref = await sendPackageRequest({
        service: types.length ? `Custom: ${types.join(", ")}` : "Something else",
        name: contact.name,
        email: contact.email,
        phone: cleanPhone(contact.phone),
        scope: size,
        deadline: when === "By a date" ? deadline : "",
        file_link: link,
        budget,
        message: answerLines([
          ["Type", types.join(", ")],
          ["Timing", when === "By a date" ? deadline || "By a date" : when],
          ["Idea", description],
        ]),
      });
      onDone({
        kind: "request",
        ref,
        title: "Thanks, we'll be in touch",
        lines: ["We read every request and reply with a fixed price, usually within one working day."],
      });
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "We couldn't send that just now.");
    }
  };

  return (
    <PackageLayout
      intro="Not one of our bundles? Describe what you have in mind and we send you a fixed price by email."
      barLabel={types.length ? types.join(", ") : "Custom offer"}
      cta="Ask for an offer"
      footnote="Free and no commitment. We reply within one working day."
      status={status}
      error={error}
      invalid={Object.keys(errors).length > 0}
      onSubmit={submit}
      aside={
        <SummaryCard icon="ri-add-line" name="Custom offer" sub="Reply within one working day" dashed>
          <div className="hidden lg:block">
            <StepsList steps={["You tell us the idea", "We reply with a fixed price", "You say yes, we set the dates"]} />
          </div>
          <p className="hidden border-t border-white/[0.08] pt-3.5 text-[12px] text-foreground-600 lg:block">
            Prefer email?{" "}
            <a href={`mailto:${siteInfo.email}`} className="text-primary-500 underline underline-offset-2">
              {siteInfo.email}
            </a>
          </p>
        </SummaryCard>
      }
    >
      <FormSection n="01" title="What do you need?">
        <ChoiceCards label="Pick any that fit" options={TYPES} value={types} onChange={(v) => setTypes(v as string[])} columns="grid-cols-2 sm:grid-cols-3" />
        <Field id="cu-idea" label="Describe it" error={errors.description}>
          <textarea
            id="cu-idea"
            rows={4}
            maxLength={2000}
            placeholder="What are you making, and what do you need from us?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`resize-y ${inputClass}`}
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="cu-size" label="How big is it?">
            <input id="cu-size" type="text" placeholder="5 songs, or 8 episodes" value={size} onChange={(e) => setSize(e.target.value)} className={inputClass} />
          </Field>
          <Field id="cu-link" label="Link to demos or files (optional)">
            <input id="cu-link" type="url" placeholder="Google Drive, WeTransfer, YouTube…" value={link} onChange={(e) => setLink(e.target.value)} className={inputClass} />
          </Field>
        </div>
      </FormSection>

      <FormSection n="02" title="Timing and budget">
        <div>
          <Chips label="When should it be ready?" options={WHEN} value={when} onChange={(v) => setWhen(v as string)} />
          {when === "By a date" && (
            <input
              type="date"
              aria-label="Date it should be ready"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={`mt-3 max-w-[220px] ${inputClass}`}
            />
          )}
        </div>
        <Chips label="Budget" options={BUDGETS} value={budget} onChange={(v) => setBudget(v as string)} />
      </FormSection>

      <ContactFields n="03" idPrefix="cu" value={contact} onChange={setContact} errors={errors} phoneLabel="Phone (optional)" />
    </PackageLayout>
  );
}
