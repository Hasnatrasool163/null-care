import { publicRoute } from "@/server/http";
import { listDoctors } from "@/server/clinic/clinic.repo";
import { clinicNowTime, clinicToday, dateLabel } from "@/server/clinic/clock";
import type { ClinicInfo } from "@/shared/schemas/clinic";

export const GET = publicRoute({}, async (): Promise<ClinicInfo> => {
  const today = clinicToday();
  return { today, todayLabel: dateLabel(today), nowTime: clinicNowTime(), doctors: await listDoctors() };
});