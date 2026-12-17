
import Link from "next/link";
import { GraduationCap } from "lucide-react";

type LogoProps = {
  showName?: boolean;
};

export default function Logo({ showName = true }: LogoProps) {
  return (
    <Link
      href="/dashboard"
      aria-label="Schoolex dashboard"
      className="flex items-center gap-3 overflow-hidden"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
        <GraduationCap size={23} />
      </div>

      {showName && (
        <span className="text-xl font-bold tracking-tight text-foreground">
          Schoolex
        </span>
      )}
    </Link>
  );
}
