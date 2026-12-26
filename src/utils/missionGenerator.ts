import {
  GENRES,
  JOBS,
  PROPS,
  RANDOM_PHRASES,
  SUB_GENRES,
  THE_CATCHES,
  TRAITS,
  TRAIT_TWOS,
} from '../data/prompts';
import type { Mission, MissionIndices, MissionMode, SlotLocks } from '../types/mission';
import { buildMissionFromIndices } from './missionCodec';

export interface MissionFilters {
  subGenre: string | null;
  genre: string | null;
}

export const DEFAULT_SLOT_LOCKS: SlotLocks = {
  subGenre: false,
  genre: false,
  character: false,
  twist: false,
  catchRule: false,
  prop: false,
};

function randomIndex(length: number): number {
  return Math.floor(Math.random() * length);
}

function randomDistinctPropIndex(excludeIndex: number): number {
  if (PROPS.length <= 1) return 0;
  let candidate = randomIndex(PROPS.length);
  while (candidate === excludeIndex) {
    candidate = randomIndex(PROPS.length);
  }
  return candidate;
}

export function generateMission(
  filters: MissionFilters = { subGenre: null, genre: null },
  prevMission?: Mission,
  locks: SlotLocks = DEFAULT_SLOT_LOCKS,
  mode: MissionMode = 'freeplay',
): Mission {
  const canReuse = Boolean(prevMission && mode === 'freeplay');
  const prev = prevMission?.indices;

  let subGenreIndex = randomIndex(SUB_GENRES.length);
  if (mode === 'freeplay' && filters.subGenre) {
    const idx = SUB_GENRES.indexOf(filters.subGenre as (typeof SUB_GENRES)[number]);
    if (idx !== -1) subGenreIndex = idx;
  } else if (canReuse && locks.subGenre && prev) {
    subGenreIndex = prev.subGenreIndex;
  }

  let genreIndex = randomIndex(GENRES.length);
  if (mode === 'freeplay' && filters.genre) {
    const idx = GENRES.indexOf(filters.genre as (typeof GENRES)[number]);
    if (idx !== -1) genreIndex = idx;
  } else if (canReuse && locks.genre && prev) {
    genreIndex = prev.genreIndex;
  }

  const traitIndex =
    canReuse && locks.character && prev ? prev.traitIndex : randomIndex(TRAITS.length);
  const jobIndex =
    canReuse && locks.character && prev ? prev.jobIndex : randomIndex(JOBS.length);

  const propIndex =
    canReuse && locks.prop && prev ? prev.propIndex : randomIndex(PROPS.length);

  const traitTwoIndex =
    canReuse && locks.twist && prev ? prev.traitTwoIndex : randomIndex(TRAIT_TWOS.length);

  let questPropIndex =
    canReuse && locks.twist && prev ? prev.questPropIndex : randomDistinctPropIndex(propIndex);
  if (questPropIndex === propIndex && !(canReuse && locks.twist)) {
    questPropIndex = randomDistinctPropIndex(propIndex);
  }

  const catchIndex =
    canReuse && locks.catchRule && prev ? prev.catchIndex : randomIndex(THE_CATCHES.length);
  const phraseIndex =
    canReuse && locks.catchRule && prev ? prev.phraseIndex : randomIndex(RANDOM_PHRASES.length);

  const indices: MissionIndices = {
    subGenreIndex,
    genreIndex,
    traitIndex,
    jobIndex,
    traitTwoIndex,
    questPropIndex,
    catchIndex,
    phraseIndex,
    propIndex,
  };

  return buildMissionFromIndices(indices, mode);
}

export function calculateCombinations(filters: MissionFilters): number {
  const subGenreCount = filters.subGenre ? 1 : SUB_GENRES.length;
  const genreCount = filters.genre ? 1 : GENRES.length;

  const effectiveTraitTwoCount = TRAIT_TWOS.length - 1 + (PROPS.length - 1);
  const effectiveCatchCount = THE_CATCHES.length - 1 + RANDOM_PHRASES.length;

  return (
    subGenreCount *
    genreCount *
    TRAITS.length *
    JOBS.length *
    effectiveTraitTwoCount *
    PROPS.length *
    effectiveCatchCount
  );
}

export function formatCombinationCount(count: number): string {
  if (count >= 1_000_000_000_000) {
    return `${(count / 1_000_000_000_000).toFixed(1)} Trillion`;
  }
  if (count >= 1_000_000_000) {
    return `${(count / 1_000_000_000).toFixed(1)} Billion`;
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)} Million`;
  }
  return count.toLocaleString();
}
