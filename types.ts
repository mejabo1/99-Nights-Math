export enum QuestionCategory {
  SIMPLE_ADD = 'SIMPLE_ADD',
  SIMPLE_SUB = 'SIMPLE_SUB',
  WITH_CONSTANTS = 'WITH_CONSTANTS',
  TWO_VARS = 'TWO_VARS',
}

export interface Question {
  id: string;
  category: QuestionCategory;
  text: string;
  answers: string[]; // Array of 4 strings
  correctAnswerIndex: number;
  explanation?: string;
}

export interface Wisp {
  id: string;
  top: number;  // Percentage 0-100
  left: number; // Percentage 0-100
  life: number; // Seconds remaining
}

export type BotRole = 'SCOUT' | 'GUARD' | 'HEALER' | 'SCHOLAR' | 'MYSTIC' | 'TRAPPER' | 'ALCHEMIST';

export interface Bot {
  id: string;
  role: BotRole;
  name: string;
  timer: number; // Seconds until next action
  maxTimer: number; // Reset value
}

export interface GameState {
  phase: 'NIGHT' | 'DAWN';
  night: number;
  fire: number;       // 0-100+
  health: number;     // 0-100
  energy: number;     // 0-100
  enemyDistance: number; // 0-100%
  abilityCharge: number; // 0-100%
  timeLeft: number;   // Seconds remaining in night
  isPlaying: boolean;
  gameOver: boolean;
  gameOverReason: string;
  combo: number;
  activeEvent: 'NONE' | 'WIND' | 'RUSH' | 'FOG' | 'DEER' | 'BUNNY' | 'WOLF' | 'ALPHA_WOLF' | 'BEAR' | 'RAM' | 'OWL';
  eventTimer: number;
  wisps: Wisp[];
  fortifyActive: boolean;
  fortifyTimer: number;
  bots: Bot[];
  shopOfferings: BotRole[];
  rescueProgress: number; // 0-100 progress to find next child
  childrenFound: number; // 0-4
}

export type ActionType = 'GATHER' | 'SOLVE' | 'CHALLENGE' | 'REST' | 'ABILITY' | 'HEAL' | 'FORTIFY' | 'FLARE';