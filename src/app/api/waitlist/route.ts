import { z } from "zod";
import { authedRoute, Errors } from "@/server/http";
import { waitlist } from "@/server/clinic/waitlist";
import { getDoctor } from "@/server/clinic/clinic.repo";
import { validateSlot } from "@/server/clinic/rules";
import { query } from "@/server/db";

export const GET = authedRoute({}, ({ user }) => waitlist(user.id), [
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
    const params = [user.id, doctorId, date, time];
    if (leave) {
      await query(
        "DELETE FROM waitlist WHERE patient_id=$1 AND doctor_id=$2 AND appt_date=$3 AND appt_time=$4",
        params,
      );
    } else {
      const doctor = await getDoctor(doctorId);
      if (!doctor || validateSlot(doctor, date, time))
        throw Errors.badRequest("Choose a future clinic slot.");
      const rows = await query(
        `INSERT INTO waitlist(patient_id,doctor_id,appt_date,appt_time)
 SELECT $1,$2,$3,$4 WHERE EXISTS(SELECT 1 FROM appointments WHERE doctor_id=$2 AND appt_date=$3 AND appt_time=$4 AND status='BOOKED' AND patient_id<>$1)
 ON CONFLICT(patient_id,doctor_id,appt_date,appt_time) DO UPDATE SET doctor_id=excluded.doctor_id RETURNING id`,
        params,
      );
      if (!rows.length)
        throw Errors.conflict(
          "This slot is not eligible. Refresh availability.",
        );
    }
    return { ok: true };
  },
  ["PATIENT"],
);
