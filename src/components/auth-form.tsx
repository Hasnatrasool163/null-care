"use client";
import Link from "next/link";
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
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setFailed(null);
    try {
      const user = await api<SessionUser>("/api/auth/login", {
        method: "POST",
        body: values,
      });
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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-8">
      <Link href="/" className="flex items-center gap-2.5">
        <BrandLogo className="h-9 w-9" />
        <strong className="font-semibold tracking-tight">{BRAND.name}</strong>
      </Link>
      <div className="bg-card shadow-elev-2 w-full max-w-[400px] space-y-5 rounded-lg border p-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="text-muted-foreground text-sm">{BRAND.tagline}</p>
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
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={!!errors.email}
                className={cn(fieldClass, "h-10 pr-3 pl-9")}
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
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                className={cn(fieldClass, "h-10 pr-10 pl-9")}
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
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Spinner />}
            Sign in
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>
      </div>
    </main>
  );
}
