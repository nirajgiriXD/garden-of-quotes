import {
  CheckIcon,
  CopyIcon,
  HeartIcon,
  RefreshCwIcon,
  Share2Icon,
} from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { toast } from "sonner";

import { FavouritesMenu } from "@/components/favourites-menu";
import { TagFilter } from "@/components/tag-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { moodAccent } from "@/lib/garden/moods";
import { authorLabel, tagLabels, toShareText } from "@/lib/quotes";
import { cn } from "@/lib/utils";
import type { Quote } from "@/types/quote";

type QuoteCardProps = {
  quote: Quote;
  tags: string[];
  tagCounts: Map<string, number>;
  selectedTag: string;
  onTagChange: (tag: string) => void;
  onNewQuote: () => void;
  favourites: Quote[];
  onToggleFavourite: (quote: Quote) => void;
  onSelectQuote: (quote: Quote) => void;
};

/** Long quotes step down a size so they stay inside the card comfortably. */
function quoteSizeClass(length: number) {
  if (length > 280) return "text-lg sm:text-xl lg:text-2xl";
  if (length > 140) return "text-xl sm:text-2xl lg:text-3xl";

  return "text-2xl sm:text-3xl lg:text-[2.5rem] lg:leading-[1.15]";
}

export function QuoteCard({
  quote,
  tags,
  tagCounts,
  selectedTag,
  onTagChange,
  onNewQuote,
  favourites,
  onToggleFavourite,
  onSelectQuote,
}: QuoteCardProps) {
  const isFavourite = favourites.includes(quote);
  // Remembers which quote was copied, so the tick never carries to the next.
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copied = copiedId === quote.id;
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (copiedId === null) return;

    const timer = window.setTimeout(() => setCopiedId(null), 2000);

    return () => window.clearTimeout(timer);
  }, [copiedId]);

  useEffect(() => {
    if (!spinning) return;

    const timer = window.setTimeout(() => setSpinning(false), 500);

    return () => window.clearTimeout(timer);
  }, [spinning]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(toShareText(quote));
      setCopiedId(quote.id);
      toast.success("Quote copied to clipboard");
    } catch {
      toast.error("Couldn't copy the quote", {
        description: "Your browser blocked clipboard access.",
      });
    }
  };

  const handleShare = () => {
    const url = new URL("https://twitter.com/intent/tweet");

    url.searchParams.set("text", toShareText(quote));
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  };

  return (
    <article
      className="glass-panel mood-fade w-full p-3.5 sm:p-9 lg:p-11"
      style={{ "--mood": moodAccent(quote.tags) } as CSSProperties}
    >
      {/* Tags, with copy, favourite and share on the right, spaced like the
          header icons. On phones the card's padding also lines them up with
          those, and the row is packed tight, so any two tags fit in it. */}
      <div className="flex items-start justify-between gap-1 min-[22rem]:gap-2 sm:gap-4">
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          {tagLabels(quote).map((tag) => (
            <Badge
              key={tag}
              variant="accent"
              className="text-foreground bg-(--mood)/18 px-2 capitalize max-[22rem]:text-[0.6875rem] sm:px-2.5"
            >
              {tag}
            </Badge>
          ))}
        </div>

        <div className="-my-2.5 -mr-2 flex shrink-0 items-center gap-1 sm:-mr-2.5 sm:gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-8 sm:w-9"
                onClick={handleCopy}
                aria-label="Copy quote"
              >
                {copied ? (
                  <CheckIcon className="text-primary" />
                ) : (
                  <CopyIcon />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy quote</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-8 sm:w-9"
                onClick={() => onToggleFavourite(quote)}
                aria-label="Favourite quote"
                aria-pressed={isFavourite}
              >
                <HeartIcon
                  className={cn(
                    "transition-[scale,fill,color] duration-200",
                    isFavourite && "text-primary scale-110 fill-current",
                  )}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isFavourite ? "Remove from favourites" : "Add to favourites"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-8 sm:w-9"
                onClick={handleShare}
                aria-label="Share quote"
              >
                <Share2Icon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Share on X</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Quote — re-keyed so each new quote animates in. The minimum height
          fits most quotes, so the controls stay put from one to the next. */}
      <figure
        key={quote.id}
        className="my-8 flex min-h-60 flex-col justify-center sm:my-9"
      >
        <span
          aria-hidden="true"
          className="animate-quote-in mb-3 -ml-1 h-9 font-serif text-8xl leading-none text-(--mood) select-none sm:h-11 sm:text-9xl"
        >
          &ldquo;
        </span>

        <blockquote className="animate-quote-in scrollbar-slim max-h-[45vh] overflow-y-auto pb-1.5 [animation-delay:60ms]">
          <p
            className={cn(
              "font-serif font-medium tracking-tight text-balance wrap-break-word",
              quoteSizeClass(quote.quote.length),
            )}
          >
            {quote.quote}
          </p>
        </blockquote>

        <figcaption className="animate-quote-in mt-4 flex items-baseline gap-3 text-sm [animation-delay:140ms]">
          <span className="h-0.5 w-8 shrink-0 -translate-y-1 rounded-full bg-(--mood)" aria-hidden="true" />
          <cite className="text-foreground/80 font-medium not-italic">
            {authorLabel(quote)}
          </cite>
        </figcaption>
      </figure>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          <TagFilter
            tags={tags}
            counts={tagCounts}
            value={selectedTag}
            onChange={onTagChange}
          />
          <FavouritesMenu
            favourites={favourites}
            onSelect={onSelectQuote}
            onRemove={onToggleFavourite}
          />
        </div>

        <Button
          onClick={() => {
            setSpinning(true);
            onNewQuote();
          }}
          className="w-full sm:ml-auto sm:w-auto"
          size="lg"
        >
          <RefreshCwIcon
            className={cn(spinning && "animate-spin")}
            aria-hidden="true"
          />
          New quote
        </Button>
      </div>
    </article>
  );
}
