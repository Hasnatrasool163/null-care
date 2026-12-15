"use client";
import { BrandLogo } from "@/components/brand-logo";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <section className="surface max-w-md space-y-4 p-7" role="alert">
        <BrandLogo />
        <h1 className="heading">We couldn’t open this page</h1>
        <p className="hint">
          Try loading it again. If you were saving a change, check your
          appointments before repeating it.
        </p>
        <button className="action solid" onClick={reset}>
          Try again
        </button>
      </section>
    </main>
  );
}
