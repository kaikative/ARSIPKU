"use client";

import React, { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  showToggleLabel?: {
    show?: string;
    hide?: string;
  };
}

export function PasswordInput({
  className,
  showToggleLabel,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  const ariaLabel = visible
    ? showToggleLabel?.hide || "Sembunyikan kata sandi"
    : showToggleLabel?.show || "Tampilkan kata sandi";

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("min-h-[44px] pr-12 text-base md:text-sm", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={ariaLabel}
        aria-pressed={visible}
        className="absolute right-0 top-0 flex h-full min-h-[44px] min-w-[44px] items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {visible ? (
          <EyeOffIcon className="size-4" aria-hidden="true" />
        ) : (
          <EyeIcon className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
