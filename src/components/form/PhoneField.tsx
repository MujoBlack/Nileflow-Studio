import { useMemo, useState } from "react";

/** Dial codes, most likely visitors first. */
export const COUNTRIES: { code: string; dial: string; name: string; flag: string }[] = [
  { code: "CH", dial: "+41", name: "Switzerland", flag: "🇨🇭" },
  { code: "DE", dial: "+49", name: "Germany", flag: "🇩🇪" },
  { code: "AT", dial: "+43", name: "Austria", flag: "🇦🇹" },
  { code: "FR", dial: "+33", name: "France", flag: "🇫🇷" },
  { code: "IT", dial: "+39", name: "Italy", flag: "🇮🇹" },
  { code: "LI", dial: "+423", name: "Liechtenstein", flag: "🇱🇮" },
  { code: "GB", dial: "+44", name: "United Kingdom", flag: "🇬🇧" },
  { code: "US", dial: "+1", name: "United States / Canada", flag: "🇺🇸" },
  { code: "UG", dial: "+256", name: "Uganda", flag: "🇺🇬" },
  { code: "KE", dial: "+254", name: "Kenya", flag: "🇰🇪" },
  { code: "TZ", dial: "+255", name: "Tanzania", flag: "🇹🇿" },
  { code: "RW", dial: "+250", name: "Rwanda", flag: "🇷🇼" },
  { code: "NG", dial: "+234", name: "Nigeria", flag: "🇳🇬" },
  { code: "GH", dial: "+233", name: "Ghana", flag: "🇬🇭" },
  { code: "ZA", dial: "+27", name: "South Africa", flag: "🇿🇦" },
  { code: "CD", dial: "+243", name: "DR Congo", flag: "🇨🇩" },
  { code: "CM", dial: "+237", name: "Cameroon", flag: "🇨🇲" },
  { code: "SN", dial: "+221", name: "Senegal", flag: "🇸🇳" },
  { code: "CI", dial: "+225", name: "Côte d'Ivoire", flag: "🇨🇮" },
  { code: "ET", dial: "+251", name: "Ethiopia", flag: "🇪🇹" },
  { code: "ER", dial: "+291", name: "Eritrea", flag: "🇪🇷" },
  { code: "SO", dial: "+252", name: "Somalia", flag: "🇸🇴" },
  { code: "EG", dial: "+20", name: "Egypt", flag: "🇪🇬" },
  { code: "MA", dial: "+212", name: "Morocco", flag: "🇲🇦" },
  { code: "JM", dial: "+1876", name: "Jamaica", flag: "🇯🇲" },
  { code: "NL", dial: "+31", name: "Netherlands", flag: "🇳🇱" },
  { code: "BE", dial: "+32", name: "Belgium", flag: "🇧🇪" },
  { code: "LU", dial: "+352", name: "Luxembourg", flag: "🇱🇺" },
  { code: "ES", dial: "+34", name: "Spain", flag: "🇪🇸" },
  { code: "PT", dial: "+351", name: "Portugal", flag: "🇵🇹" },
  { code: "IE", dial: "+353", name: "Ireland", flag: "🇮🇪" },
  { code: "SE", dial: "+46", name: "Sweden", flag: "🇸🇪" },
  { code: "NO", dial: "+47", name: "Norway", flag: "🇳🇴" },
  { code: "DK", dial: "+45", name: "Denmark", flag: "🇩🇰" },
  { code: "FI", dial: "+358", name: "Finland", flag: "🇫🇮" },
  { code: "PL", dial: "+48", name: "Poland", flag: "🇵🇱" },
  { code: "CZ", dial: "+420", name: "Czechia", flag: "🇨🇿" },
  { code: "HU", dial: "+36", name: "Hungary", flag: "🇭🇺" },
  { code: "GR", dial: "+30", name: "Greece", flag: "🇬🇷" },
  { code: "HR", dial: "+385", name: "Croatia", flag: "🇭🇷" },
  { code: "RS", dial: "+381", name: "Serbia", flag: "🇷🇸" },
  { code: "AL", dial: "+355", name: "Albania", flag: "🇦🇱" },
  { code: "XK", dial: "+383", name: "Kosovo", flag: "🇽🇰" },
  { code: "MK", dial: "+389", name: "North Macedonia", flag: "🇲🇰" },
  { code: "BA", dial: "+387", name: "Bosnia and Herzegovina", flag: "🇧🇦" },
  { code: "RO", dial: "+40", name: "Romania", flag: "🇷🇴" },
  { code: "BG", dial: "+359", name: "Bulgaria", flag: "🇧🇬" },
  { code: "UA", dial: "+380", name: "Ukraine", flag: "🇺🇦" },
  { code: "TR", dial: "+90", name: "Türkiye", flag: "🇹🇷" },
  { code: "AE", dial: "+971", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "IN", dial: "+91", name: "India", flag: "🇮🇳" },
  { code: "BR", dial: "+55", name: "Brazil", flag: "🇧🇷" },
  { code: "AU", dial: "+61", name: "Australia", flag: "🇦🇺" },
];

const BY_LONGEST_DIAL = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);

export function splitPhone(value: string): { code: string; local: string } {
  const v = value.trim();
  if (v.startsWith("+")) {
    const compact = v.replace(/\s/g, "");
    const match = BY_LONGEST_DIAL.find((c) => compact.startsWith(c.dial));
    if (match) {
      const re = new RegExp(`^\\+\\s*${match.dial.slice(1).split("").join("\\s*")}\\s*`);
      return { code: match.code, local: v.replace(re, "") };
    }
  }
  return { code: "CH", local: v };
}

function joinPhone(code: string, local: string) {
  const dial = COUNTRIES.find((c) => c.code === code)?.dial ?? "+41";
  const rest = local.trim().replace(/^0+(?=\d)/, "");
  return rest ? `${dial} ${rest}` : "";
}

interface PhoneFieldProps {
  id: string;
  /** Full number with country code, e.g. "+41 79 123 45 67". */
  value?: string;
  onChange?: (full: string) => void;
  /** For uncontrolled forms: submits the full number under this name. */
  name?: string;
  inputClass: string;
}

export default function PhoneField({ id, value, onChange, name, inputClass }: PhoneFieldProps) {
  const initial = useMemo(() => splitPhone(value ?? ""), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [code, setCode] = useState(initial.code);
  const [local, setLocal] = useState(initial.local);
  const country = COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];

  const set = (nextCode: string, nextLocal: string) => {
    setCode(nextCode);
    setLocal(nextLocal);
    onChange?.(joinPhone(nextCode, nextLocal));
  };

  return (
    <div className="flex gap-2">
      <div className="relative w-[112px] shrink-0">
        <select
          aria-label="Country code"
          value={code}
          onChange={(e) => set(e.target.value, local)}
          className={`${inputClass} nfh-select text-transparent`}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name} ({c.dial})
            </option>
          ))}
        </select>
        {/* compact label over the closed select: flag + dial code */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center gap-1.5 text-sm text-foreground-950"
        >
          <span>{country.flag}</span>
          <span>{country.dial}</span>
        </span>
      </div>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        value={local}
        onChange={(e) => set(code, e.target.value)}
        placeholder={code === "CH" ? "79 000 00 00" : "Phone number"}
        className={`${inputClass} min-w-0 flex-1`}
      />
      {name && <input type="hidden" name={name} value={joinPhone(code, local)} />}
    </div>
  );
}
