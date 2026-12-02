import { formatRange } from "@/lib/booking";

export const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type SendStatus = "idle" | "sending" | "error";

export interface Contact {
  name: string;
  email: string;
  phone: string;
}

export const emptyContact: Contact = { name: "", email: "", phone: "+41 " };

export function contactErrors(c: Contact, phoneRequired: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!c.name.trim()) errors.name = "Add your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) errors.email = "Check your email address.";
  const digits = c.phone.replace(/\D/g, "");
  if (phoneRequired ? digits.length < 9 : digits.length > 4 && digits.length < 9)
    errors.phone = "Add a phone number we can reach you on.";
  return errors;
}

/** Real phone number or empty when only the country code is there. */
export function cleanPhone(phone: string): string {
  return phone.replace(/\D/g, "").length > 4 ? phone.trim() : "";
}

export function prettySlot(iso: string, hour: number, hours: number): string {
  const d = new Date(`${iso}T12:00:00`);
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}, ${formatRange(hour, hours)}`;
}

export function shortDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
}

