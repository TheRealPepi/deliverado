import type { ReactNode } from "react";
import { usePhoto } from "../lib/photos";

/**
 * A photo of a delivery, a visit or a contact, fetched with the sign-in token
 * (`usePhoto`). `loading` shows while it comes, `missing` if it can't (no file,
 * no access, no signal); `shown` wraps the image once it is there.
 */
export function Photo({
  url,
  alt,
  className,
  loading = null,
  missing,
  shown = (img) => img,
}: {
  url: string | null;
  alt: string;
  className?: string;
  loading?: ReactNode;
  missing: ReactNode;
  shown?: (img: ReactNode) => ReactNode;
}) {
  const { src, failed } = usePhoto(url);
  if (!url || failed) return <>{missing}</>;
  if (!src) return <>{loading}</>;
  return <>{shown(<img className={className} src={src} alt={alt} />)}</>;
}
