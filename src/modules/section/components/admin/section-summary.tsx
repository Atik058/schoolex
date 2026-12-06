
type SectionSummaryProps = {
  totalSections: number;
  totalStudents: number;
};

export default function SectionSummary({
  totalSections,
  totalStudents,
}: SectionSummaryProps) {
  const items = [
    {
      label: "Total Sections",
      value: totalSections,
      description: "Sections across all classes",
      icon: "▤",
    },
    {
      label: "Enrolled Students",
      value: totalStudents,
      description: "Enrolled in the active academic year",
      icon: "♙",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                {item.label}
              </p>

              <p className="mt-2 text-2xl font-semibold text-foreground">
                {item.value.toLocaleString()}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {item.description}
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-lg text-primary">
              {item.icon}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}