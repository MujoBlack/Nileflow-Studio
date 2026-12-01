import { BOOKING_EXTRAS, BOOKING_SESSIONS, OPEN_HOURS } from "@/lib/booking";
import { services } from "@/mocks/services";
import { Card, chf, hh } from "@/pages/admin/components/ui";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function PricesPanel() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Sessions (per hour)">
          <ul className="divide-y divide-white/[0.08]">
            {BOOKING_SESSIONS.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 py-2.5 text-[13px]"><span className="text-foreground-800">{s.name}</span><span className="font-display text-foreground-950">{chf(s.rate)}</span></li>
            ))}
          </ul>
        </Card>
        <Card title="Extras">
          <ul className="divide-y divide-white/[0.08]">
            {BOOKING_EXTRAS.map((x) => (
              <li key={x.id} className="flex justify-between gap-3 py-2.5 text-[13px]"><span className="text-foreground-800">{x.name}</span><span className="text-foreground-950">{x.price ? `${chf(x.price)} ${x.unit}` : x.unit}</span></li>
            ))}
          </ul>
        </Card>
        <Card title="Packages (per song)">
          <ul className="divide-y divide-white/[0.08]">
            {services.map((s) => (
              <li key={s.name} className="flex justify-between gap-3 py-2.5 text-[13px]"><span className="text-foreground-800">{s.name}</span><span className="text-foreground-950">{chf(s.price)} {s.unit}</span></li>
            ))}
          </ul>
        </Card>
        <Card title="Opening hours">
          <ul className="divide-y divide-white/[0.08]">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const o = OPEN_HOURS[d];
              return <li key={d} className="flex justify-between gap-3 py-2.5 text-[13px]"><span className="text-foreground-800">{DAYS[d]}</span><span className="text-foreground-950">{o ? `${hh(o.open)}–${hh(o.close)}` : "Closed"}</span></li>;
            })}
          </ul>
        </Card>
      </div>
      <p className="text-[12px] text-foreground-600">These are the prices the website and booking emails use. To change one, ask Claude in this project and it updates the site and the booking system together.</p>
    </div>
  );
}
