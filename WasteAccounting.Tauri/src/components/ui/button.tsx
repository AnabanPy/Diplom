import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ref-violet/40",
  {
    variants: {
      variant: {
        default:
          "gradient-accent text-white shadow-[0_6px_18px_rgba(155,111,212,0.35)] hover:brightness-105 active:brightness-95",
        orange:
          "gradient-orange text-white shadow-[0_6px_16px_rgba(245,147,56,0.35)] hover:brightness-105 active:brightness-95",
        secondary:
          "bg-ref-card text-ref-text border border-ref-card-border shadow-sm hover:bg-[var(--color-ref-surface-hover)] active:bg-ref-card",
        ghost: "text-ref-muted hover:bg-ref-card active:bg-ref-card/80",
        danger:
          "btn-danger border border-rose-200 bg-rose-100 text-rose-800 shadow-sm hover:bg-rose-200 active:bg-rose-100",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-6 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  ),
);
Button.displayName = "Button";
