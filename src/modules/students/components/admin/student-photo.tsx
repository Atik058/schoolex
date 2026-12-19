import Image from "next/image";
import { UserRound } from "lucide-react";

type StudentPhotoProps = {
  src: string | null;
  name: string;
  size: "small" | "large";
};

export default function StudentPhoto({
  src,
  name,
  size,
}: StudentPhotoProps) {
  const dimensions = size === "large" ? 112 : 40;
  const sizeClass = size === "large" ? "size-28" : "size-10";

  return (
    <div
      className={`relative flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground`}
    >
      {src ? (
        <Image
          src={src}
          alt={`${name} profile photo`}
          width={dimensions}
          height={dimensions}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        <UserRound
          aria-label="Default student avatar"
          size={size === "large" ? 44 : 20}
        />
      )}
    </div>
  );
}
