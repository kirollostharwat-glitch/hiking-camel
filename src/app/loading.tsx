import Image from "next/image";

export default function Loading() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-cream px-6">
      <div className="relative h-16 w-16 animate-pulse overflow-hidden rounded-full">
        <Image
          src="/brand/logo-emblem.jpg"
          alt=""
          fill
          sizes="64px"
          className="object-cover"
        />
      </div>
      <div className="w-full max-w-xs space-y-2.5" aria-hidden>
        <div className="mx-auto h-3 w-40 animate-pulse rounded-full bg-sand" />
        <div className="mx-auto h-2.5 w-28 animate-pulse rounded-full bg-sand/70" />
      </div>
      <span className="sr-only">Loading Hiking Camel…</span>
    </div>
  );
}
