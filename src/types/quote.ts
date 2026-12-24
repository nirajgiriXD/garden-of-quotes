export type Quote = {
  quote: string;
  author: string;
  tags: string[];
  /** A permanent 8-character id: favourites are saved by it. */
  id: string;
};

export type QuotesPayload = {
  data: Quote[];
};
