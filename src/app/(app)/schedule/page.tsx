import { requireRole } from "@/server/auth/current-user";

export const metadata = { title: "Schedule" };

export default async function Page() {
  await requireRole(["DOCTOR"]);
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Schedule</h1>
      <p className="text-muted-foreground">Coming soon.</p>
    </div>
  );
}
