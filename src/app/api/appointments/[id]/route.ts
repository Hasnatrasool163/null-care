import { assertUuid, authedRoute } from "@/server/http";
import { getAppointmentFor } from "@/server/clinic/appointment.service";

export const GET = authedRoute({}, async ({ user, params }) =>
  getAppointmentFor(user, assertUuid(params.id, "Appointment")),
);
