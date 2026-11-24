/**
 * The status of a Character as returned by the Rick and Morty API.
 */
export type CharacterStatus = 'Alive' | 'Dead' | 'unknown';

/**
 * Origin location metadata for a Character.
 */
export interface CharacterOrigin {
  readonly name: string;
  readonly url: string;
}

/**
 * Last known location metadata for a Character.
 */
export interface CharacterLocation {
  readonly name: string;
  readonly url: string;
}

/**
 * Character entity schema matching the Rick and Morty API response contract.
 */
export interface Character {
  readonly id: number;
  readonly name: string;
  readonly status: CharacterStatus;
  readonly species: string;
  readonly type: string;
  readonly gender: string;
  readonly origin: CharacterOrigin;
  readonly location: CharacterLocation;
  readonly image: string;
  readonly episode: readonly string[];
  readonly url: string;
  readonly created: string;
}
