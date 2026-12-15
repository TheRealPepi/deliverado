import { useEffect } from "react";

/**
 * The browser tab's title while the caller is on screen; the one before comes
 * back when it leaves. `null` leaves the title alone.
 */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (title === null) return;
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
