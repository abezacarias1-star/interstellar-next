"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const base = [
  "inline-flex items-center justify-center gap-2",
  "rounded-[10px] font-semibold tracking-tight select-none",
  "transition-[transform,box-shadow,opacity,background-color,border-color]",
  "duration-200 ease-out",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00cfff]",
  "focus-visible:ring-offset-2 focus-visible:ring-offset-[#010d17]",
  "disabled:cursor-not-allowed disabled:opacity-60",
  "disabled:translate-y-0 disabled:shadow-none",
].join(" ");

const variantStyles: Record<ButtonVariant, string> = {
  primary: [
    "text-white border border-transparent",
    "bg-gradient-to-tr from-[#00aaff] to-[#00eaff]",
    "shadow-[0_0_0_rgba(0,170,255,0)]",
    "enabled:hover:-translate-y-0.5",
    "enabled:hover:shadow-[0_8px_20px_rgba(0,170,255,0.32)]",
    "enabled:active:translate-y-0",
  ].join(" "),
  secondary: [
    "text-[#cfeeff] border border-[rgba(0,207,255,0.4)]",
    "bg-[rgba(0,207,255,0.08)]",
    "enabled:hover:bg-[rgba(0,207,255,0.16)]",
    "enabled:hover:border-[rgba(0,207,255,0.65)]",
  ].join(" "),
  ghost: [
    "text-[#9bd5ff] border border-transparent bg-transparent",
    "enabled:hover:bg-[rgba(0,207,255,0.08)]",
    "enabled:hover:text-white",
  ].join(" "),
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-base",
  lg: "h-12 px-5 text-[1.05rem]",
};

function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    isLoading = false,
    loadingText,
    leftIcon,
    rightIcon,
    fullWidth = false,
    className,
    disabled,
    children,
    type = "button",
    ...rest
  },
  ref,
) {
  const isDisabled = Boolean(disabled) || isLoading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      data-loading={isLoading || undefined}
      className={cn(
        base,
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && "w-full",
        className,
      )}
      {...rest}
    >
      {isLoading ? (
        <Spinner />
      ) : leftIcon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {leftIcon}
        </span>
      ) : null}
      <span className="inline-flex">
        {isLoading && loadingText ? loadingText : children}
      </span>
      {!isLoading && rightIcon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
});

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      role="status"
      aria-label="Loading"
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        strokeOpacity="0.25"
      />
      <path
        d="M22 12a10 10 0 0 1-10 10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default Button;
