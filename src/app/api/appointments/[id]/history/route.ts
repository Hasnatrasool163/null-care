import { assertUuid, authedRoute, Errors } from "@/server/http";
import { getAppointmentFor } from "@/server/clinic/appointment.service";
import { listChangeLog } from "@/server/clinic/clinic.repo";

// RECEPTION: any appointment; PATIENT: own only; everyone else (and non-owners) get 404.
export const GET = authedRoute({}, async ({ user, params }) => {
  if (user.role === "DOCTOR") throw Errors.notFound("Appointment not found");
  const a = await getAppointmentFor(user, assertUuid(params.id, "Appointment"));
  return listChangeLog(a.id);
});
