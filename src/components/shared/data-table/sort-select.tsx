
type SortSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: {
    label: string;
    value: string;
  }[];
  disabled?: boolean;
};

export default function SortSelect({
  value,
  onChange,
  options,
  disabled = false,
}: SortSelectProps) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
