import { requireRole } from "@/server/auth/current-user";

export const metadata = { title: "Chat" };

export default async function Page() {
  await requireRole(["PATIENT"]);
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Chat</h1>
      <p className="text-muted-foreground">Coming soon.</p>
    </div>
  );
}
