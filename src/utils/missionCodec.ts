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
import type { Mission, MissionIndices, MissionMode } from '../types/mission';

const CODE_PREFIX = 'TC1-';

// Fixed bit widths (65 bits total)
const BITS = {
  subGenre: 6n,
  genre: 6n,
  trait: 12n,
  job: 10n,
  traitTwo: 6n,
  questProp: 6n,
  catchRule: 6n,
  phrase: 6n,
  prop: 6n,
  mode: 1n,
} as const;

function maskFor(bits: bigint): bigint {
  return (1n << bits) - 1n;
}

export function buildMissionFromIndices(
  indices: MissionIndices,
  mode: MissionMode,
  createdAt: number = Date.now(),
): Mission {
  const subGenre = SUB_GENRES[indices.subGenreIndex];
  const genre = GENRES[indices.genreIndex];
  const trait = TRAITS[indices.traitIndex];
  const job = JOBS[indices.jobIndex];
  const rawTwist = TRAIT_TWOS[indices.traitTwoIndex];
  const questProp = PROPS[indices.questPropIndex];
  const rawCatch = THE_CATCHES[indices.catchIndex];
  const phrase = RANDOM_PHRASES[indices.phraseIndex];
  const prop = PROPS[indices.propIndex];

  const character = `${trait} ${job}`;
  const twist = rawTwist.replace('[questProp]', questProp);
  const protagonist = `${character} who is ${twist}`;
  const task = `Try to write ${subGenre} ${genre} starring ${protagonist}.`;

  const catchRule = rawCatch.replace('[phraseToUse]', phrase);
  const catchText = `The catch is, ${catchRule} and your film must include ${prop}.`;

  return {
    code: encodeMissionCode(indices, mode),
    mode,
    indices,
    subGenre,
    genre,
    character,
    twist,
    protagonist,
    catchRule,
    prop,
    task,
    catchText,
    fullPrompt: `${task} ${catchText}`,
    createdAt,
  };
}

export function encodeMissionCode(indices: MissionIndices, mode: MissionMode): string {
  let packed = 0n;
  const push = (value: number, bits: bigint) => {
    packed = (packed << bits) | (BigInt(value) & maskFor(bits));
  };

  push(indices.subGenreIndex, BITS.subGenre);
  push(indices.genreIndex, BITS.genre);
  push(indices.traitIndex, BITS.trait);
  push(indices.jobIndex, BITS.job);
  push(indices.traitTwoIndex, BITS.traitTwo);
  push(indices.questPropIndex, BITS.questProp);
  push(indices.catchIndex, BITS.catchRule);
  push(indices.phraseIndex, BITS.phrase);
  push(indices.propIndex, BITS.prop);
  push(mode === 'official' ? 1 : 0, BITS.mode);

  return `${CODE_PREFIX}${packed.toString(36)}`;
}

function parseBase36BigInt(raw: string): bigint | null {
  if (!/^[0-9a-z]+$/i.test(raw)) {
    return null;
  }
  let result = 0n;
  for (const ch of raw.toLowerCase()) {
    const digit = parseInt(ch, 36);
    if (Number.isNaN(digit)) return null;
    result = result * 36n + BigInt(digit);
  }
  return result;
}

export function decodeMissionCode(code: string): Mission | null {
  const trimmed = code.trim();
  if (!trimmed.startsWith(CODE_PREFIX)) {
    return null;
  }

  const payload = trimmed.slice(CODE_PREFIX.length);
  if (!payload) {
    return null;
  }

  let packed = parseBase36BigInt(payload);
  if (packed === null) {
    return null;
  }

  const pop = (bits: bigint): number => {
    const val = Number(packed! & maskFor(bits));
    packed = packed! >> bits;
    return val;
  };

  const modeBit = pop(BITS.mode);
  const propIndex = pop(BITS.prop);
  const phraseIndex = pop(BITS.phrase);
  const catchIndex = pop(BITS.catchRule);
  const questPropIndex = pop(BITS.questProp);
  const traitTwoIndex = pop(BITS.traitTwo);
  const jobIndex = pop(BITS.job);
  const traitIndex = pop(BITS.trait);
  const genreIndex = pop(BITS.genre);
  const subGenreIndex = pop(BITS.subGenre);

  if (packed !== 0n) {
    return null;
  }

  const inBounds =
    subGenreIndex >= 0 &&
    subGenreIndex < SUB_GENRES.length &&
    genreIndex >= 0 &&
    genreIndex < GENRES.length &&
    traitIndex >= 0 &&
    traitIndex < TRAITS.length &&
    jobIndex >= 0 &&
    jobIndex < JOBS.length &&
    traitTwoIndex >= 0 &&
    traitTwoIndex < TRAIT_TWOS.length &&
    questPropIndex >= 0 &&
    questPropIndex < PROPS.length &&
    catchIndex >= 0 &&
    catchIndex < THE_CATCHES.length &&
    phraseIndex >= 0 &&
    phraseIndex < RANDOM_PHRASES.length &&
    propIndex >= 0 &&
    propIndex < PROPS.length;

  if (!inBounds) {
    return null;
  }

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

  return buildMissionFromIndices(indices, modeBit === 1 ? 'official' : 'freeplay');
}
