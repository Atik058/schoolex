
type EmptyStateProps = {
  title?: string;
  description?: string;
};

export default function EmptyState({
  title = "No records found",
  description = "There are no records to display.",
}: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-10 text-center">
      <h2 className="font-medium text-foreground">
        {title}
      </h2>

      <p className="mt-1 text-sm text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
