import { useRef, useState } from "react";
import styles from "./Landing.module.css";

/**
 * The narrated demo (a minute and a half). Its files are in `web/public/demo/`. The video
 * itself isn't downloaded until someone presses play: only its cover is. The
 * cover's button gives way to the browser's own controls.
 */
export function DemoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  return (
    <div className={styles.video}>
      <video
        ref={video}
        controls={started}
        preload="none"
        playsInline
        poster="/demo/deliverado-demo-2.jpg"
        width={1920}
        height={1080}
        aria-label="Video: cómo funciona Deliverado"
        onPlay={() => setStarted(true)}
      >
        <source src="/demo/deliverado-demo-2.mp4" type="video/mp4" />
        <track
          kind="captions"
          src="/demo/deliverado-demo-2.es.vtt"
          srcLang="es"
          label="Español"
        />
      </video>
      {!started && (
        <button
          type="button"
          className={styles.videoPlay}
          onClick={() => {
            setStarted(true);
            // Refused (e.g. low-power mode): the controls are there to try again.
            video.current?.play().catch(() => {});
            video.current?.focus();
          }}
        >
          <span className={styles.videoPlayIcon}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" />
            </svg>
          </span>
          <span className={styles.videoPlayLabel}>Ver el video · 1:28</span>
        </button>
      )}
    </div>
  );
}
