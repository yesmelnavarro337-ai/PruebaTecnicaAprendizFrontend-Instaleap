/**
 * Location entity schema matching the Rick and Morty API response contract.
 */
export interface Location {
  readonly id: number;
  readonly name: string;
  readonly type: string;
  readonly dimension: string;
  readonly residents: readonly string[];
  readonly url: string;
  readonly created: string;
}
