import Link from "next/link";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { BRAND } from "@/lib/brand";

/** Header for public pages. */
export function PublicHeader() {
  return (
    <header className="flex h-16 items-center justify-between gap-3">
      <Link
        href="/"
        className="flex items-center gap-2.5"
        aria-label={`${BRAND.name} home`}
      >
        <BrandLogo className="h-8 w-8" />
        <span className="text-[15px] font-semibold tracking-tight">
          {BRAND.name}
        </span>
      </Link>
      <nav className="flex items-center gap-2" aria-label="Primary">
        <ThemeToggle />
        <Button asChild size="sm">
          <Link href="/login">
            <UserRound className="h-4 w-4" aria-hidden="true" />
            Sign in
          </Link>
        </Button>
      </nav>
    </header>
  );
}
