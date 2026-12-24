export type Quote = {
  quote: string;
  author: string;
  tags: string[];
  /** A permanent UUID: favourites are saved by it. */
  id: string;
};

export type QuotesPayload = {
  data: Quote[];
};
