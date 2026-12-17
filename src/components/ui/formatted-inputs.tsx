"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatNumberDots } from "@/lib/format";
import { cn } from "@/lib/utils";

interface FormattedInputBaseProps
  extends Omit<
    React.ComponentProps<typeof Input>,
    "type" | "value" | "onChange" | "inputMode"
  > {
  value: string | number | null | undefined;
  onValueChange: (rawDigits: string) => void;
}

export function CurrencyInput({
  value,
  onValueChange,
  className,
  placeholder = "0",
  ...props
}: FormattedInputBaseProps) {
  const formatted = formatNumberDots(value);

  return (
    <div className="relative flex items-center">
      <span className="pointer-events-none absolute left-3 select-none text-xs font-medium text-muted-foreground">
        Rp.
      </span>
      <Input
        type="text"
        inputMode="numeric"
        value={formatted}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D+/g, "");
          onValueChange(digits);
        }}
        placeholder={placeholder}
        className={cn("pl-10 tabular-nums", className)}
        {...props}
      />
    </div>
  );
}

interface FormattedNumberInputProps extends FormattedInputBaseProps {
  suffix?: string;
}

export function FormattedNumberInput({
  value,
  onValueChange,
  suffix,
  className,
  placeholder = "0",
  ...props
}: FormattedNumberInputProps) {
  const formatted = formatNumberDots(value);

  return (
    <div className="relative flex items-center">
      <Input
        type="text"
        inputMode="numeric"
        value={formatted}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D+/g, "");
          onValueChange(digits);
        }}
        placeholder={placeholder}
        className={cn("tabular-nums", suffix && "pr-10", className)}
        {...props}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 select-none text-xs text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  );
}
