"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { DemoAccounts } from "./demo-accounts";
import { ClinicDate } from "./clinic";
import { SlotBoard } from "./landing/slot-board";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { BrandLogo } from "@/components/brand-logo";
import { useReveal } from "@/lib/motion";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { api, ApiClientError, applyFieldErrors } from "@/lib/api-client";
import {
  loginSchema,
  ROLE_HOME,
  type LoginInput,
  type SessionUser,
} from "@/shared/schemas/auth";

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} role="alert" className="text-destructive animate-page-in text-xs">
      {msg}
    </p>
  );
}

/** Sign-in screen. Accounts are created by the clinic; there is no self sign-up. */
export function AuthForm() {
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const formSide = useRef<HTMLDivElement>(null);
  useReveal(formSide, [], { stagger: 0.07 });
  const {
    register,
    reset,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setFailed(null);
    try {
      const user = await api<SessionUser>("/api/auth/login", {
        method: "POST",
        body: values,
      });
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("shifacare-session");
        channel.postMessage("login");
        channel.close();
      }
      router.replace(ROLE_HOME[user.role]);
      router.refresh();
    } catch (e) {
      if (e instanceof ApiClientError && e.code === "SIGN_IN_FAILED") {
        setFailed(e.message);
        return;
      }
      if (!applyFieldErrors(e, setError))
        toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <main className="grid min-h-dvh overflow-x-clip lg:grid-cols-[minmax(0,46%)_minmax(0,54%)]">
      {/* Brand side: deep clinic green in both themes. */}
      <section className="bg-deep text-deep-foreground relative flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-10 lg:px-[11%] lg:pt-12">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5"
            aria-label={`${BRAND.name} home`}
          >
            <BrandLogo onDark className="size-8 shrink-0" />
            <span className="font-display truncate text-xl font-medium">{BRAND.name}</span>
          </Link>
          <ClinicDate className="text-deep-foreground/75 shrink-0" />
        </div>
        <div className="hidden flex-1 flex-col justify-center px-[11%] py-10 lg:flex">
          <p className="text-deep-foreground/70 font-mono text-[11px] tracking-[0.14em] uppercase">
            Family clinic · Islamabad
          </p>
          <h2 className="font-display mt-5 text-[clamp(40px,4vw,64px)] leading-[1.03] font-medium">
            Your next visit, <em className="font-normal">made simple.</em>
          </h2>
          <p className="text-deep-foreground/75 mt-5 max-w-sm text-lg leading-relaxed">
            Book, move or cancel an appointment in a conversation with your
            clinic assistant.
          </p>
          <SlotBoard tone="deep" compact className="mt-10 max-w-[420px]" />
        </div>
      </section>

      <div className="relative flex min-w-0 flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-8 sm:pt-6">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Home
            </Link>
          </Button>
          <ThemeToggle />
        </div>
        <div
          ref={formSide}
          className="mx-auto my-auto w-full max-w-[440px] min-w-0 px-5 py-8 sm:px-8"
        >
          <div data-reveal className="mb-7">
            <h1 className="font-display text-4xl font-medium">Welcome back</h1>
            <p className="text-muted-foreground mt-2">
              Sign in to ShifaCare Family Clinic.
            </p>
          </div>
          <form
            data-reveal
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                />
                <input
                  id="email"
                  aria-describedby={errors.email ? "email-error" : undefined}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={!!errors.email}
                  className={cn(fieldClass, "h-12 rounded-lg pr-3 pl-10 text-base sm:text-sm")}
                  {...register("email", { onChange: () => setFailed(null) })}
                />
              </div>
              <FieldError id="email-error" msg={errors.email?.message} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-medium">
                Password
              </label>
              <div className="relative">
                <Lock
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                />
                <input
                  id="password"
                  aria-describedby={errors.password ? "password-error" : undefined}
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  className={cn(fieldClass, "h-12 rounded-lg pr-11 pl-10 text-base sm:text-sm")}
                  {...register("password", { onChange: () => setFailed(null) })}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  aria-pressed={showPw}
                  className="text-muted-foreground hover:bg-muted hover:text-foreground absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-md transition-colors"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <FieldError id="password-error" msg={errors.password?.message} />
            </div>
            {failed && (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/5 animate-page-in flex gap-2.5 rounded-lg border p-3 text-sm"
              >
                <AlertCircle className="text-destructive mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p>{failed}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    Check the email and password, or choose a demo account below.
                  </p>
                </div>
              </div>
            )}
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={isSubmitting}
            >
              {isSubmitting ? "Signing in…" : "Sign in"}
              {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </Button>
            <p className="text-muted-foreground text-center text-xs">
              Accounts are created by the clinic. There’s no self sign-up.
            </p>
          </form>
          <div data-reveal>
            <DemoAccounts
              fill={(email) => {
                reset({ email, password: "Demo123!" });
                setFailed(null);
                requestAnimationFrame(() => setFocus("password"));
              }}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
