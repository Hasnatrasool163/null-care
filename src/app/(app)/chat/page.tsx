import { requireRole } from "@/server/auth/current-user";
import { Patient } from "@/components/patient";
export const metadata = { title: "Booking assistant" };
export default async function Page() {
  const user = await requireRole(["PATIENT"]);
  return <Patient name={user.name} />;
}
