import { authedRoute } from "@/server/http";
import { listChatMessages } from "@/server/clinic/chat.repo";

export const GET = authedRoute({}, async ({ user }) => listChatMessages(user.id), ["PATIENT"]);