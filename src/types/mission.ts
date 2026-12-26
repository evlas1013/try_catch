export type MissionMode = 'freeplay' | 'official';

export type LockableSlot =
  | 'subGenre'
  | 'genre'
  | 'character' // Locks both traitIndex + jobIndex
  | 'twist'     // Locks both traitTwoIndex + questPropIndex
  | 'catchRule' // Locks both catchIndex + phraseIndex
  | 'prop';     // Locks propIndex

export type SlotLocks = Record<LockableSlot, boolean>;

export interface MissionIndices {
  subGenreIndex: number;
  genreIndex: number;
  traitIndex: number;
  jobIndex: number;
  traitTwoIndex: number;
  questPropIndex: number;
  catchIndex: number;
  phraseIndex: number;
  propIndex: number;
}

export interface Mission {
  code: string;           // Deterministic URL-safe code, e.g. "TC1-..."
  mode: MissionMode;
  indices: MissionIndices;
  subGenre: string;
  genre: string;
  character: string;      // e.g. "a paranoid barista"
  twist: string;          // e.g. "on an epic quest to find a traffic cone"
  protagonist: string;    // "${character} who is ${twist}"
  catchRule: string;      // Resolved catch constraint
  prop: string;           // Mandatory prop
  task: string;           // Full "Try to write..." sentence
  catchText: string;      // Full "The catch is..." sentence
  fullPrompt: string;     // "${task} ${catchText}"
  createdAt: number;      // Epoch ms
}

export type SlateTheme = 'modern-dark' | 'classic-original';

export interface FilmEntry {
  id: string;
  title: string;
  producers: string;
  productionCompany: string;
  youtubeId: string;      // Validated 11-char ID
  missionCode?: string;   // Optional for legacy films, required for new submissions
  assignmentText: string;
  uid?: string;
  status: 'approved' | 'pending' | 'rejected';
  createdAt: number;
}
