"use client";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="paper-grid grid min-h-dvh place-items-center p-5">
      <section
        role="alert"
        className="bg-card shadow-elev-2 w-full max-w-md rounded-2xl border p-7 sm:p-9"
      >
        <BrandLogo className="size-10" />
        <p className="eyebrow mt-6">Something went wrong</p>
        <h1 className="font-display mt-2 text-3xl font-medium">
          We couldn’t open <em className="font-normal">this page.</em>
        </h1>
        <p className="text-muted-foreground mt-3 leading-relaxed">
          Try loading it again. If you were saving a change, open your
          appointments and check whether it went through before trying again.
        </p>
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row">
          <Button asChild variant="outline">
            <Link href="/">Go home</Link>
          </Button>
          <Button onClick={reset}>
            <RotateCw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      </section>
    </main>
  );
}
