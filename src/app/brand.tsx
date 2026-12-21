import Image from "next/image";

// Intrinsic size of public/brand/banner*.png (kept as is, never redrawn).
const W = 1749;
const H = 390;

/** The Church Ops banner. A plain <img> (unoptimized), so it shows without
 *  client JavaScript and the original file is served untouched. */
export function Banner({ transparent = false, height }: { transparent?: boolean; height: number }) {
  return (
    <Image
      src={transparent ? "/brand/banner-transparent.png" : "/brand/banner.png"}
      alt="Church Ops"
      width={Math.round((W / H) * height)}
      height={height}
      unoptimized
      priority
      className="brand"
    />
  );
}
