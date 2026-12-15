import { authedRoute, Errors } from "@/server/http";
import { getDoctor } from "@/server/clinic/clinic.repo";
import { slotLabel } from "@/server/clinic/clock";
import { saveChatMessage } from "@/server/clinic/chat.repo";
import { planBook, planCancel, planReschedule } from "@/server/clinic/planner";
import {
  proposeRequestSchema,
  type ProposeResult,
} from "@/shared/schemas/clinic";

export const POST = authedRoute(
  { body: proposeRequestSchema },
  async ({ user, body }): Promise<ProposeResult> => {
    let result: ProposeResult;
    if (body.kind === "BOOK") {
      if (!body.doctorId || !body.date || !body.time) {
        throw Errors.badRequest("doctorId, date and time are required to book");
      }
      result = await planBook(user, {
        ...body,
        doctorId: body.doctorId,
        date: body.date,
        time: body.time,
      });
    } else if (body.kind === "RESCHEDULE") {
      result = await planReschedule(user, body);
    } else {
      result = await planCancel(user, body);
    }
    const doctor =
      result.status === "REJECTED" &&
      result.reasonCode === "SLOT_TAKEN" &&
      body.doctorId
        ? await getDoctor(body.doctorId)
        : null;
    // The chat service already persists its own cards. Keep direct reviews visible on reload too.
    await saveChatMessage(
      user.id,
      result.status === "CARD"
        ? { role: "assistant", text: result.card.summary, card: result.card }
        : { role: "assistant", text: result.message, options: result.options },
      undefined,
      doctor && body.date && body.time
        ? {
            doctorId: doctor.id,
            doctorName: doctor.name,
            date: body.date,
            time: body.time,
            label: slotLabel(body.date, body.time),
          }
        : undefined,
    );
    return result;
  },
  ["PATIENT"],
);
