"use client";
import { useNavigation } from "./navigation";
import { useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AudioLines,
  CalendarPlus,
  CalendarClock,
  CalendarX2,
  ArrowUpRight,
  Phone,
} from "lucide-react";
import {
  proposeChange,
  confirmPending,
  declinePending,
  getChatHistory,
  streamChat,
} from "@/lib/clinic-api";
import { VisitPicker, type Picker } from "./visit-picker";
import type {
  SlotOption,
  ChatMessage,
  ConfirmationCard,
  ProposeRequest,
} from "@/shared/schemas/clinic";
import { api } from "@/lib/api-client";
import { AssistantActivity } from "./assistant-activity";
import { Composer } from "./composer";
import { WaitButton } from "./waitlist";
import { Visits } from "./visits";
import { Proposal } from "./proposal";
import { ChatSkeleton, Retry } from "./clinic";

function line(
  text: string,
  role: ChatMessage["role"] = "assistant",
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    text,
    role,
    createdAt: new Date().toISOString(),
  };
}
const prompts = [
  {
    icon: CalendarPlus,
    label: "Book a visit",
    kind: "BOOK",
  },
  {
    icon: CalendarClock,
    label: "Reschedule",
    kind: "RESCHEDULE",
  },
  { icon: CalendarX2, label: "Cancel a visit", kind: "CANCEL" },
] as const;
export function Patient({ name }: { name: string }) {
  const [picker, open] = useState<Picker | null>(null);
  const [tab, setTab] = useState(false);
  const [draft, edit] = useState("");
  const [progress, setProgress] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const [completed, setCompleted] = useState<{ id: string; steps: string[] }>();
  const [uncertain, setUncertain] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [slow, setSlow] = useState(false);
  const [jump, setJump] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const client = useQueryClient();
  const busy = !!progress;
  const history = useQuery({
    queryKey: ["conversation"],
    queryFn: getChatHistory,
    staleTime: 0,
    refetchOnWindowFocus: !busy,
    refetchInterval: busy ? false : 15000,
  });
  const messages = history.data ?? [];
  const last = messages.at(-1);
  const interpretations = useQuery({
    queryKey: ["interpretations", last?.id],
    enabled: !!last && !busy,
    queryFn: () =>
      api<Record<string, { chips: string[] | null; slot: SlotOption | null }>>(
        "/api/chat/interpretations",
      ),
  });
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [busy]);
  useEffect(() => {
    const node = panel.current;
    if (node && follow.current) node.scrollTop = node.scrollHeight;
    else if (node && !tab && last) requestAnimationFrame(() => setJump(true));
  }, [last, progress, tab]);
  function append(message: ChatMessage) {
    client.setQueryData<ChatMessage[]>(["conversation"], (old = []) => [
      ...old,
      message,
    ]);
  }
  function fill(text: string) {
    setTab(false);
    edit(text);
    requestAnimationFrame(() => document.getElementById("message")?.focus());
  }
  useNavigation((action) => {
    if (action === "BOOK" || action === "RESCHEDULE" || action === "CANCEL") {
      choose({ kind: action });
      return;
    }
    setTab(action !== "chat");
    setUpdated(false);
    requestAnimationFrame(() => {
      if (action === "chat") document.getElementById("message")?.focus();
      else document.getElementById(action)?.scrollIntoView({ block: "start" });
    });
  });
  function choose(action: Picker) {
    if (busy || uncertain) {
      setTab(false);
      return;
    }
    if (action.visit) {
      const a = action.visit;
      setTab(false);
      edit(
        `${action.kind === "CANCEL" ? "Cancel" : "Reschedule"} my appointment with ${a.doctorName} on ${a.dateLabel} at ${a.time}`,
      );
    }
    if (action.kind === "CANCEL" && action.visit)
      void propose({ kind: "CANCEL", appointmentId: action.visit.id });
    else open(action);
  }
  async function propose(input: ProposeRequest) {
    if (busy) return;
    open(null);
    setTab(false);
    follow.current = true;
    setJump(false);
    setProgress(
      input.kind === "CANCEL"
        ? "Finding your appointment…"
        : "Checking this time…",
    );
    try {
      await client.cancelQueries({ queryKey: ["conversation"] });
      const result = await proposeChange(input);
      if (result.status === "REJECTED" && result.reasonCode === "SLOT_TAKEN") {
        await history.refetch();
        return;
      }
      append(
        result.status === "CARD"
          ? { ...line(result.card.summary), card: result.card }
          : { ...line(result.message), options: result.options },
      );
    } catch {
      setUncertain(true);
    } finally {
      setSteps([]);
      setProgress("");
      setSlow(false);
    }
  }
  async function check() {
    setProgress("Checking your appointments…");
    const [h, v] = await Promise.all([
      history.refetch(),
      client
        .refetchQueries({ queryKey: ["visits"] }, { throwOnError: true })
        .then(
          () => true,
          () => false,
        ),
    ]);
    setUncertain(h.isError || !v);
    setProgress("");
    setSlow(false);
  }
  async function request(text: string, card?: ConfirmationCard, yes = false) {
    if (busy || uncertain) return;
    follow.current = true;
    setJump(false);
    void client.cancelQueries(
      { queryKey: ["conversation"] },
      { silent: true, revert: false },
    );
    setSteps([]);
    setProgress(
      card
        ? yes
          ? "Saving your change…"
          : "Keeping your appointments unchanged…"
        : "Sending your message…",
    );
    try {
      if (card) {
        const result = await (yes
          ? confirmPending(card.pendingId)
          : declinePending(card.pendingId));
        client.setQueryData<ChatMessage[]>(["conversation"], (old = []) =>
          old.map((m) =>
            m.card?.pendingId === card.pendingId
              ? {
                  ...m,
                  card: {
                    ...m.card,
                    state:
                      result.status === "DONE"
                        ? "CONFIRMED"
                        : result.status === "DECLINED"
                          ? "DECLINED"
                          : "FAILED",
                  },
                }
              : m,
          ),
        );
        append({
          ...line(result.message),
          options: result.status === "REJECTED" ? result.options : undefined,
        });
        if (result.status === "DONE") setUpdated(true);
      } else {
        append(line(text, "user"));
        const observed = new Set<string>();
        await streamChat(
          text,
          (event) => {
            if (event.type === "status") {
              observed.add(event.text);
              setSteps([...observed]);
              setProgress(event.text);
            } else if (event.type === "message") {
              setCompleted({ id: event.message.id, steps: [...observed] });
              append(event.message);
              if (last?.card?.state === "PENDING") {
                void history.refetch();
              }
            } else {
              append({ ...line(event.text), kind: "ERROR" });
              if (last?.card?.state === "PENDING") setUncertain(true);
            }
          },
          AbortSignal.timeout(60000),
        );
      }
      setSteps([]);
      setProgress("Refreshing appointments…");
      void client.invalidateQueries({ queryKey: ["waitlist"] });
      if (card) void history.refetch();
      const before = client.getQueryData(["visits"]);
      await client.invalidateQueries({ queryKey: ["visits"] });
      if (before && before !== client.getQueryData(["visits"]))
        setUpdated(true);
    } catch {
      setUncertain(true);
    } finally {
      setSteps([]);
      setProgress("");
      setSlow(false);
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)] lg:gap-6">
      {picker && (
        <VisitPicker
          action={picker}
          close={() => open(null)}
          submit={propose}
        />
      )}
      <div className="flex gap-2 lg:hidden">
        {["Chat", "My appointments"].map((t, i) => (
          <button
            key={t}
            className="action aria-pressed:bg-primary flex-1 whitespace-nowrap aria-pressed:text-white"
            aria-pressed={tab === !!i}
            onClick={() => {
              setTab(!!i);
              setUpdated(false);
            }}
          >
            {t}
            {!!i && updated ? (
              <span
                aria-label="Updated"
                className="size-2 rounded-full bg-current"
              />
            ) : null}
          </button>
        ))}
      </div>
      <section
        className={
          "surface relative min-h-0 flex-1 flex-col lg:flex " +
          (tab ? "hidden" : "flex")
        }
      >
        <header className="lineup border-b px-3 py-3 sm:px-6 sm:py-5">
          <span className="tag hidden size-10 justify-center sm:flex">
            <AudioLines size={21} />
          </span>
          <div>
            <h1 className="heading text-base sm:text-lg">Booking assistant</h1>
            <p className="hint hidden text-xs sm:block">
              ShifaCare Family Clinic · Islamabad
            </p>
          </div>
          {messages.length > 0 && last?.kind !== "EMERGENCY" && (
            <button
              className="action ml-auto shrink-0"
              disabled={busy || uncertain}
              onClick={() => choose({ kind: "BOOK" })}
            >
              Book a visit
            </button>
          )}
        </header>
        <div
          ref={panel}
          onScroll={(e) => {
            const n = e.currentTarget;
            follow.current = n.scrollHeight - n.clientHeight - n.scrollTop < 60;
            if (follow.current) setJump(false);
          }}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-7"
        >
          {history.isPending ? (
            <ChatSkeleton />
          ) : history.isError ? (
            <Retry what="your conversation" retry={() => history.refetch()} />
          ) : !messages.length ? (
            <div className="my-auto max-w-lg self-center py-4">
              <div className="bg-primary mb-5 grid size-14 place-items-center rounded-2xl text-white">
                <AudioLines size={30} />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Hello, {name.split(" ")[0]}.
              </h2>
              <p className="text-muted-foreground mt-2 mb-6">
                How can I help with your appointment today?
              </p>
              <div className="space-y-2">
                {prompts.map(({ icon: Icon, label, kind }) => (
                  <button
                    key={label}
                    className="action min-h-12 w-full justify-start gap-3"
                    onClick={() => choose({ kind })}
                  >
                    <Icon className="text-primary" size={18} />
                    {label}
                    <ArrowUpRight
                      size={16}
                      className="text-muted-foreground ml-auto"
                    />
                  </button>
                ))}
              </div>
              <button
                className="hint mt-4 text-left hover:underline"
                onClick={() => fill("Parson busy hoon, Friday kar do")}
              >
                Try Roman Urdu · “Parson busy hoon, Friday kar do”
              </button>
            </div>
          ) : (
            <div
              role="log"
              className="space-y-5 text-[15px] leading-relaxed wrap-anywhere"
            >
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <p
                    key={m.id}
                    className="bg-primary ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm px-4 py-3 whitespace-pre-wrap text-white"
                  >
                    {m.text}
                  </p>
                ) : (
                  <div key={m.id} className="flex items-start gap-2">
                    <span className="tag size-8 shrink-0 justify-center p-0">
                      <AudioLines size={17} />
                    </span>
                    <div className="max-w-xl min-w-0">
                      {m.kind === "EMERGENCY" ? (
                        <div role="alert" className="fail space-y-2">
                          <strong>Seek emergency help now</strong>
                          <p>{m.text}</p>
                          <a href="tel:1122" className="action danger">
                            <Phone size={15} />
                            Call 1122
                          </a>
                        </div>
                      ) : (
                        <>
                          {completed?.id === m.id &&
                            completed.steps.length > 1 && (
                              <details className="text-muted-foreground mb-2 text-xs">
                                <summary>
                                  Assistant activity · {completed.steps.length}{" "}
                                  steps
                                </summary>
                                <ol className="border-primary/30 mt-2 space-y-1 border-l-2 pl-3">
                                  {completed.steps.map((step) => (
                                    <li key={step}>
                                      {step.replace(/(\.{3}|…)$/, "")}
                                    </li>
                                  ))}
                                </ol>
                              </details>
                            )}
                          <p
                            className={
                              m.kind === "ERROR"
                                ? "fail"
                                : "bg-muted rounded-2xl rounded-tl-sm px-4 py-3 whitespace-pre-wrap"
                            }
                          >
                            {m.text}
                          </p>
                          {interpretations.data?.[m.id]?.chips && (
                            <div className="hint mt-2 flex flex-wrap items-center gap-1">
                              Understood as
                              {interpretations.data[m.id].chips?.map((chip) => (
                                <span className="tag" key={chip}>
                                  {chip}
                                </span>
                              ))}
                            </div>
                          )}
                          {m === last && interpretations.data?.[m.id]?.slot && (
                            <WaitButton
                              slot={interpretations.data[m.id].slot!}
                            />
                          )}
                          {m.card && (
                            <Proposal
                              card={m.card}
                              active={m === last && !uncertain}
                              disabled={busy}
                              decide={(yes) => request("", m.card, yes)}
                            />
                          )}
                          {m === last && !uncertain && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {m.options?.map((s) => (
                                <button
                                  key={s.doctorId + s.date + s.time}
                                  disabled={busy}
                                  className="action text-primary"
                                  onClick={() =>
                                    choose({
                                      kind: s.action ?? "BOOK",
                                      doctorId: s.doctorId,
                                      option: s,
                                    })
                                  }
                                >
                                  {s.label}
                                </button>
                              ))}
                              {m.quickReplies?.map((t) => (
                                <button
                                  key={t}
                                  disabled={busy}
                                  className="action"
                                  onClick={() => request(t)}
                                >
                                  {t}
                                </button>
                              ))}
                              {m.kind === "ERROR" &&
                                messages[i - 1]?.role === "user" && (
                                  <button
                                    className="action"
                                    disabled={busy}
                                    onClick={() => fill(messages[i - 1].text)}
                                  >
                                    Edit and retry
                                  </button>
                                )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </div>
        <AssistantActivity progress={progress} steps={steps} slow={slow} />
        {jump && (
          <button
            className="action self-center"
            onClick={() => {
              follow.current = true;
              setJump(false);
              panel.current?.scrollTo(0, panel.current.scrollHeight);
            }}
          >
            Latest message ↓
          </button>
        )}
        {uncertain && (
          <div className="fail mx-3">
            We couldn’t verify the result.{" "}
            <button disabled={busy} className="underline" onClick={check}>
              Check appointments again
            </button>
          </div>
        )}
        <Composer
          draft={draft}
          edit={edit}
          busy={busy || uncertain || !history.data}
          visible={
            !picker &&
            (!tab ||
              (typeof window !== "undefined" &&
                window.matchMedia("(min-width: 1024px)").matches))
          }
          send={() => {
            request(draft.trim());
            edit("");
          }}
        />
      </section>
      <aside
        className={
          "min-h-0 overflow-y-auto pb-2 lg:block " + (tab ? "block" : "hidden")
        }
      >
        <Visits ask={choose} />
      </aside>
    </div>
  );
}
