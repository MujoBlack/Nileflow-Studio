import type { AdminMember } from "@/lib/adminApi";
import { Card } from "@/pages/admin/components/ui";

export default function TeamPanel({ admins, me }: { admins: AdminMember[]; me: string }) {
  return (
    <div className="max-w-[760px]">
      <Card title="Who can sign in">
        <ul className="divide-y divide-white/[0.08]">
          {admins.map((a) => (
            <li key={a.email} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-500/[0.14] font-display text-[13px] text-primary-500">
                {(a.name || a.email).charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] text-foreground-950">{a.name || "No display name"}{a.email.toLowerCase() === me.toLowerCase() && <span className="ml-2 text-[11px] text-primary-500">you</span>}</p>
                <p className="truncate text-[12px] text-foreground-600">{a.email}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
