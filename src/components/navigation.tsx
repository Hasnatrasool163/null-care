"use client";
import { BrandLogo } from "./brand-logo";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  MessageCircle,
  CalendarDays,
  CalendarPlus,
  CalendarClock,
  CalendarX,
  Stethoscope,
  Table2,
  RotateCcw,
  Search,
  Menu,
  CalendarCheck,
  CornerDownLeft,
  LayoutGrid,
  ListChecks,
} from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Kbd } from "./ui/misc";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";
import { ROLE_LABEL, type Role } from "@/shared/schemas/auth";

type Item = readonly [id: string, label: string, icon: typeof MessageCircle, keywords: string, kind: "view" | "action"];

const options = {
  PATIENT: [
    ["chat", "Booking assistant", MessageCircle, "chat messages talk", "view"],
    ["visits", "My appointments", CalendarDays, "visits past cancelled calendar", "view"],
    ["doctors", "Our doctors", Stethoscope, "specialities timings", "view"],
    ["BOOK", "Book a visit", CalendarPlus, "new appointment", "action"],
    ["RESCHEDULE", "Reschedule", CalendarClock, "move change appointment", "action"],
    ["CANCEL", "Cancel a visit", CalendarX, "appointment remove", "action"],
  ],
  RECEPTION: [
    ["table", "Appointments", Table2, "table patients history filters", "view"],
    ["day", "Day schedule", LayoutGrid, "availability slots doctors grid", "view"],
    ["waitlist", "Waitlist", ListChecks, "patients queue reserved offers", "view"],
    ["reset", "Reset demo data", RotateCcw, "restore seed", "action"],
  ],
  DOCTOR: [
    ["schedule", "My schedule", CalendarDays, "upcoming appointments patients", "view"],
    ["today", "Today", CalendarCheck, "daily appointments", "view"],
    ["waitlist", "Waitlist", ListChecks, "patients queue reserved offers", "view"],
  ],
} as const satisfies Record<Role, readonly Item[]>;

type Action = (typeof options)[Role][number][0];
type Handler = (action: Action) => void;
const Commands = createContext<RefObject<Handler | null> | null>(null);
const ActiveView = createContext<(id: string) => void>(() => {});

/** Pages register what each navigation item does. Returns a setter so the page can report its current view. */
export function useNavigation(handler: Handler) {
  const ref = useContext(Commands);
  const setActive = useContext(ActiveView);
  useLayoutEffect(() => {
    if (!ref) return;
    ref.current = handler;
    return () => {
      ref.current = null;
    };
  }, [handler, ref]);
  return setActive;
}

export function Navigation({
  role,
  children,
  account,
  status,
}: {
  role: Role;
  children: ReactNode;
  account: ReactNode;
  status?: ReactNode;
}) {
  const handler = useRef<Handler | null>(null);
  const items = options[role] as readonly Item[];
  const [active, setActive] = useState<string>(items[0][0]);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector('[role="dialog"]')) setSearch(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  function run(id: string, kind: Item[4]) {
    setSearch(false);
    setMenu(false);
    setQuery("");
    if (kind === "view") setActive(id);
    requestAnimationFrame(() => handler.current?.(id as Action));
  }

  const matches = items.filter(([, label, , keywords]) =>
    query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((w) => (label + " " + keywords).toLowerCase().includes(w)),
  );

  function list(where: "rail" | "menu") {
    const views = items.filter((i) => i[4] === "view");
    const actions = items.filter((i) => i[4] === "action");
    const row = ([id, label, Icon, , kind]: Item) => {
      const on = kind === "view" && active === id;
      return (
        <button
          key={id}
          aria-current={on ? "page" : undefined}
          className={cn(
            "group relative flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition-colors",
            on
              ? "bg-card text-foreground shadow-elev-2"
              : "text-foreground/70 hover:bg-card/70 hover:text-foreground",
          )}
          onClick={() => run(id, kind)}
        >
          {on && (
            <span aria-hidden="true" className="bg-primary absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full" />
          )}
          <Icon size={18} className={on ? "text-primary" : "text-muted-foreground group-hover:text-foreground"} />
          {label}
        </button>
      );
    };
    return (
      <div className={cn("space-y-5", where === "menu" && "pb-2")}>
        <div className="space-y-1">
          <p className="eyebrow px-3 pb-1">Workspace</p>
          {views.map(row)}
        </div>
        {!!actions.length && (
          <div className="space-y-1">
            <p className="eyebrow px-3 pb-1">Quick actions</p>
            {actions.map(row)}
          </div>
        )}
      </div>
    );
  }

  return (
    <Commands.Provider value={handler}>
      <ActiveView.Provider value={setActive}>
      <div className="flex h-dvh overflow-hidden">
        <nav
          aria-label="Workspace"
          className="bg-sidebar hidden w-64 shrink-0 flex-col border-r lg:flex"
        >
          <div className="flex items-center gap-2.5 px-5 pt-6 pb-7">
            <BrandLogo className="size-9" />
            <div className="min-w-0">
              <p className="font-display text-[19px] leading-none font-medium">{BRAND.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">Family Clinic · Islamabad</p>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3">{list("rail")}</div>
          <div className="m-3 rounded-lg border border-dashed p-3">
            <p className="eyebrow">Signed in as</p>
            <p className="mt-1 text-sm font-medium">{ROLE_LABEL[role]}</p>
            <p className="text-muted-foreground mt-2 flex items-center gap-1.5 text-xs">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
              to jump anywhere
            </p>
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="bg-background/85 sticky top-0 z-20 flex min-w-0 items-center gap-2 border-b px-3 py-2.5 backdrop-blur-md sm:gap-3 sm:px-6">
            <Dialog open={menu} onOpenChange={setMenu}>
              <DialogTrigger
                className="bg-card hover:bg-muted grid size-10 shrink-0 place-items-center rounded-md border lg:hidden"
                aria-label="Open navigation"
              >
                <Menu size={18} />
              </DialogTrigger>
              <DialogContent title={BRAND.name} description={ROLE_LABEL[role] + " workspace"}>
                {list("menu")}
              </DialogContent>
            </Dialog>
            <BrandLogo className="size-8 shrink-0 lg:hidden" />

            <Dialog
              open={search}
              onOpenChange={(v) => {
                setSearch(v);
                setQuery("");
                setCursor(0);
              }}
            >
              <DialogTrigger
                aria-label="Search workspace"
                className="bg-card text-muted-foreground hover:border-primary/40 hidden h-10 w-full max-w-xs min-w-0 items-center gap-2 rounded-md border px-3 text-sm transition-colors md:flex"
              >
                <Search size={16} className="shrink-0" />
                <span className="truncate">Jump to…</span>
                <span className="ml-auto flex gap-1">
                  <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                </span>
              </DialogTrigger>
              <DialogContent title="Jump to" description={ROLE_LABEL[role] + " · pages and actions"}>
                <div className="relative mb-3">
                  <Search size={16} className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
                  <input
                    type="search"
                    autoFocus
                    aria-label="Search pages and actions"
                    placeholder="Type to filter…"
                    className="control w-full pl-9"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setCursor(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setCursor((c) => Math.min(c + 1, matches.length - 1));
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setCursor((c) => Math.max(c - 1, 0));
                      } else if (e.key === "Enter" && matches[cursor]) {
                        e.preventDefault();
                        run(matches[cursor][0], matches[cursor][4]);
                      }
                    }}
                  />
                </div>
                <div role="listbox" aria-label="Results" className="space-y-1">
                  {matches.map(([id, label, Icon, , kind], i) => (
                    <button
                      key={id}
                      role="option"
                      aria-selected={i === cursor}
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => run(id, kind)}
                      className="aria-selected:bg-accent aria-selected:text-accent-foreground flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium"
                    >
                      <Icon size={17} className="text-primary" />
                      {label}
                      <span className="text-muted-foreground ml-auto text-xs">
                        {kind === "view" ? "Page" : "Action"}
                      </span>
                      {i === cursor && <CornerDownLeft size={14} className="text-muted-foreground" />}
                    </button>
                  ))}
                  {!matches.length && (
                    <p role="status" className="hint px-3 py-6 text-center">
                      Nothing matches “{query}”. Try “book” or “schedule”.
                    </p>
                  )}
                </div>
              </DialogContent>
            </Dialog>

            {status && <div className="hidden min-w-0 items-center gap-3 xl:flex">{status}</div>}
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">{account}</div>
          </header>
          {children}
        </div>
      </div>
      </ActiveView.Provider>
    </Commands.Provider>
  );
}
