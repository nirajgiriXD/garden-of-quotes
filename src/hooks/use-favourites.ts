import { useCallback, useEffect, useState } from "react";

import {
  FAVOURITES_STORAGE_KEY,
  readFavourites,
  writeFavourites,
} from "@/lib/favourites";

/** The visitor's favourite quote ids, kept in this browser. */
export function useFavourites() {
  const [ids, setIds] = useState<string[]>(readFavourites);

  // Keep other open tabs in step. A null key means storage was cleared.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === FAVOURITES_STORAGE_KEY || event.key === null) {
        setIds(readFavourites());
      }
    };

    window.addEventListener("storage", onStorage);

    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback(
    (id: string) => {
      const next = ids.includes(id)
        ? ids.filter((saved) => saved !== id)
        : [id, ...ids];

      setIds(next);
      writeFavourites(next);
    },
    [ids],
  );

  return { ids, toggle };
}
