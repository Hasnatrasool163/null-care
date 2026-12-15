import Image from "next/image";
export function BrandLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/icon.svg"
      alt=""
      width={40}
      height={40}
      className={className}
      unoptimized
    />
  );
}
