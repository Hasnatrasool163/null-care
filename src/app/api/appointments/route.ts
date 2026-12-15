import { authedRoute } from "@/server/http";
import { listAppointmentsFor } from "@/server/clinic/appointment.service";
import { appointmentFilterSchema } from "@/shared/schemas/clinic";

export const GET = authedRoute({ query: appointmentFilterSchema }, async ({ user, query }) =>
  listAppointmentsFor(user, query),
);