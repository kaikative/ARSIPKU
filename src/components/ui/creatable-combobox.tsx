"use client";

import * as React from "react";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
}

interface CreatableComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allowCreate?: boolean;
  createLabel?: (query: string) => string;
  onCreateNew?: (query: string) => Promise<void> | void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function CreatableCombobox({
  options,
  value,
  onChange,
  placeholder = "Pilih atau cari...",
  searchPlaceholder = "Ketik untuk mencari...",
  emptyText = "Tidak ada pilihan cocok.",
  allowCreate = false,
  createLabel = (q) => `Tambah "${q}"`,
  onCreateNew,
  disabled = false,
  ariaLabel,
  className,
}: CreatableComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const selectedOption = React.useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const trimmedQuery = query.trim();
  const filteredOptions = React.useMemo(() => {
    if (!trimmedQuery) return options;
    const q = trimmedQuery.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, trimmedQuery]);

  const hasExactMatch = React.useMemo(() => {
    if (!trimmedQuery) return true;
    const q = trimmedQuery.toLowerCase();
    return options.some((opt) => opt.label.trim().toLowerCase() === q);
  }, [options, trimmedQuery]);

  const canShowCreate =
    allowCreate && Boolean(onCreateNew) && trimmedQuery.length >= 2 && !hasExactMatch;

  async function handleTriggerCreate() {
    if (!onCreateNew || !trimmedQuery || creating) return;
    setCreating(true);
    try {
      await onCreateNew(trimmedQuery);
      setQuery("");
      setOpen(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery("");
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel}
            disabled={disabled}
            className={cn(
              "min-h-[44px] w-full justify-between px-3 font-normal",
              !selectedOption && !value && "text-muted-foreground",
              className
            )}
          />
        }
      >
        <span className="truncate text-left text-sm">
          {selectedOption ? selectedOption.label : value || placeholder}
        </span>
        <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[var(--anchor-width)] min-w-[240px] p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList className="max-h-60">
            {filteredOptions.length === 0 && !canShowCreate && (
              <div className="py-5 px-3 text-center text-xs text-muted-foreground">
                {emptyText}
              </div>
            )}

            {filteredOptions.length > 0 && (
              <CommandGroup>
                {filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <CommandItem
                      key={opt.value}
                      value={opt.value}
                      onSelect={() => {
                        onChange(opt.value);
                        setQuery("");
                        setOpen(false);
                      }}
                      className="min-h-[38px] justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-foreground">
                          {opt.label}
                        </div>
                        {opt.description && (
                          <div className="truncate text-[11px] tabular-nums text-muted-foreground">
                            {opt.description}
                          </div>
                        )}
                      </div>
                      <CheckIcon
                        className={cn(
                          "ml-2 size-4 shrink-0",
                          isSelected ? "opacity-100 text-primary" : "opacity-0"
                        )}
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}

            {canShowCreate && (
              <CommandGroup className={filteredOptions.length > 0 ? "border-t" : ""}>
                <CommandItem
                  value={`__create__:${trimmedQuery}`}
                  disabled={creating}
                  onSelect={handleTriggerCreate}
                  className="min-h-[40px] text-xs font-semibold text-primary"
                >
                  <PlusIcon className="mr-1.5 size-4 shrink-0" />
                  <span className="truncate">
                    {creating ? "Menyimpan..." : createLabel(trimmedQuery)}
                  </span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
