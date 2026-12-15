import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/current-user";
import { ROLE_HOME } from "@/shared/schemas/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(user ? ROLE_HOME[user.role] : "/login");
}
