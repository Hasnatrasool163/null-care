import Image from "next/image";
export function BrandLogo({
  className,
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    <Image
      src={onDark ? "/logo.svg" : "/icon.svg"}
      alt=""
      width={40}
      height={40}
      className={className}
      unoptimized
    />
  );
}
