"use client";
import Link from "next/link";
import { DemoAccounts, emailOf, groups } from "./demo-accounts";
import { ClinicDate } from "./clinic";
import { ClinicArt } from "./clinic-art";
import { USE_MOCKS } from "@/lib/clinic-api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/misc";
import { fieldClass } from "@/components/ui/input";
import { BrandLogo } from "@/components/brand-logo";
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
    <p id={id} role="alert" className="text-destructive text-xs">
      {msg}
    </p>
  );
}

/** Sign-in screen. Accounts are created by the clinic; there is no self sign-up. */
export function AuthForm() {
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const {
    register,
    reset,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setFailed(null);
    try {
      if (process.env.NODE_ENV === "development" && USE_MOCKS) {
        if (
          values.password !== "Demo123!" ||
          !Object.values(groups)
            .flat()
            .some((name) => emailOf(name) === values.email)
        ) {
          setFailed("Choose a demo account to preview the app.");
          return;
        }
        router.replace("/preview?account=" + values.email.split("@")[0]);
        return;
      }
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
        toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[46%_54%]">
      <section className="flex flex-col justify-between overflow-hidden bg-[#104c49] text-white">
        <div className="lineup justify-between px-5 py-5 sm:px-10 lg:px-[11%] lg:pt-12">
          <Link
            href="/"
            className="lineup text-lg font-bold tracking-tight sm:text-2xl"
          >
            <BrandLogo onDark className="size-9" /> {BRAND.name}
          </Link>
          <span className="text-teal-50">
            <ClinicDate />
          </span>
        </div>
        <div className="hidden px-[11%] py-8 lg:block">
          <p className="mb-5 text-xs font-medium tracking-[.18em] text-teal-100 uppercase">
            Family clinic · Islamabad
          </p>
          <h2 className="text-[clamp(40px,4.1vw,68px)] leading-[1.08] font-semibold tracking-[-.05em]">
            Your next visit,
            <br />
            made simple.
          </h2>
          <p className="mt-5 max-w-sm text-lg text-teal-50">
            Book, move or cancel an appointment in a conversation with your
            clinic assistant.
          </p>
        </div>
        <div className="hidden lg:block">
          <ClinicArt />
        </div>
      </section>
      <div className="mx-auto my-auto w-full max-w-[480px] min-w-0 px-5 py-8 sm:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight">
            Welcome back
          </h1>
          <p className="hint mt-2">Sign in to ShifaCare Family Clinic.</p>
        </div>
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-3.5"
        >
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <div className="relative">
              <Mail className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <input
                id="email"
                aria-describedby={errors.email ? "email-error" : undefined}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={!!errors.email}
                className={cn(fieldClass, "h-12 rounded-xl pr-3 pl-9")}
                {...register("email")}
              />
            </div>
            <FieldError id="email-error" msg={errors.email?.message} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <div className="relative">
              <Lock className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <input
                id="password"
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                className={cn(fieldClass, "h-12 rounded-xl pr-10 pl-9")}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md"
              >
                {showPw ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <FieldError id="password-error" msg={errors.password?.message} />
          </div>
          {failed && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/5 flex gap-2.5 rounded-md border p-3 text-sm"
            >
              <AlertCircle className="text-destructive mt-0.5 h-4 w-4 shrink-0" />
              <p>{failed}</p>
            </div>
          )}
          <Button
            type="submit"
            className="h-12 w-full rounded-xl"
            disabled={isSubmitting}
          >
            {isSubmitting && <Spinner />}
            {isSubmitting ? "Signing in…" : "Sign in"}
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>
        <DemoAccounts
          fill={(email) => {
            reset({ email, password: "Demo123!" });
            setFailed(null);
          }}
        />
      </div>
    </main>
  );
}
