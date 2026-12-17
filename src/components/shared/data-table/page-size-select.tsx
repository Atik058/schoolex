
type PageSizeSelectProps = {
  value: number;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export default function PageSizeSelect({
  value,
  onChange,
  disabled = false,
}: PageSizeSelectProps) {
  return (
    <select
      value={String(value)}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
    >
      <option value="10">10 per page</option>
      <option value="20">20 per page</option>
      <option value="50">50 per page</option>
    </select>
  );
}
