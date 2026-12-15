import { Staff } from "@/components/staff";
import { requireRole } from "@/server/auth/current-user";

export const metadata = { title: "Schedule" };

export default async function Page() {
  const user = await requireRole(["DOCTOR"]);
  return <Staff doctor={user.name} />;
}
