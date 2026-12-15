"use client";
import { groups, emailOf } from "@/components/demo-accounts";
import { AppShell } from "@/components/app-shell";
import { Patient } from "@/components/patient";
import { Staff } from "@/components/staff";
import { notFound } from "next/navigation";
import { USE_MOCKS } from "@/lib/clinic-api";
export function Preview({ account }: { account: string }) {
  const name = Object.values(groups)
    .flat()
    .find((n) => emailOf(n) === account + "@shifacare.example");
  if (!name || !USE_MOCKS) notFound();
  const role = groups.Patients.includes(name)
    ? "PATIENT"
    : groups.Doctors.includes(name)
      ? "DOCTOR"
      : "RECEPTION";
  return (
    <AppShell preview user={{ id: account, name, role, email: emailOf(name) }}>
      {role === "PATIENT" ? (
        <Patient name={name} />
      ) : (
        <Staff doctor={role === "DOCTOR" ? name : undefined} />
      )}
    </AppShell>
  );
}
