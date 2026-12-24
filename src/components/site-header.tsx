import { ArrowUpRightIcon, MenuIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { addQuoteLink, homeUrl, navLinks } from "@/components/nav-links";
import { QuoteSearch } from "@/components/quote-search";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { Quote } from "@/types/quote";

type SiteHeaderProps = {
  quotes: Quote[];
  onSelectQuote: (quote: Quote) => void;
};

export function SiteHeader({ quotes, onSelectQuote }: SiteHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Cmd/Ctrl+K and "/" open search from anywhere, as long as the user is not
  // already typing into a field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      // Browsers send keydown events without a key when they autofill a field.
      const isShortcut =
        (event.key?.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" && !isTyping);

      if (!isShortcut) return;

      event.preventDefault();
      setMenuOpen(false);
      setSearchOpen((open) => !open);
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="pointer-events-none sticky top-0 z-40 w-full px-4 pt-3 sm:px-6 sm:pt-4">
      {/* A floating pill in the same frosted glass as the quote card. */}
      <div className="glass-panel pointer-events-auto mx-auto flex h-12 w-full max-w-5xl items-center gap-1 pr-1.5 pl-2 sm:h-14 sm:gap-2 sm:pr-2.5 sm:pl-3">
        <a
          href={homeUrl}
          className="group flex min-w-0 items-center gap-2 rounded-full sm:gap-2.5 sm:pr-2"
          aria-label="Garden of Quotes, home"
        >
          <BrandMark className="shrink-0 transition-transform duration-500 ease-out group-hover:rotate-12" />
          <span className="truncate font-serif text-base font-semibold tracking-tight max-[22rem]:text-sm max-[19rem]:leading-tight max-[19rem]:whitespace-normal sm:text-lg">
            Garden of Quotes
          </span>
        </a>

        <nav aria-label="Main" className="ml-3 hidden items-center gap-0.5 lg:flex">
          {navLinks.map((link) => (
            <Button
              key={link.id}
              asChild
              variant="ghost"
              size="sm"
              className="text-foreground/70 hover:bg-foreground/6 hover:text-foreground aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground rounded-full px-3.5"
            >
              <a
                id={link.id}
                href={link.href}
                aria-current={link.external ? undefined : "page"}
                target={link.external ? "_blank" : undefined}
                rel={link.external ? "noreferrer" : undefined}
              >
                {link.name}
              </a>
            </Button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          {/* Desktop: a search affordance that reads like a field. */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-foreground/65 bg-foreground/5 hover:bg-foreground/8 hidden h-9 w-52 items-center gap-2 rounded-full pr-2 pl-3.5 text-sm transition-colors md:flex"
          >
            <SearchIcon className="size-4 shrink-0" />
            <span className="flex-1 text-left">Search quotes…</span>
            <kbd className="bg-card text-foreground/70 grid size-5.5 place-items-center rounded-full font-sans text-xs font-medium shadow-xs">
              /
            </kbd>
          </button>

          <Button
            variant="ghost"
            size="icon-sm"
            className="hover:bg-foreground/6 rounded-full max-sm:w-8 md:hidden"
            onClick={() => setSearchOpen(true)}
            aria-label="Search quotes"
          >
            <SearchIcon />
          </Button>

          {/* Tinted, so "New quote" stays the one solid button on the page. */}
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="bg-primary/12 text-primary hover:bg-primary/20 hover:text-primary hidden rounded-full lg:inline-flex"
          >
            <a
              id={addQuoteLink.id}
              href={addQuoteLink.href}
              target="_blank"
              rel="noreferrer"
            >
              <PlusIcon />
              {addQuoteLink.name}
            </a>
          </Button>

          <ThemeToggle />

          {/* Mobile navigation. */}
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="hover:bg-foreground/6 rounded-full max-sm:w-8 lg:hidden"
                aria-label="Open menu"
              >
                <MenuIcon />
              </Button>
            </DialogTrigger>
            <DialogContent className="top-20 max-h-[calc(100dvh-6rem)] max-w-sm translate-y-0 gap-2 overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-serif text-base">Menu</DialogTitle>
                <DialogDescription className="sr-only">
                  Site navigation links
                </DialogDescription>
              </DialogHeader>
              <Separator />
              <nav aria-label="Mobile" className="grid gap-1">
                {[...navLinks, addQuoteLink].map((link) => (
                  <Button
                    key={link.id}
                    asChild
                    variant="ghost"
                    className="justify-between px-3"
                    onClick={() => setMenuOpen(false)}
                  >
                    <a
                      href={link.href}
                      target={link.external ? "_blank" : undefined}
                      rel={link.external ? "noreferrer" : undefined}
                    >
                      {link.name}
                      {link.external && (
                        <ArrowUpRightIcon className="text-muted-foreground" />
                      )}
                    </a>
                  </Button>
                ))}
              </nav>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <QuoteSearch
        quotes={quotes}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onSelect={onSelectQuote}
      />
    </header>
  );
}
