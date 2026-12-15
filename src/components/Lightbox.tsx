import { useEffect } from "react";
import { usePhoto } from "../lib/photos";
import { CloseIcon } from "./Icons";
import styles from "./Lightbox.module.css";

/** A photo over the whole screen; closes with Escape or a tap outside it. */
export function Lightbox({ url, caption, onClose }: { url: string; caption: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Usually already in memory: the grid that opened it fetched it.
  const { src, failed } = usePhoto(url);

  return (
    <div className={styles.root} role="dialog" aria-label={caption} onClick={onClose}>
      <button type="button" className={styles.close} aria-label="Cerrar" onClick={onClose}>
        <CloseIcon size={24} />
      </button>
      {src && <img src={src} alt={caption} onClick={(e) => e.stopPropagation()} />}
      <div className={styles.caption}>
        {caption}
        {failed && " · No disponible"}
        {src && (
          <>
            {" · "}
            <a href={src} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
              Abrir original
            </a>
          </>
        )}
      </div>
    </div>
  );
}
