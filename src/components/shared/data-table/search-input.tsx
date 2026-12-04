
"use client";

import { useEffect, useState } from "react";

type SearchInputProps = {
  value: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

export default function SearchInput({
  value,
  onSearch,
  placeholder = "Search...",
  disabled = false,
}: SearchInputProps) {
  const [search, setSearch] = useState(value);

  // Synchronize when the URL value changes.
  useEffect(() => {
    setSearch(value);
  }, [value]);

  // Debounce search requests.
  useEffect(() => {
    if (search === value) return;

    const timeout = setTimeout(() => {
      onSearch(search.trim());
    }, 350);

    return () => clearTimeout(timeout);
  }, [search, value, onSearch]);

  return (
    <input
      type="search"
      value={search}
      disabled={disabled}
      onChange={(event) => setSearch(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary sm:max-w-sm"
    />
  );
}
