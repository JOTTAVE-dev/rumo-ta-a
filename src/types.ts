export type AppPhase = "home" | "draft" | "tournament" | "summary";
export type Style = "Defensivo" | "Equilibrado" | "Ofensivo";
export type GameMode = "Clássico" | "Almanaque";
export type Sector = "GK" | "DEF" | "MID" | "FWD";

export interface Tournament {
  year: number;
  host: string;
  estimated?: boolean;
}

export interface NationalTeam {
  id: string;
  name: string;
  code: string;
  color: string;
}

export interface HistoricalPlayer {
  id: string;
  personId: string;
  name: string;
  teamId: string;
  team: string;
  year: number;
  sector: Sector;
  positions: string[];
  overall: number;
  goals: number;
  appearances: number;
  shirtNumber: number;
  estimated?: boolean;
}

export interface Formation {
  id: string;
  label: string;
  slots: FormationSlot[];
}

export interface FormationSlot {
  id: string;
  label: string;
  sector: Sector;
  x: number;
  y: number;
}

export interface DraftPick {
  slotId: string;
  player: HistoricalPlayer;
}

export interface Draw {
  teamId: string;
  year: number;
}

export interface TeamMetrics {
  overall: number;
  attack: number;
  defense: number;
  midfield: number;
  speed: number;
  creativity: number;
  experience: number;
  chemistry: number;
}

export interface MatchStats {
  possession: [number, number];
  shots: [number, number];
  shotsOnTarget: [number, number];
  xg: [number, number];
  cards: [number, number];
}

export interface MatchEvent {
  minute: number;
  type: "goal" | "card" | "chance";
  side: "ours" | "theirs";
  text: string;
}

export interface PlayerRating {
  player: string;
  rating: number;
}

export interface MatchResult {
  stage: string;
  opponent: string;
  opponentYear: number;
  ourGoals: number;
  theirGoals: number;
  penalties?: string;
  scorers: string[];
  assists: string[];
  stats: MatchStats;
  events: MatchEvent[];
  ratings: PlayerRating[];
  won: boolean;
}

export interface GroupRow {
  team: string;
  points: number;
  played: number;
  goalsFor: number;
  goalsAgainst: number;
}

export interface GroupTable {
  name: string;
  rows: GroupRow[];
}

export interface Campaign {
  matches: MatchResult[];
  result: string;
  goalsFor: number;
  goalsAgainst: number;
  topScorer: string;
  topAssist: string;
  bestPlayer: string;
  mvp: string;
  wins: number;
  losses: number;
  groupTable?: GroupTable;
}

export interface GameState {
  version: 3;
  phase: AppPhase;
  formationId: string;
  style: Style;
  mode: GameMode;
  picks: DraftPick[];
  draw: Draw | null;
  rerolls: number;
  seed: number;
  campaign: Campaign | null;
}
