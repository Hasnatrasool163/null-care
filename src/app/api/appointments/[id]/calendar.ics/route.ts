import { assertUuid, authedRoute, Errors } from "@/server/http";
import { getAppointmentFor } from "@/server/clinic/appointment.service";
import { buildIcs } from "@/server/clinic/query.service";

export const GET = authedRoute({}, async ({ user, params }) => {
  if (user.role === "DOCTOR") throw Errors.notFound("Appointment not found");
  const a = await getAppointmentFor(user, assertUuid(params.id, "Appointment"));
  return new Response(buildIcs(a), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="appointment-${a.date}.ics"`,
      "Cache-Control": "no-store",
    },
  });
});
