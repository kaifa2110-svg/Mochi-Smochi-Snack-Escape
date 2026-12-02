export type CharacterId = 'mochi' | 'smochi';

export type GamePhase =
  | 'START'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'HAMMER_SAVE'
  | 'BONK_CRASH'
  | 'GAME_OVER';

export type RideKind = 'cart' | 'train';

export type TreatKind =
  | 'burger'
  | 'pizza'
  | 'silver_cake'
  | 'mushroom'
  | 'cabbage'
  | 'juice'
  | 'pie'
  | 'fish'
  | 'sky_star';

export interface RunStats {
  score: number;
  treatsEaten: number;
  combo: number;
  chaserClose: boolean;
  speedLevel: number;
  zoneIndex: number;
  runFoodPoints: number;
  activeRide: RideKind | null;
  rideSecondsLeft: number;
  spookySecondsLeft: number;
  jetpackSecondsLeft: number;
  jetpackProgress: number;
  upstairsSecondsLeft: number;
  basementSecondsLeft: number;
  basementAquariumSecondsLeft: number;
}
