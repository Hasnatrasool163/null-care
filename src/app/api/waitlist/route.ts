import { z } from "zod";
import { authedRoute, Errors } from "@/server/http";
import { getDoctor } from "@/server/clinic/clinic.repo";
import { validateSlot } from "@/server/clinic/rules";
import { joinWaitlist, leaveWaitlist, listPatientWaitlist } from "@/server/clinic/waitlist";

export const GET = authedRoute({}, ({ user }) => listPatientWaitlist(user.id), [
  "PATIENT",
]);
const body = z.object({
  doctorId: z.string().uuid(),
  date: z.iso.date(),
  time: z.iso.time({ precision: -1 }),
  confirm: z.literal(true),
  leave: z.boolean().optional(),
});
export const POST = authedRoute(
  { body },
  async ({ user, body }) => {
    const { doctorId, date, time, leave } = body;
    const doctor = await getDoctor(doctorId);
    if (!doctor || validateSlot(doctor, date, time))
      throw Errors.badRequest("Choose a future clinic slot.");
    return leave
      ? leaveWaitlist(user.id, doctorId, date, time)
      : joinWaitlist(user.id, doctorId, date, time);
  },
  ["PATIENT"],
);
