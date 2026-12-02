export interface DailyRewardDay {
  day: number;
  title: string;
  emoji: string;
  carts: number;
  fp: number;
  hammers: number;
  highlight?: boolean;
}

export const DAILY_STREAK_LADDER: DailyRewardDay[] = [
  { day: 1, title: '5 Free Shopping Carts', emoji: '🛒', carts: 5, fp: 0, hammers: 0 },
  { day: 2, title: '+1,500 Food Points (FP)', emoji: '🪙', carts: 0, fp: 1500, hammers: 0 },
  { day: 3, title: '+1 Golden Hammer & +2 Carts', emoji: '🔨', carts: 2, fp: 0, hammers: 1 },
  { day: 4, title: '+3,500 Food Points (FP)', emoji: '🪙', carts: 0, fp: 3500, hammers: 0 },
  { day: 5, title: '+2 Golden Hammers & +3 Carts', emoji: '🎁', carts: 3, fp: 0, hammers: 2 },
  { day: 6, title: '+7,500 Food Points (FP)', emoji: '💰', carts: 0, fp: 7500, hammers: 0 },
  {
    day: 7,
    title: 'Reddit Gold Chest: +15,000 FP + 3 Hammers + 5 Carts',
    emoji: '🏆',
    carts: 5,
    fp: 15000,
    hammers: 3,
    highlight: true,
  },
];

export interface WeeklyChallengeDef {
  id: 'weekly_treats' | 'weekly_upstairs' | 'weekly_score';
  tier: 'Bronze' | 'Silver' | 'Gold';
  title: string;
  emoji: string;
  target: number;
  rewardLabel: string;
  rewardFp: number;
  rewardHammers: number;
  rewardCarts: number;
}

export const WEEKLY_CHALLENGES: WeeklyChallengeDef[] = [
  {
    id: 'weekly_treats',
    tier: 'Bronze',
    title: 'Eat 100 Treats Across Runs',
    emoji: '🍔',
    target: 100,
    rewardLabel: '+4,000 FP',
    rewardFp: 4000,
    rewardHammers: 0,
    rewardCarts: 0,
  },
  {
    id: 'weekly_upstairs',
    tier: 'Silver',
    title: 'Climb to the 2nd-Floor Gallery 3 Times',
    emoji: '🏛️',
    target: 3,
    rewardLabel: '+8,000 FP + 2 Hammers 🔨',
    rewardFp: 8000,
    rewardHammers: 2,
    rewardCarts: 0,
  },
  {
    id: 'weekly_score',
    tier: 'Gold',
    title: 'Hit 50,000 Score in a Single Run',
    emoji: '🏆',
    target: 50000,
    rewardLabel: '+15,000 FP + Shop Outfit!',
    rewardFp: 15000,
    rewardHammers: 0,
    rewardCarts: 0,
  },
];

export interface RedditDailyChallengeDef {
  dateKey: string;
  seedNumber: number;
  headline: string;
  targetScore: number;
  targetTreats: number;
  rewardFp: number;
  rewardHammers: number;
  rewardCarts: number;
  rewardSummary: string;
}

const DAILY_MISSION_FLAVORS = [
  'Midnight Fridge Raid',
  'Upvote Sprint Dash',
  'Karma Cake Heist',
  'Front-Page Escape',
  'Golden Spoon Run',
  'Plushie Hallway Blitz',
  'Boba Tea Getaway',
];

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyChallengeForDate(dateKey: string): RedditDailyChallengeDef {
  const hash = hashDateKey(dateKey);
  const flavor = DAILY_MISSION_FLAVORS[hash % DAILY_MISSION_FLAVORS.length];
  const seedNumber = (hash % 99) + 1;
  return {
    dateKey,
    seedNumber,
    headline: flavor,
    targetScore: 25000,
    targetTreats: 25,
    rewardFp: 3500,
    rewardHammers: 1,
    rewardCarts: 2,
    rewardSummary: '+3,500 FP + 1 Hammer 🔨 + 2 Carts 🛒',
  };
}

export interface RedditRankInfo {
  title: string;
  emoji: string;
  nextScore: number | null;
}

export function getRedditRankTitle(score: number): RedditRankInfo {
  if (score >= 100000) {
    return { title: 'r/GamesOnReddit Legend', emoji: '👑', nextScore: null };
  }
  if (score >= 50000) {
    return { title: 'Karma Chaser', emoji: '🔥', nextScore: 100000 };
  }
  if (score >= 25000) {
    return { title: 'Upvote Sprinter', emoji: '⬆️', nextScore: 50000 };
  }
  if (score >= 8000) {
    return { title: 'Snack Lurker', emoji: '🍿', nextScore: 25000 };
  }
  return { title: 'New Redditor', emoji: '🌱', nextScore: 8000 };
}

export interface CommunityRunnerEntry {
  handle: string;
  char: 'mochi' | 'smochi';
  score: number;
  streak: number;
}

const DAILY_HANDLES = [
  'u/BobaBandit99',
  'u/PlushieDasher',
  'u/MidnightSnacker',
  'u/MochiEnjoyer',
  'u/SmochiSpeedrun',
  'u/SugarKarma',
  'u/UpstairsRunner',
  'u/JetpackBear',
];

export function getDailyCommunityLeaderboard(dateKey: string): CommunityRunnerEntry[] {
  const seed = hashDateKey(dateKey);
  const baseScores = [84500, 62300, 44150, 27900, 14600];
  return baseScores.map((base, idx) => {
    const jitter = ((seed >> (idx * 4)) & 0xf) * 320;
    const handle = DAILY_HANDLES[(seed + idx * 3) % DAILY_HANDLES.length];
    return {
      handle,
      char: (seed + idx) % 2 === 0 ? 'mochi' : 'smochi',
      score: base + jitter,
      streak: ((seed + idx) % 9) + 2,
    };
  });
}

export function getCurrentWeekKey(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
