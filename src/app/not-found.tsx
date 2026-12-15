import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

/** 404: the "empty slot" — a week grid with nothing booked where you looked. */
export default function NotFound() {
  return (
    <main className="paper-grid grid min-h-dvh place-items-center p-5">
      <section className="bg-card shadow-elev-2 w-full max-w-md rounded-2xl border p-7 sm:p-9">
        <BrandLogo className="size-10" />
        <div aria-hidden="true" className="mt-6 grid grid-cols-5 gap-1.5">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={
                i === 7
                  ? "border-sun h-7 rounded-[6px] border-2 border-dashed"
                  : "bg-muted h-7 rounded-[6px]"
              }
            />
          ))}
        </div>
        <p className="eyebrow mt-6">
          Error <span className="time">404</span>
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium">
          Nothing is booked <em className="font-normal">here.</em>
        </h1>
        <p className="text-muted-foreground mt-3 leading-relaxed">
          This page may have moved, or your account may not have access to it.
        </p>
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row">
          <Button asChild variant="outline">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
