"use client";
import { useNavigation } from "./navigation";
import { useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlus,
  CalendarClock,
  CalendarX2,
  ArrowRight,
  ArrowDown,
  Phone,
  ShieldAlert,
  RotateCcw,
  Siren,
  ChevronDown,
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
import { AssistantMark } from "./assistant-mark";
import { Button } from "./ui/button";
import { useUnsaved } from "@/lib/unsaved";
import { gsap, reduced, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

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
  { icon: CalendarPlus, label: "Book a visit", hint: "Pick a doctor and a free 30-minute slot", kind: "BOOK" },
  { icon: CalendarClock, label: "Reschedule", hint: "Move a visit, keep the same doctor", kind: "RESCHEDULE" },
  { icon: CalendarX2, label: "Cancel a visit", hint: "Release a time you can’t make", kind: "CANCEL" },
] as const;
const examples = [
  "Book Dr. Nadia on Friday at 11",
  "When is the dentist free next week?",
  "Parson busy hoon, Friday kar do",
];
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
  const log = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null);
  useUnsaved(!!draft.trim(), "an unsent message");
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
  useGSAP(
    () => {
      const id = last?.id ?? null;
      const first = seen.current === null;
      seen.current = id;
      if (first || !id || reduced()) return;
      const el = log.current?.querySelector<HTMLElement>(`[data-msg="${id}"]`);
      if (!el) return;
      const mine = el.dataset.role === "user";
      gsap.fromTo(
        el,
        { autoAlpha: 0, y: 14, x: mine ? 18 : 0, scale: 0.98 },
        { autoAlpha: 1, y: 0, x: 0, scale: 1, duration: 0.5, ease: "power3.out", clearProps: "transform" },
      );
      gsap.fromTo(
        el.querySelectorAll("[data-pop]"),
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.05, delay: 0.15, ease: "power2.out" },
      );
    },
    { dependencies: [last?.id] },
  );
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
  const setActive = useNavigation((action) => {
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
  const first = name.split(" ")[0];
  function showTab(apps: boolean) {
    setTab(apps);
    setUpdated(false);
    setActive(apps ? "visits" : "chat");
  }
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)] lg:gap-6">
      {picker && <VisitPicker action={picker} close={() => open(null)} submit={propose} />}
      <div className="bg-muted grid shrink-0 grid-cols-2 gap-1 rounded-lg p-1 lg:hidden" role="group" aria-label="Show">
        {["Chat", "My appointments"].map((t, i) => (
          <button
            key={t}
            className="text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-elev-2 flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all"
            aria-pressed={tab === !!i}
            onClick={() => showTab(!!i)}
          >
            {t}
            {!!i && updated ? (
              <span aria-label="Updated" className="bg-sun size-2 rounded-full ring-2 ring-sun/30" />
            ) : null}
          </button>
        ))}
      </div>
      <section
        aria-label="Conversation with the booking assistant"
        className={cn("surface relative min-h-0 flex-1 flex-col overflow-hidden lg:flex", tab ? "hidden" : "flex")}
      >
        <header className="flex min-w-0 shrink-0 items-center gap-3 border-b px-3 py-3 sm:px-6 sm:py-4">
          <AssistantMark thinking={busy} className="size-10 p-[10px]" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-lg leading-tight font-medium sm:text-xl">Booking assistant</h1>
            <p className="text-muted-foreground flex items-center gap-1.5 truncate text-xs">
              <span className={cn("size-1.5 shrink-0 rounded-full", busy ? "bg-sun" : "bg-success")} aria-hidden="true" />
              {busy ? "Working on your request" : "Replies in English or Roman Urdu"}
            </p>
          </div>
          {messages.length > 0 && last?.kind !== "EMERGENCY" && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy || uncertain}
              onClick={() => choose({ kind: "BOOK" })}
            >
              <CalendarPlus size={15} aria-hidden="true" />
              Book a visit
            </Button>
          )}
        </header>
        <div
          ref={panel}
          onScroll={(e) => {
            const n = e.currentTarget;
            follow.current = n.scrollHeight - n.clientHeight - n.scrollTop < 60;
            if (follow.current) setJump(false);
          }}
          className="paper-grid flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 py-5 sm:px-6"
        >
          {history.isPending ? (
            <ChatSkeleton />
          ) : history.isError ? (
            <Retry what="your conversation" retry={() => history.refetch()} />
          ) : !messages.length ? (
            <div className="animate-page-in my-auto w-full max-w-xl self-center py-4">
              <p className="eyebrow">ShifaCare Family Clinic · Islamabad</p>
              <h2 className="font-display mt-3 text-4xl leading-[1.05] font-medium sm:text-5xl">
                Hello, {first}.
                <span className="text-muted-foreground block italic">What can I sort out for you?</span>
              </h2>
              <div className="mt-7 grid gap-2 sm:grid-cols-3">
                {prompts.map(({ icon: Icon, label, hint, kind }) => (
                  <button
                    key={label}
                    className="group bg-card hover:border-primary/50 hover:shadow-elev-2 flex min-h-14 items-center gap-3 rounded-xl border p-3 text-left transition-all motion-safe:hover:-translate-y-0.5 sm:flex-col sm:items-start sm:p-4"
                    onClick={() => choose({ kind })}
                  >
                    <span className="bg-accent text-accent-foreground group-hover:bg-primary group-hover:text-primary-foreground grid size-9 shrink-0 place-items-center rounded-lg transition-colors">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{label}</span>
                      <span aria-hidden="true" className="text-muted-foreground block text-xs leading-snug">{hint}</span>
                    </span>
                    <ArrowRight size={16} className="text-muted-foreground shrink-0 sm:hidden" aria-hidden="true" />
                  </button>
                ))}
              </div>
              <p className="eyebrow mt-7">Or just say it</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {examples.map((t) => (
                  <button
                    key={t}
                    className="bg-card hover:border-primary/50 hover:text-primary rounded-full border px-3 py-1.5 text-left text-[13px] transition-colors"
                    onClick={() => fill(t)}
                  >
                    “{t}”
                  </button>
                ))}
              </div>
              <p className="text-muted-foreground mt-6 flex items-start gap-2 text-xs">
                <ShieldAlert size={14} className="mt-px shrink-0" aria-hidden="true" />
                Nothing is booked until you confirm. I can’t give medical advice. In an emergency call 1122.
              </p>
            </div>
          ) : (
            <div ref={log} role="log" className="space-y-5 text-[15px] leading-relaxed">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={m.id} data-msg={m.id} data-role="user" className="flex justify-end pl-8 sm:pl-16">
                    <p className="bg-ink text-background w-fit max-w-full rounded-2xl rounded-br-md px-4 py-2.5 whitespace-pre-wrap">
                      {m.text}
                    </p>
                  </div>
                ) : (
                  <div key={m.id} data-msg={m.id} className="flex items-start gap-2.5 pr-2 sm:gap-3 sm:pr-10">
                    <AssistantMark className="mt-0.5" />
                    <div className="min-w-0 flex-1 sm:max-w-[34rem]">
                      {m.kind === "EMERGENCY" ? (
                        <div role="alert" className="border-destructive/40 bg-destructive/8 overflow-hidden rounded-xl border">
                          <div className="bg-destructive flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white">
                            <Siren size={16} aria-hidden="true" />
                            Seek emergency help now
                          </div>
                          <div className="space-y-3 p-4">
                            <p>{m.text}</p>
                            <a
                              href="tel:1122"
                              className="bg-destructive inline-flex h-12 w-full items-center justify-center gap-2 rounded-md px-5 font-semibold text-white sm:w-auto"
                            >
                              <Phone size={17} aria-hidden="true" />
                              Call 1122
                            </a>
                          </div>
                        </div>
                      ) : (
                        <>
                          {completed?.id === m.id && completed.steps.length > 1 && (
                            <details className="group text-muted-foreground mb-1.5 text-xs">
                              <summary className="inline-flex list-none items-center gap-1 hover:text-foreground [&::-webkit-details-marker]:hidden">
                                Assistant activity · {completed.steps.length} steps
                                <ChevronDown size={13} className="transition-transform group-open:rotate-180" aria-hidden="true" />
                              </summary>
                              <ol className="border-primary/30 mt-2 space-y-1 border-l-2 pl-3">
                                {completed.steps.map((step) => (
                                  <li key={step}>{step.replace(/(\.{3}|…)$/, "")}</li>
                                ))}
                              </ol>
                            </details>
                          )}
                          <p
                            className={
                              m.kind === "ERROR"
                                ? "fail"
                                : "bg-card shadow-elev-1 w-fit max-w-full rounded-2xl rounded-tl-md border px-4 py-2.5 whitespace-pre-wrap"
                            }
                          >
                            {m.text}
                          </p>
                          {interpretations.data?.[m.id]?.chips && (
                            <div data-pop className="text-muted-foreground mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                              Understood as
                              {interpretations.data[m.id].chips?.map((chip) => (
                                <span className="tag tag-muted time !h-5 !text-[11px]" key={chip}>
                                  {chip}
                                </span>
                              ))}
                            </div>
                          )}
                          {m === last && interpretations.data?.[m.id]?.slot && (
                            <div data-pop className="mt-2">
                              <WaitButton slot={interpretations.data[m.id].slot!} />
                            </div>
                          )}
                          {m.card && (
                            <div data-pop>
                              <Proposal
                                card={m.card}
                                active={m === last && !uncertain}
                                disabled={busy}
                                decide={(yes) => request("", m.card, yes)}
                                recheck={() =>
                                  choose(
                                    m.card!.kind === "CANCEL" ? { kind: "CANCEL" } : { kind: m.card!.kind === "BOOK" ? "BOOK" : "RESCHEDULE" },
                                  )
                                }
                              />
                            </div>
                          )}
                          {m === last && !uncertain && (!!m.options?.length || !!m.quickReplies?.length || m.kind === "ERROR") && (
                            <div data-pop className="mt-2.5 flex flex-wrap gap-2">
                              {m.options?.map((s) => (
                                <button
                                  key={s.doctorId + s.date + s.time}
                                  disabled={busy}
                                  className="bg-card border-primary/35 text-primary hover:bg-accent time inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors disabled:opacity-50"
                                  onClick={() =>
                                    choose({ kind: s.action ?? "BOOK", doctorId: s.doctorId, option: s })
                                  }
                                >
                                  {s.label}
                                </button>
                              ))}
                              {m.quickReplies?.map((t) => (
                                <Button key={t} size="sm" variant="outline" className="rounded-full" disabled={busy} onClick={() => request(t)}>
                                  {t}
                                </Button>
                              ))}
                              {m.kind === "ERROR" && messages[i - 1]?.role === "user" && (
                                <Button size="sm" variant="outline" disabled={busy} onClick={() => fill(messages[i - 1].text)}>
                                  <RotateCcw size={14} aria-hidden="true" />
                                  Edit and retry
                                </Button>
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
          <Button
            size="sm"
            variant="ink"
            className="animate-page-in shadow-elev-3 absolute bottom-28 left-1/2 z-10 -translate-x-1/2 rounded-full"
            onClick={() => {
              follow.current = true;
              setJump(false);
              panel.current?.scrollTo({ top: panel.current.scrollHeight, behavior: "smooth" });
            }}
          >
            <ArrowDown size={14} aria-hidden="true" />
            New message
          </Button>
        )}
        {uncertain && (
          <div role="alert" className="bg-sun-soft text-sun-foreground mx-3 mt-2 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2.5 text-sm sm:mx-6">
            <span className="min-w-0 flex-1">
              <strong className="font-semibold">We couldn’t verify the result.</strong> Your last known
              appointments are shown. Nothing will be repeated automatically.
            </span>
            <Button size="sm" variant="outline" loading={busy} onClick={check}>
              Check appointments again
            </Button>
          </div>
        )}
        <Composer
          draft={draft}
          edit={edit}
          busy={busy || uncertain || !history.data}
          visible={
            !picker &&
            (!tab || (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches))
          }
          send={() => {
            request(draft.trim());
            edit("");
          }}
        />
      </section>
      <aside
        aria-label="Your appointments and doctors"
        className={cn("min-h-0 overflow-x-hidden overflow-y-auto pb-2 lg:block", tab ? "block" : "hidden")}
      >
        <Visits ask={choose} />
      </aside>
    </div>
  );
}
