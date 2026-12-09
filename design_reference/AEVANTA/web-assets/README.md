# AEVANTA LOGISTICS web assets

Includes favicon SVG/ICO/PNGs, standalone symbol SVG, horizontal and stacked logo SVGs, monochrome logo SVG, app icon SVG, and Apple touch PNGs.

For Next.js App Router, place files in `public/` and use:
```ts
export const metadata = {
  title: "AEVANTA Logistics",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }],
    apple: "/apple-touch-icon-180.png",
  },
};
```

SVG wordmarks use a Manrope/Arial font stack; load Manrope for closest rendering.
These are clean vector interpretations of the approved concept, not an exact pixel-trace of the generated raster master. Review before physical production or trademark filing.
