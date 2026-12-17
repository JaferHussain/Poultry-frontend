import type { ImgHTMLAttributes } from "react";

type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  width?: number;
  height?: number;
  priority?: boolean;
};

/** Static image with the attributes next/image rendered (lazy loading, async decoding, transparent alt text). */
export default function Image({ src, alt, width, height, priority = false, style, ...props }: ImageProps) {
  return (
    <img
      {...props}
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      style={{ color: "transparent", ...style }}
    />
  );
}
