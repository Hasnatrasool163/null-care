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
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { ROLE_LABEL, type Role, type SessionUser } from "@/shared/schemas/auth";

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
  user,
  onLogout,
  loggingOut,
  headerMeta,
  children,
}: {
  user: SessionUser;
  onLogout: () => void;
  loggingOut: boolean;
  headerMeta: ReactNode;
  children: ReactNode;
}) {
  const role = user.role;
  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .slice(-2)
    .join("");
  const handler = useRef<Handler | null>(null);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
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
  function list(filter = "", compact = false) {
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
            title={compact ? label : undefined}
            aria-label={compact ? label : undefined}
            className={
              "group hover:bg-accent focus-visible:bg-accent focus-visible:ring-primary/35 flex h-11 w-full items-center rounded-xl text-left text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset " +
              (compact ? "justify-center px-0" : "gap-3 px-3")
            }
            onClick={() => {
              setSearch(false);
              setMenu(false);
              setQuery("");
              requestAnimationFrame(() => handler.current?.(id));
            }}
          >
            <Icon size={18} className="text-primary shrink-0" />
            <span className={compact ? "sr-only" : "truncate"}>{label}</span>
            {search && filter && !compact && (
              <ArrowUpRight size={15} className="ml-auto shrink-0" />
            )}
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
  function accountFooter(compact = false) {
    if (compact) {
      return (
        <div className="flex flex-col items-center gap-2">
          <span
            className="tag size-9 justify-center text-xs"
            title={`${user.name} · ${ROLE_LABEL[role]}`}
          >
            {initials}
          </span>
          <button
            type="button"
            className="action size-10 p-0"
            disabled={loggingOut}
            aria-label={loggingOut ? "Signing out…" : "Log out"}
            title={loggingOut ? "Signing out…" : "Log out"}
            onClick={onLogout}
          >
            <LogOut size={16} />
          </button>
        </div>
      );
    }
    return (
      <div>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="tag size-9 shrink-0 justify-center text-xs">
            {initials}
          </span>
          <div className="min-w-0">
            <strong className="block truncate text-sm font-semibold">
              {user.name}
            </strong>
            <div className="hint truncate text-xs">{ROLE_LABEL[role]}</div>
          </div>
        </div>
        <button
          type="button"
          className="action mt-3 w-full justify-start gap-2.5"
          disabled={loggingOut}
          onClick={onLogout}
        >
          <LogOut size={16} className="shrink-0" />
          <span>{loggingOut ? "Signing out…" : "Log out"}</span>
        </button>
      </div>
    );
  }
  return (
    <Commands.Provider value={handler}>
      <div className="flex h-dvh">
        <nav
          aria-label="Workspace"
          className={
            "bg-card hidden shrink-0 flex-col overflow-hidden border-r transition-[width] duration-200 ease-out lg:flex " +
            (collapsed ? "w-[72px]" : "w-60")
          }
        >
          <div
            className={
              "flex h-16 shrink-0 items-center " +
              (collapsed ? "justify-center px-2" : "gap-2.5 px-4")
            }
          >
            <BrandLogo className="size-9 shrink-0" />
            {!collapsed && (
              <span className="truncate text-xl font-semibold tracking-tight">
                ShifaCare
              </span>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-2">
            <p
              aria-hidden={collapsed}
              className={
                "text-muted-foreground mb-1 flex h-7 items-center overflow-hidden text-xs font-semibold tracking-widest whitespace-nowrap uppercase transition-opacity " +
                (collapsed
                  ? "pointer-events-none px-0 opacity-0 select-none"
                  : "px-3 opacity-100")
              }
            >
              {ROLE_LABEL[role]}
            </p>
            {list("", collapsed)}
          </div>
          <div className="mt-auto shrink-0 border-t p-3">
            {accountFooter(collapsed)}
          </div>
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
                <div className="mt-4 border-t pt-4">{accountFooter(false)}</div>
              </DialogContent>
            </Dialog>
            <button
              type="button"
              className="action hidden size-11 shrink-0 p-0 lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </button>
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
                <span>
                  Search<span className="hidden sm:inline"> workspace</span>
                </span>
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
            <div className="text-muted-foreground ml-auto flex items-center">
              {headerMeta}
            </div>
          </header>
          {children}
        </div>
      </div>
    </Commands.Provider>
  );
}
