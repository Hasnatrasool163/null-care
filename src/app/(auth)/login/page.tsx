import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/server/auth/current-user";
import { ROLE_HOME } from "@/shared/schemas/auth";

export const metadata = { title: "Sign in" };

export default async function Page() {
  const user = await getCurrentUser();
  if (user) redirect(ROLE_HOME[user.role]);
  return <AuthForm />;
}
