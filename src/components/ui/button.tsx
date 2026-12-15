import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Tooltip } from "./tooltip";
import { Spinner } from "./misc";

/**
 * One button for the whole app. Same height scale, radius and press feel everywhere.
 * `loading` keeps the label width (no jumping) and disables the button.
 */
const buttonVariants = cva(
  [
    "group/btn relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium",
    "transition-[transform,background-color,color,border-color,box-shadow] duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "motion-safe:active:scale-[0.97]",
    "[&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-200",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-elev-1 hover:bg-primary/90",
        ink: "bg-ink text-background hover:bg-ink/88",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/70",
        outline:
          "border border-input bg-card text-foreground hover:border-primary/45 hover:bg-accent/60 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground",
        ghost: "text-foreground/80 hover:bg-muted hover:text-foreground",
        destructive: "bg-destructive text-white shadow-elev-1 hover:bg-destructive/90",
        "destructive-outline":
          "border border-destructive/30 bg-card text-destructive hover:bg-destructive/8",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3 text-[13px]",
        lg: "h-12 px-6 text-[15px]",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  /** Tooltip. Icon-only buttons use their aria-label automatically; `false` opts out. */
  tooltip?: React.ReactNode | false;
}

export function Button({
  className,
  variant,
  size,
  asChild,
  type,
  tooltip,
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  const el = (
    <Comp
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Spinner />}
          {children}
        </>
      )}
    </Comp>
  );
  const iconOnly = size === "icon" || size === "icon-sm";
  const tip =
    tooltip === false ? null : (tooltip ?? (iconOnly ? props["aria-label"] : null));
  if (!tip) return el;
  if (disabled)
    return (
      <Tooltip content={tip}>
        <span tabIndex={0} className="inline-flex rounded-md">
          {el}
        </span>
      </Tooltip>
    );
  return <Tooltip content={tip}>{el}</Tooltip>;
}

export { buttonVariants };
