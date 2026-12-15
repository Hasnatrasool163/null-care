import { Staff } from "@/components/staff";
import { requireRole } from "@/server/auth/current-user";

export const metadata = { title: "Reception" };

export default async function Page() {
  await requireRole(["RECEPTION"]);
  return <Staff />;
}
