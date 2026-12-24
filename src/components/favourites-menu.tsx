import { HeartIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { authorLabel } from "@/lib/quotes";
import type { Quote } from "@/types/quote";

type FavouritesMenuProps = {
  favourites: Quote[];
  onSelect: (quote: Quote) => void;
  onRemove: (quote: Quote) => void;
};

/** Lists the visitor's saved quotes; picking one shows it on the card. */
export function FavouritesMenu({
  favourites,
  onSelect,
  onRemove,
}: FavouritesMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="font-normal"
          aria-label={`Favourites, ${favourites.length} saved`}
        >
          <HeartIcon className="text-muted-foreground" />
          <span className="hidden sm:inline">Favourites</span>
          {favourites.length > 0 && (
            <span className="bg-primary/12 text-primary min-w-5 rounded-full px-1.5 text-xs leading-5 font-medium tabular-nums">
              {favourites.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Favourites"
        // On phones, fill the screen less the collision padding, so it sits centred.
        className="w-[calc(100vw-2rem)] sm:w-84"
      >
        {favourites.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <HeartIcon className="text-primary/60 size-6" />
            <p className="text-sm font-medium">No favourites yet</p>
            <p className="text-muted-foreground text-sm text-pretty">
              Press the heart on a quote to keep it here.
            </p>
          </div>
        ) : (
          <ul className="scrollbar-slim max-h-[min(20rem,calc(var(--radix-popover-content-available-height)-0.625rem))] overflow-y-auto">
            {favourites.map((quote) => (
              <li key={quote.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(quote);
                    setOpen(false);
                  }}
                  className="hover:bg-secondary min-w-0 flex-1 rounded-md px-3 py-2.5 text-left transition-colors focus-visible:-outline-offset-2"
                >
                  <span className="line-clamp-2 font-serif text-[0.9375rem] leading-snug">
                    {quote.quote}
                  </span>
                  <span className="text-muted-foreground mt-1 block truncate text-xs">
                    {authorLabel(quote)}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  onClick={() => onRemove(quote)}
                  aria-label={`Remove from favourites: ${quote.quote}`}
                >
                  <XIcon />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
