import {
  forwardRef,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { cn } from "@/components/ui/cn";

const fieldStyles = [
  "w-full rounded-[var(--radius-md)] border border-[var(--color-border)]",
  "bg-[var(--color-surface-2)] px-4 py-3 text-[var(--color-text)]",
  "placeholder:text-[var(--color-text-muted)]",
  "transition-[border-color,box-shadow] duration-200 ease-out",
  "focus:outline-none focus:border-[var(--color-accent-border)]",
  "focus:shadow-[0_0_0_3px_rgba(65,135,255,0.15)]",
  "disabled:cursor-not-allowed disabled:opacity-60",
].join(" ");

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(fieldStyles, className)} {...rest} />;
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(fieldStyles, "min-h-24 resize-y", className)}
        {...rest}
      />
    );
  },
);

export default Input;
