import { Link } from "react-router"

export function Brand({ size = 32 }: { size?: number }) {
  return (
    <Link
      to="/"
      aria-label="Sarv home"
      className="inline-flex min-h-11 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <img
        src="/icons/icon_sarv_128.png"
        alt=""
        width={size}
        height={size}
        className="rounded-[22%]"
      />
      <span className="text-xl font-bold tracking-tight text-foreground">
        Sarv
      </span>
    </Link>
  )
}
