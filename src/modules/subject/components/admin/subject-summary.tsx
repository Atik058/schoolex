
type SubjectSummaryProps = {
  totalSubjects: number;
};

export default function SubjectSummary({
  totalSubjects,
}: SubjectSummaryProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">
          Total Subjects
        </p>

        <p className="mt-2 text-2xl font-semibold text-foreground">
          {totalSubjects.toLocaleString()}
        </p>
      </div>
    </div>
  );
}
