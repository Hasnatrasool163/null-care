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
  ArrowUpRight,
} from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { ROLE_LABEL, type Role } from "@/shared/schemas/auth";

const options = {
  PATIENT: [
    ["chat", "Booking assistant", MessageCircle, "chat messages"],
    [
      "visits",
      "My appointments",
      CalendarDays,
      "visits past cancelled calendar",
    ],
    ["doctors", "Our doctors", Stethoscope, "specialities"],
    ["BOOK", "Book a visit", CalendarPlus, "new appointment"],
    ["RESCHEDULE", "Reschedule", CalendarClock, "move change appointment"],
    ["CANCEL", "Cancel a visit", CalendarX, "appointment"],
  ],
  RECEPTION: [
    ["table", "Appointments", Table2, "table patients history filters"],
    ["day", "Day schedule", CalendarDays, "availability slots doctors"],
    ["reset", "Reset demo data", RotateCcw, "restore"],
  ],
  DOCTOR: [
    ["schedule", "My schedule", CalendarDays, "upcoming appointments patients"],
    ["today", "Today", CalendarCheck, "daily appointments"],
  ],
} as const;
type Action = (typeof options)[Role][number][0];
type Handler = (action: Action) => void;
const Commands = createContext<RefObject<Handler | null> | null>(null);
export function useNavigation(handler: Handler) {
  const ref = useContext(Commands);
  useLayoutEffect(() => {
    if (!ref) return;
    ref.current = handler;
    return () => {
      ref.current = null;
    };
  }, [handler, ref]);
}

export function Navigation({
  role,
  children,
  account,
}: {
  role: Role;
  children: ReactNode;
  account: ReactNode;
}) {
  const handler = useRef<Handler | null>(null);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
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
  function list(filter = "") {
    const matches = options[role].filter(([, label, , keywords]) =>
      filter
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((word) => (label + " " + keywords).toLowerCase().includes(word)),
    );
    return (
      <div className="space-y-1">
        {matches.map(([id, label, Icon]) => (
          <button
            key={id}
            className="group hover:bg-accent focus-visible:bg-accent flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium"
            onClick={() => {
              setSearch(false);
              setMenu(false);
              setQuery("");
              requestAnimationFrame(() => handler.current?.(id));
            }}
          >
            <Icon size={18} className="text-primary" />
            {label}
            {search && filter && <ArrowUpRight size={15} className="ml-auto" />}
          </button>
        ))}
        {!matches.length && (
          <p role="status" className="hint p-4">
            No matching options. Try another search.
          </p>
        )}
      </div>
    );
  }
  return (
    <Commands.Provider value={handler}>
      <div className="flex h-dvh">
        <nav
          aria-label="Workspace"
          className="bg-card hidden w-56 shrink-0 flex-col overflow-y-auto border-r p-3 lg:flex"
        >
          <div className="lineup px-3 py-5 text-xl font-semibold tracking-tight">
            <BrandLogo className="size-9" />
            ShifaCare
          </div>
          <p className="text-muted-foreground mb-2 px-3 pt-5 text-xs font-semibold tracking-widest uppercase">
            {ROLE_LABEL[role]}
          </p>
          {list()}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center gap-2 px-3 pt-3 sm:gap-4 sm:px-6">
            <Dialog open={menu} onOpenChange={setMenu}>
              <DialogTrigger
                className="action lg:hidden"
                aria-label="Open navigation"
              >
                <Menu size={18} />
              </DialogTrigger>
              <DialogContent title="ShifaCare" description={ROLE_LABEL[role]}>
                {list()}
              </DialogContent>
            </Dialog>
            <Dialog
              open={search}
              onOpenChange={(v) => {
                setSearch(v);
                setQuery("");
              }}
            >
              <DialogTrigger
                aria-label="Global search"
                className="bg-card text-muted-foreground hover:border-primary flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border px-4 text-sm shadow-md sm:max-w-md"
              >
                <Search size={17} />
                Search<span className="hidden sm:inline">workspace</span>
                <kbd className="ml-auto hidden rounded border px-2 text-xs sm:block">
                  ⌘ / Ctrl K
                </kbd>
              </DialogTrigger>
              <DialogContent
                title="Search workspace"
                description={ROLE_LABEL[role] + " · Pages and actions"}
              >
                <input
                  type="search"
                  aria-label="Search options"
                  placeholder="Search pages and actions…"
                  className="control mb-3 w-full"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      e.currentTarget.nextElementSibling
                        ?.querySelector("button")
                        ?.click();
                  }}
                />
                {search && list(query)}
              </DialogContent>
            </Dialog>
            {account}
          </header>
          {children}
        </div>
      </div>
    </Commands.Provider>
  );
}
