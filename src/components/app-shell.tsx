"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, type LucideIcon, CalendarDays, MessageCircle, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api-client";
import {
  ROLE_HOME,
  ROLE_LABEL,
  type Role,
  type SessionUser,
} from "@/shared/schemas/auth";

type NavItem = { href: string; label: string; icon: LucideIcon };

// Per-role navigation (one place). Add links here as pages are built.
const NAV: Record<Role, NavItem[]> = {
  PATIENT: [{ href: "/chat", label: "Chat", icon: MessageCircle }],
  RECEPTION: [{ href: "/reception", label: "Reception", icon: ClipboardList }],
  DOCTOR: [{ href: "/schedule", label: "Schedule", icon: CalendarDays }],
};

/** Top-bar shell for every signed-in page. */
export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not log out");
    }
  }

  return (
    <div className="min-h-screen">
      <header className="bg-background/95 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 sm:px-6">
        <Link
          href={ROLE_HOME[user.role]}
          className="flex items-center gap-2.5"
          aria-label={`${BRAND.name} home`}
        >
          <BrandLogo className="h-8 w-8" />
          <span className="text-sm font-semibold tracking-tight">
            {BRAND.name}
          </span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          {NAV[user.role].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname.startsWith(href) ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium",
                pathname.startsWith(href)
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground hidden text-sm sm:inline">
            {user.name} · {ROLE_LABEL[user.role]}
          </span>
          <ThemeToggle />
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Log out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
