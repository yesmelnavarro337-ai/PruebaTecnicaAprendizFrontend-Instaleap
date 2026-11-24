/**
 * Episode entity schema matching the Rick and Morty API response contract.
 */
export interface Episode {
  readonly id: number;
  readonly name: string;
  readonly air_date: string;
  readonly episode: string;
  readonly characters: readonly string[];
  readonly url: string;
  readonly created: string;
}
