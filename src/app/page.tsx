import { Landing } from "@/components/landing";
import { getCurrentUser } from "@/server/auth/current-user";
import { listDoctors } from "@/server/clinic/clinic.repo";
import { clinicToday, dateLabel } from "@/server/clinic/clock";
import type { Doctor } from "@/shared/schemas/clinic";

export const dynamic = "force-dynamic";

const FALLBACK_DOCTORS: Doctor[] = [
  {
    id: "fallback-nadia",
    name: "Dr. Nadia Rehman",
    speciality: "General Physician",
    workingDays: [1, 2, 3, 4, 5],
    startTime: "10:00",
    endTime: "13:00",
  },
  {
    id: "fallback-kashif",
    name: "Dr. Kashif Mir",
    speciality: "Dentist",
    workingDays: [1, 3, 5],
    startTime: "14:00",
    endTime: "17:00",
  },
  {
    id: "fallback-amna",
    name: "Dr. Amna Farooq",
    speciality: "Paediatrician",
    workingDays: [2, 4],
    startTime: "10:00",
    endTime: "14:00",
  },
];

export default async function Home() {
  const [user, doctors] = await Promise.all([
    getCurrentUser().catch(() => null),
    listDoctors().catch(() => FALLBACK_DOCTORS),
  ]);
  const todayLabel = dateLabel(clinicToday());
  return (
    <Landing
      user={user}
      doctors={doctors.length ? doctors : FALLBACK_DOCTORS}
      todayLabel={todayLabel}
    />
  );
}
