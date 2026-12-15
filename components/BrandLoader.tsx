// Ачааллын тэмдэг: Сонорын үнэгтэй тэмдэг томорч жижгэрнэ (газар дээр «үсэрч» буй мэт сүүдэртэй).
// Хөдөлгөөн багасгах тохиргоотой хэрэглэгчид зөвхөн зөөлөн бүдгэрч тодорно.
// Хурдан дуусах ачаалалд анивчихгүйн тулд 0.15 с хоцорч гарч ирнэ.
import Image from "next/image";
import pin from "@/public/brand/sonor-pin.png";

const SIZE = { sm: "h-8", md: "h-12", lg: "h-16" } as const;

export default function BrandLoader({ label, size = "md", className = "" }: { label: string; size?: keyof typeof SIZE; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-2 animate-loader-in ${className}`}>
      <span className="flex flex-col items-center" aria-hidden>
        <Image src={pin} alt="" className={`${SIZE[size]} w-auto origin-bottom motion-safe:animate-pin-breathe motion-reduce:animate-pin-fade`} />
        <span className="mt-1 h-1.5 w-6 rounded-[50%] bg-slate-900 motion-safe:animate-pin-shadow motion-reduce:opacity-20" />
      </span>
      <span className="text-sm font-semibold text-slate-500">{label}</span>
    </div>
  );
}
