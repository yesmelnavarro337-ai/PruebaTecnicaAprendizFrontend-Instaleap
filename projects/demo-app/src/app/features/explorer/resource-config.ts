import { SelectOption, TableColumn } from '@instaleap/ui-lib';
import { ResourceType, StatusFilter } from '../../core/models/api.model';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';

/**
 * Available top-level resources in the Rick and Morty Explorer.
 */
export const RESOURCE_OPTIONS: SelectOption[] = [
  { label: 'Characters', value: 'character' },
  { label: 'Episodes', value: 'episode' },
  { label: 'Locations', value: 'location' },
];

/**
 * Available status filters for the Characters resource.
 */
export const STATUS_FILTER_OPTIONS: SelectOption[] = [
  { label: 'Alive', value: 'alive' },
  { label: 'Dead', value: 'dead' },
  { label: 'Unknown', value: 'unknown' },
];

/**
 * Column definitions for the Characters resource table.
 */
export const CHARACTER_COLUMNS: readonly TableColumn<Character>[] = [
  { key: 'id', header: 'ID' },
  { key: 'name', header: 'Nombre' },
  { key: 'status', header: 'Estado' },
  { key: 'species', header: 'Especie' },
  { key: 'gender', header: 'Género' },
];

/**
 * Column definitions for the Episodes resource table.
 */
export const EPISODE_COLUMNS: readonly TableColumn<Episode>[] = [
  { key: 'id', header: 'ID' },
  { key: 'name', header: 'Nombre' },
  { key: 'episode', header: 'Código' },
  { key: 'air_date', header: 'Fecha de emisión' },
];

/**
 * Column definitions for the Locations resource table.
 */
export const LOCATION_COLUMNS: readonly TableColumn<Location>[] = [
  { key: 'id', header: 'ID' },
  { key: 'name', header: 'Nombre' },
  { key: 'type', header: 'Tipo' },
  { key: 'dimension', header: 'Dimensión' },
];

/**
 * Type guard verifying if an arbitrary string matches a valid ResourceType.
 * Implemented with pure boolean equality checks and zero type assertions.
 */
export function isResourceType(val: string): val is ResourceType {
  return val === 'character' || val === 'episode' || val === 'location';
}

/**
 * Type guard verifying if an arbitrary string matches a valid StatusFilter.
 * Implemented with pure boolean equality checks and zero type assertions.
 */
export function isStatusFilter(val: string): val is StatusFilter {
  return val === 'alive' || val === 'dead' || val === 'unknown';
}
