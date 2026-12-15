import { authedRoute, Errors } from "@/server/http";
import { planBook, planCancel, planReschedule } from "@/server/clinic/planner";
import { proposeRequestSchema, type ProposeResult } from "@/shared/schemas/clinic";

export const POST = authedRoute(
  { body: proposeRequestSchema },
  async ({ user, body }): Promise<ProposeResult> => {
    if (body.kind === "BOOK") {
      if (!body.doctorId || !body.date || !body.time) {
        throw Errors.badRequest("doctorId, date and time are required to book");
      }
      return planBook(user, { ...body, doctorId: body.doctorId, date: body.date, time: body.time });
    }
    if (body.kind === "RESCHEDULE") return planReschedule(user, body);
    return planCancel(user, body);
  },
  ["PATIENT"],
);