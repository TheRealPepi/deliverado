import { googleMapsEmbedUrl } from "../lib/googleMaps";

/** One point on a small Google map. Without the key it says so in the map's place. */
export function PointMap({
  point,
  title,
  className,
  lazy = false,
}: {
  point: { lat: number; lng: number };
  /** What the map shows, for screen readers. */
  title: string;
  className: string;
  /** Loads only once it's about to be seen. */
  lazy?: boolean;
}) {
  const src = googleMapsEmbedUrl(point);
  if (!src) {
    return (
      <div className={className} style={{ display: "grid", placeItems: "center", color: "var(--muted)" }}>
        Mapa no disponible
      </div>
    );
  }
  return <iframe className={className} title={title} src={src} loading={lazy ? "lazy" : undefined} />;
}
