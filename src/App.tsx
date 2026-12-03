import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  Check,
  Copy,
  Flame,
  Home,
  Pause,
  Play,
  Shirt,
  ShoppingBag,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CharacterId, GamePhase, RideKind, RunStats } from './types';
import { soundEngine } from './audio/soundEngine';
import { Plush3DPortrait } from './components/Plush3DPortrait';
import { SplashScreen } from './components/SplashScreen';
import {
  CutsceneBeat,
  RunnerEngineActions,
  SubwaySurfers3DEngine,
} from './components/SubwaySurfers3DEngine';
import { ZONE_META } from './components/roomZones';
import {
  ALL_WARDROBE_ITEMS,
  getRarityBadgeStyle,
  getWardrobeItem,
  getWardrobeItemsForTab,
  LEGACY_WARDROBE_MAP,
  MOCHI_OUTFITS_12,
  SMOCHI_OUTFITS_12,
  WardrobeItemDef,
  WardrobeTabId,
} from './data/outfits';
import {
  DAILY_STREAK_LADDER,
  getCurrentWeekKey,
  getDailyChallengeForDate,
  getDailyCommunityLeaderboard,
  getRedditRankTitle,
  WEEKLY_CHALLENGES,
} from './data/rewards';

const STORAGE_KEY = 'mochi_smochi_snack_escape_v1';
const CART_PRICE_FP = 100;
const HAMMER_PRICE_FP = 100;
const HAMMER_DAILY_LIMIT = 5;
const DAILY_FREE_CARTS = 5;

interface SavedProgress {
  selectedChar: CharacterId;
  highScore: number;
  streak: number;
  lastPlayedDate: string;
  foodPointsWallet: number;
  ownedCarts: number;
  ownedHammers: number;
  lastDailyRewardDate: string;
  hammerBoughtDate: string;
  hammersBoughtToday: number;
  unlockedOutfits: string[];
  equippedMochiOutfit: string | null;
  equippedMochiHat: string | null;
  equippedMochiShoes: string | null;
  equippedSmochiOutfit: string | null;
  equippedSmochiHat: string | null;
  equippedSmochiShoes: string | null;
  lastStreakLadderClaimDate: string;
  streakLadderStep: number;
  weeklyKey: string;
  weeklyTreatsEaten: number;
  weeklyBestRunScore: number;
  weeklyUpstairsClimbs: number;
  weeklyClaimedIds: string[];
  dailyChallengeDate: string;
  dailyBestScore: number;
  dailyBestTreats: number;
  dailyChallengeCompletedDate: string;
  lastDailyChallengeClaimDate: string;
}

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTimeUntilMidnightString(): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function loadProgress(): { progress: SavedProgress; claimedDailyReward: boolean } {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const currentWeek = getCurrentWeekKey();

  const defaultProgress: SavedProgress = {
    selectedChar: 'mochi',
    highScore: 0,
    streak: 1,
    lastPlayedDate: '',
    foodPointsWallet: 0,
    ownedCarts: DAILY_FREE_CARTS,
    ownedHammers: 0,
    lastDailyRewardDate: today,
    hammerBoughtDate: today,
    hammersBoughtToday: 0,
    unlockedOutfits: [],
    equippedMochiOutfit: null,
    equippedMochiHat: null,
    equippedMochiShoes: null,
    equippedSmochiOutfit: null,
    equippedSmochiHat: null,
    equippedSmochiShoes: null,
    lastStreakLadderClaimDate: '',
    streakLadderStep: 0,
    weeklyKey: currentWeek,
    weeklyTreatsEaten: 0,
    weeklyBestRunScore: 0,
    weeklyUpstairsClimbs: 0,
    weeklyClaimedIds: [],
    dailyChallengeDate: today,
    dailyBestScore: 0,
    dailyBestTreats: 0,
    dailyChallengeCompletedDate: '',
    lastDailyChallengeClaimDate: '',
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        progress: defaultProgress,
        claimedDailyReward: true,
      };
    }

    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    let streak = typeof parsed.streak === 'number' && parsed.streak >= 1 ? parsed.streak : 1;
    const lastPlayedDate = parsed.lastPlayedDate || '';
    if (lastPlayedDate && lastPlayedDate !== today && lastPlayedDate !== yesterday) {
      streak = 1;
    }

    let ownedCarts =
      typeof parsed.ownedCarts === 'number' && parsed.ownedCarts >= 0
        ? Math.floor(parsed.ownedCarts)
        : 0;
    const prevRewardDate = parsed.lastDailyRewardDate || '';
    let claimedDailyReward = false;
    if (prevRewardDate !== today) {
      ownedCarts += DAILY_FREE_CARTS;
      claimedDailyReward = true;
    }

    const hammersBoughtToday =
      parsed.hammerBoughtDate === today && typeof parsed.hammersBoughtToday === 'number'
        ? Math.max(0, Math.min(HAMMER_DAILY_LIMIT, Math.floor(parsed.hammersBoughtToday)))
        : 0;

    const sameWeek = parsed.weeklyKey === currentWeek;
    const rawUnlocked = Array.isArray(parsed.unlockedOutfits)
      ? parsed.unlockedOutfits.filter((x): x is string => typeof x === 'string')
      : [];
    const unlockedOutfits = Array.from(
      new Set(rawUnlocked.map((id) => LEGACY_WARDROBE_MAP[id] ?? id)),
    ).filter((id) => Boolean(getWardrobeItem(id)));

    const migrateEquipped = (
      rawId: unknown,
      expectedSlot: 'outfit' | 'hat' | 'shoes',
    ): string | null => {
      if (typeof rawId !== 'string') return null;
      const mapped = LEGACY_WARDROBE_MAP[rawId] ?? rawId;
      if (!unlockedOutfits.includes(mapped)) return null;
      return getWardrobeItem(mapped)?.slot === expectedSlot ? mapped : null;
    };

    const parsedAny = parsed as Record<string, unknown>;

    const rawLadderDate = typeof parsed.lastStreakLadderClaimDate === 'string' ? parsed.lastStreakLadderClaimDate : '';
    let ladderStep =
      typeof parsed.streakLadderStep === 'number' && parsed.streakLadderStep >= 0
        ? Math.min(7, Math.floor(parsed.streakLadderStep))
        : 0;
    if (rawLadderDate !== today && ladderStep >= 7) {
      ladderStep = 0;
    }

    return {
      progress: {
        selectedChar: parsed.selectedChar === 'smochi' ? 'smochi' : 'mochi',
        highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
        streak,
        lastPlayedDate,
        foodPointsWallet:
          typeof parsed.foodPointsWallet === 'number' && parsed.foodPointsWallet >= 0
            ? Math.floor(parsed.foodPointsWallet)
            : 0,
        ownedCarts,
        ownedHammers:
          typeof parsed.ownedHammers === 'number' && parsed.ownedHammers >= 0
            ? Math.floor(parsed.ownedHammers)
            : 0,
        lastDailyRewardDate: today,
        hammerBoughtDate: today,
        hammersBoughtToday,
        unlockedOutfits,
        equippedMochiOutfit: migrateEquipped(parsed.equippedMochiOutfit, 'outfit'),
        equippedMochiHat:
          migrateEquipped(parsedAny.equippedMochiHat, 'hat') ??
          migrateEquipped(parsed.equippedMochiOutfit, 'hat'),
        equippedMochiShoes: migrateEquipped(parsedAny.equippedMochiShoes, 'shoes'),
        equippedSmochiOutfit: migrateEquipped(parsed.equippedSmochiOutfit, 'outfit'),
        equippedSmochiHat:
          migrateEquipped(parsedAny.equippedSmochiHat, 'hat') ??
          migrateEquipped(parsed.equippedSmochiOutfit, 'hat'),
        equippedSmochiShoes: migrateEquipped(parsedAny.equippedSmochiShoes, 'shoes'),
        lastStreakLadderClaimDate: rawLadderDate,
        streakLadderStep: ladderStep,
        weeklyKey: currentWeek,
        weeklyTreatsEaten:
          sameWeek && typeof parsed.weeklyTreatsEaten === 'number'
            ? Math.max(0, Math.floor(parsed.weeklyTreatsEaten))
            : 0,
        weeklyBestRunScore:
          sameWeek && typeof parsed.weeklyBestRunScore === 'number'
            ? Math.max(0, Math.floor(parsed.weeklyBestRunScore))
            : 0,
        weeklyUpstairsClimbs:
          sameWeek && typeof parsedAny.weeklyUpstairsClimbs === 'number'
            ? Math.max(0, Math.floor(parsedAny.weeklyUpstairsClimbs))
            : 0,
        weeklyClaimedIds:
          sameWeek && Array.isArray(parsed.weeklyClaimedIds)
            ? parsed.weeklyClaimedIds.filter((x): x is string => typeof x === 'string')
            : [],
        dailyChallengeDate: today,
        dailyBestScore:
          parsedAny.lastDailyChallengeClaimDate === today
            ? 25000
            : parsedAny.dailyChallengeDate === today && typeof parsedAny.dailyBestScore === 'number'
              ? Math.max(0, Math.floor(parsedAny.dailyBestScore))
              : 0,
        dailyBestTreats:
          parsedAny.lastDailyChallengeClaimDate === today
            ? 25
            : parsedAny.dailyChallengeDate === today && typeof parsedAny.dailyBestTreats === 'number'
              ? Math.max(0, Math.floor(parsedAny.dailyBestTreats))
              : 0,
        dailyChallengeCompletedDate:
          parsedAny.lastDailyChallengeClaimDate === today
            ? today
            : typeof parsedAny.dailyChallengeCompletedDate === 'string' &&
                parsedAny.dailyChallengeCompletedDate === today
              ? today
              : '',
        lastDailyChallengeClaimDate:
          typeof parsedAny.lastDailyChallengeClaimDate === 'string'
            ? parsedAny.lastDailyChallengeClaimDate
            : '',
      },
      claimedDailyReward,
    };
  } catch {
    return {
      progress: defaultProgress,
      claimedDailyReward: true,
    };
  }
}

const INITIAL_STATS: RunStats = {
  score: 0,
  treatsEaten: 0,
  combo: 1,
  chaserClose: true,
  speedLevel: 1,
  zoneIndex: 0,
  runFoodPoints: 0,
  activeRide: null,
  rideSecondsLeft: 0,
  spookySecondsLeft: 0,
  jetpackSecondsLeft: 0,
  jetpackProgress: 0,
  upstairsSecondsLeft: 0,
  basementSecondsLeft: 0,
  basementAquariumSecondsLeft: 0,
};

interface PopupItem {
  id: number;
  text: string;
}

interface DevvitRuntimeGlobal {
  webViewMode?: number | string;
  entrypoints?: Record<string, string>;
  context?: unknown;
}

function getDevvitGlobal(): DevvitRuntimeGlobal | undefined {
  return (globalThis as { devvit?: DevvitRuntimeGlobal }).devvit;
}

function isExpandedGameMode(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  if (path.includes('game.html') || path.endsWith('/game')) {
    return true;
  }
  const devvitGlobal = getDevvitGlobal();
  if (devvitGlobal) {
    if (
      devvitGlobal.webViewMode === 2 ||
      devvitGlobal.webViewMode === 'IMMERSIVE_MODE' ||
      devvitGlobal.webViewMode === 'expanded'
    ) {
      return true;
    }
    const isMobileViewport =
      window.innerWidth <= 768 ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    if (isMobileViewport && window.innerHeight > 520) {
      return true;
    }
  }
  return false;
}

export default function App() {
  const initialLoadRef = useRef<{ progress: SavedProgress; claimedDailyReward: boolean } | null>(
    null,
  );
  if (!initialLoadRef.current) {
    initialLoadRef.current = loadProgress();
  }

  const [initialExpandedMode] = useState<boolean>(() => isExpandedGameMode());
  const [saved, setSaved] = useState<SavedProgress>(initialLoadRef.current.progress);
  const [dailyRewardBanner, setDailyRewardBanner] = useState<boolean>(
    initialLoadRef.current.claimedDailyReward,
  );
  const [outfitsOpen, setOutfitsOpen] = useState(false);
  const [wardrobeTab, setWardrobeTab] = useState<WardrobeTabId>('mochi_outfits');
  const [wardrobePreviewChar, setWardrobePreviewChar] = useState<CharacterId>('mochi');
  const [previewOutfitId, setPreviewOutfitId] = useState<string | null>(null);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [rewardsTab, setRewardsTab] = useState<'daily' | 'streak' | 'weekly' | 'ranks'>('daily');
  const [dailyCountdown, setDailyCountdown] = useState<string>(() => getTimeUntilMidnightString());
  const [copiedFlex, setCopiedFlex] = useState(false);
  const [rewardFeedback, setRewardFeedback] = useState<string | null>(null);
  const [shopFeedback, setShopFeedback] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(() => !isExpandedGameMode());
  const [phase, setPhase] = useState<GamePhase>(() =>
    isExpandedGameMode() ? 'PLAYING' : 'START',
  );
  const [stats, setStats] = useState<RunStats>(INITIAL_STATS);
  const [finalStats, setFinalStats] = useState<RunStats>(INITIAL_STATS);
  const [isNewBest, setIsNewBest] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [popups, setPopups] = useState<PopupItem[]>([]);
  const [milestoneToast, setMilestoneToast] = useState<string | null>(null);
  const [copiedScore, setCopiedScore] = useState(false);
  const [nextRidePreview, setNextRidePreview] = useState<RideKind>('cart');
  const [hammerCountdown, setHammerCountdown] = useState(3.0);
  const [cutsceneInfo, setCutsceneInfo] = useState<{
    beat: CutsceneBeat;
    secondsLeft: number;
    progress: number;
  }>({ beat: 'sneak', secondsLeft: 10, progress: 0 });

  const popupIdRef = useRef(0);
  const bonkTimerRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);
  const shopFeedbackTimerRef = useRef<number | null>(null);
  const dailyCompletedRef = useRef<string>(
    initialLoadRef.current.progress.dailyChallengeCompletedDate ||
      initialLoadRef.current.progress.lastDailyChallengeClaimDate,
  );
  const latestRunStatsRef = useRef<RunStats>(INITIAL_STATS);
  const engineActionsRef = useRef<RunnerEngineActions | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // ignore storage quota errors
    }
  }, [saved]);

  useEffect(() => {
    if ((phase !== 'START' && phase !== 'GAME_OVER') || !rewardsOpen) return;
    setDailyCountdown(getTimeUntilMidnightString());
    const id = window.setInterval(() => {
      setDailyCountdown(getTimeUntilMidnightString());
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, rewardsOpen]);

  useEffect(() => {
    return () => {
      if (bonkTimerRef.current) window.clearTimeout(bonkTimerRef.current);
      if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
      if (shopFeedbackTimerRef.current) window.clearTimeout(shopFeedbackTimerRef.current);
      soundEngine.stopMusic();
    };
  }, []);

  useEffect(() => {
    if (phase !== 'HAMMER_SAVE') return;
    setHammerCountdown(3.0);
    const startMs = performance.now();
    const id = window.setInterval(() => {
      const rem = Math.max(0, 3.0 - (performance.now() - startMs) / 1000);
      setHammerCountdown(rem);
      if (rem <= 0) {
        window.clearInterval(id);
        engineActionsRef.current?.forfeitHammer();
      }
    }, 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        engineActionsRef.current?.smashWithHammer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [phase]);

  const showShopFeedback = (message: string) => {
    setShopFeedback(message);
    if (shopFeedbackTimerRef.current) window.clearTimeout(shopFeedbackTimerRef.current);
    shopFeedbackTimerRef.current = window.setTimeout(() => {
      setShopFeedback(null);
    }, 2000);
  };

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
    if (!next) soundEngine.playClick();
  };

  const flushDailyAttemptProgress = useCallback((runScore: number, runTreats: number) => {
    const today = getTodayKey();
    const challenge = getDailyChallengeForDate(today);
    const completedThisRun =
      runScore >= challenge.targetScore && runTreats >= challenge.targetTreats;

    setSaved((prev) => {
      const sameDay = prev.dailyChallengeDate === today;
      const prevScore = sameDay ? prev.dailyBestScore : 0;
      const prevTreats = sameDay ? prev.dailyBestTreats : 0;
      const prevDone = sameDay && prev.dailyChallengeCompletedDate === today;

      const prevCombined =
        Math.min(1, prevScore / challenge.targetScore) +
        Math.min(1, prevTreats / challenge.targetTreats);
      const nextCombined =
        Math.min(1, runScore / challenge.targetScore) +
        Math.min(1, runTreats / challenge.targetTreats);

      if (!completedThisRun && prevDone) return prev;
      if (!completedThisRun && nextCombined <= prevCombined) {
        if (sameDay) return prev;
      }

      return {
        ...prev,
        dailyChallengeDate: today,
        dailyBestScore: completedThisRun
          ? Math.max(prevScore, runScore)
          : nextCombined > prevCombined
            ? runScore
            : prevScore,
        dailyBestTreats: completedThisRun
          ? Math.max(prevTreats, runTreats)
          : nextCombined > prevCombined
            ? runTreats
            : prevTreats,
        dailyChallengeCompletedDate:
          completedThisRun || prevDone ? today : '',
      };
    });
  }, []);

  const handlePauseRun = useCallback(() => {
    if (phase !== 'PLAYING') return;
    flushDailyAttemptProgress(latestRunStatsRef.current.score, latestRunStatsRef.current.treatsEaten);
    soundEngine.stopMusic();
    soundEngine.playClick();
    setPhase('PAUSED');
  }, [phase, flushDailyAttemptProgress]);

  const handleResumeRun = useCallback(() => {
    if (phase !== 'PAUSED') return;
    soundEngine.playClick();
    soundEngine.startMusic();
    setPhase('PLAYING');
  }, [phase]);

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        if (phase === 'PLAYING') {
          handlePauseRun();
        } else {
          handleResumeRun();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handlePauseRun, handleResumeRun]);

  const handleSelectChar = (char: CharacterId) => {
    soundEngine.playSqueak();
    setSaved((prev) => ({ ...prev, selectedChar: char }));
  };

  const recordRunDay = useCallback(() => {
    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    setSaved((prev) => {
      if (prev.lastPlayedDate === today) return prev;
      const nextStreak = prev.lastPlayedDate === yesterday ? prev.streak + 1 : 1;
      return {
        ...prev,
        streak: nextStreak,
        lastPlayedDate: today,
      };
    });
  }, []);

  const handleStartRun = useCallback(() => {
    if (bonkTimerRef.current) {
      window.clearTimeout(bonkTimerRef.current);
      bonkTimerRef.current = null;
    }
    if (milestoneTimerRef.current) {
      window.clearTimeout(milestoneTimerRef.current);
      milestoneTimerRef.current = null;
    }
    setShowSplash(false);
    setOutfitsOpen(false);
    setRewardsOpen(false);
    setDailyRewardBanner(false);
    soundEngine.cancelCutsceneVoice();
    soundEngine.playChime();
    soundEngine.setMusicMode('normal');
    soundEngine.setMusicSpeed(1);
    soundEngine.startMusic();
    recordRunDay();
    setStats(INITIAL_STATS);
    setFinalStats(INITIAL_STATS);
    setIsNewBest(false);
    setCopiedScore(false);
    setPopups([]);
    setMilestoneToast(null);
    setPhase('PLAYING');
  }, [recordRunDay]);

  const handlePlayStoryCutscene = useCallback(() => {
    if (bonkTimerRef.current) {
      window.clearTimeout(bonkTimerRef.current);
      bonkTimerRef.current = null;
    }
    if (milestoneTimerRef.current) {
      window.clearTimeout(milestoneTimerRef.current);
      milestoneTimerRef.current = null;
    }
    soundEngine.stopMusic();
    soundEngine.cancelCutsceneVoice();
    soundEngine.setMusicMode('normal');
    soundEngine.setMusicSpeed(1);
    setShowSplash(false);
    setOutfitsOpen(false);
    setRewardsOpen(false);
    setDailyRewardBanner(false);
    setPopups([]);
    setMilestoneToast(null);
    setStats(INITIAL_STATS);
    setFinalStats(INITIAL_STATS);
    setIsNewBest(false);
    setCopiedScore(false);
    soundEngine.playClick();
    setCutsceneInfo({ beat: 'sneak', secondsLeft: 10, progress: 0 });
    setPhase('CUTSCENE');
  }, []);

  const handleTapToRun = useCallback(
    async (e?: ReactMouseEvent<HTMLButtonElement>) => {
      const nativeEvent = e?.nativeEvent;
      const alreadyExpanded = isExpandedGameMode();
      const devvitGlobal = getDevvitGlobal();

      setShowSplash(false);
      soundEngine.cancelCutsceneVoice();

      if (devvitGlobal && !alreadyExpanded && nativeEvent) {
        try {
          const { requestExpandedMode } = await import('@devvit/web/client');
          await requestExpandedMode(nativeEvent, 'game');
          const gameEntry = devvitGlobal.entrypoints?.game;
          if (gameEntry) {
            try {
              const entryPath = new URL(gameEntry, window.location.href).pathname;
              if (entryPath !== window.location.pathname) {
                return;
              }
            } catch {
              return;
            }
          }
        } catch {
          // Fallback to starting directly if already expanded or outside Reddit
        }
      }

      handleStartRun();
    },
    [handleStartRun],
  );

  useEffect(() => {
    if (!initialExpandedMode) return;
    recordRunDay();
    soundEngine.setMusicMode('normal');
    soundEngine.setMusicSpeed(1);
    soundEngine.startMusic();
    const unlockAudioOnFirstGesture = () => {
      soundEngine.startMusic();
    };
    window.addEventListener('pointerdown', unlockAudioOnFirstGesture, { once: true });
    window.addEventListener('keydown', unlockAudioOnFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudioOnFirstGesture);
      window.removeEventListener('keydown', unlockAudioOnFirstGesture);
    };
  }, [initialExpandedMode, recordRunDay]);

  const handleCutsceneUpdate = useCallback(
    (info: { beat: CutsceneBeat; secondsLeft: number; progress: number }) => {
      setCutsceneInfo(info);
    },
    [],
  );

  const handleSkipCutscene = () => {
    soundEngine.cancelCutsceneVoice();
    handleStartRun();
  };

  const handleTreatPopup = useCallback((text: string) => {
    if (
      text.startsWith('⚡') ||
      text.startsWith('🕷️') ||
      text.startsWith('🏠') ||
      text.startsWith('🚀') ||
      text.startsWith('💥') ||
      text.startsWith('🪜') ||
      text.startsWith('🏛️') ||
      text.startsWith('⬇️') ||
      text.startsWith('🎉') ||
      text.includes('Collected!')
    ) {
      setMilestoneToast(text);
      if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
      milestoneTimerRef.current = window.setTimeout(() => {
        setMilestoneToast(null);
      }, 2800);
      return;
    }
    const id = ++popupIdRef.current;
    setPopups((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 1150);
  }, []);

  const checkDailyChallengeCompletion = useCallback(
    (nextScore: number, nextTreats: number) => {
      const today = getTodayKey();
      if (dailyCompletedRef.current === today) return;
      const challenge = getDailyChallengeForDate(today);
      if (nextScore < challenge.targetScore || nextTreats < challenge.targetTreats) return;

      dailyCompletedRef.current = today;
      soundEngine.playChime();
      flushDailyAttemptProgress(nextScore, nextTreats);
      handleTreatPopup(
        `🎉 Daily Seed #${challenge.seedNumber} Complete! Claim in 🏆 REWARDS!`,
      );
    },
    [flushDailyAttemptProgress, handleTreatPopup],
  );

  const handleStatsUpdate = useCallback(
    (nextStats: RunStats) => {
      latestRunStatsRef.current = nextStats;
      setStats(nextStats);
      checkDailyChallengeCompletion(nextStats.score, nextStats.treatsEaten);
    },
    [checkDailyChallengeCompletion],
  );

  const handleFoodPointsEarned = useCallback((amount: number) => {
    if (amount <= 0) return;
    setSaved((prev) => ({
      ...prev,
      foodPointsWallet: prev.foodPointsWallet + amount,
    }));
  }, []);

  const handleTreatCollected = useCallback((count = 1) => {
    const wk = getCurrentWeekKey();
    setSaved((prev) => {
      const sameWeek = prev.weeklyKey === wk;
      return {
        ...prev,
        weeklyKey: wk,
        weeklyTreatsEaten: (sameWeek ? prev.weeklyTreatsEaten : 0) + count,
        weeklyBestRunScore: sameWeek ? prev.weeklyBestRunScore : 0,
        weeklyUpstairsClimbs: sameWeek ? prev.weeklyUpstairsClimbs : 0,
        weeklyClaimedIds: sameWeek ? prev.weeklyClaimedIds : [],
      };
    });
  }, []);

  const handleUpstairsClimbed = useCallback(() => {
    const wk = getCurrentWeekKey();
    setSaved((prev) => {
      const sameWeek = prev.weeklyKey === wk;
      return {
        ...prev,
        weeklyKey: wk,
        weeklyTreatsEaten: sameWeek ? prev.weeklyTreatsEaten : 0,
        weeklyBestRunScore: sameWeek ? prev.weeklyBestRunScore : 0,
        weeklyUpstairsClimbs: (sameWeek ? prev.weeklyUpstairsClimbs : 0) + 1,
        weeklyClaimedIds: sameWeek ? prev.weeklyClaimedIds : [],
      };
    });
  }, []);

  const handleJetpackActivated = useCallback(() => {
    // Jetpack activation tracked in engine; preserved as non-destructive hook
  }, []);

  const handleInventoryPowerupCollected = useCallback((kind: 'hammer' | 'cart') => {
    setSaved((prev) => ({
      ...prev,
      ownedHammers: kind === 'hammer' ? prev.ownedHammers + 1 : prev.ownedHammers,
      ownedCarts: kind === 'cart' ? prev.ownedCarts + 1 : prev.ownedCarts,
    }));
  }, []);

  const handleConsumeCart = useCallback(() => {
    setSaved((prev) => ({
      ...prev,
      ownedCarts: Math.max(0, prev.ownedCarts - 1),
    }));
  }, []);

  const handleConsumeHammer = useCallback(() => {
    setSaved((prev) => ({
      ...prev,
      ownedHammers: Math.max(0, prev.ownedHammers - 1),
    }));
  }, []);

  const handleHammerSaveStart = useCallback((saveStats: RunStats) => {
    setStats(saveStats);
    setHammerCountdown(3.0);
    setPhase('HAMMER_SAVE');
  }, []);

  const handleHammerSaveResolved = useCallback(() => {
    setPhase('PLAYING');
  }, []);

  const handleSummonRide = () => {
    if (saved.ownedCarts <= 0 || stats.activeRide !== null || phase !== 'PLAYING') return;
    engineActionsRef.current?.summonRide(nextRidePreview);
    setNextRidePreview((prev) => (prev === 'cart' ? 'train' : 'cart'));
  };

  const handleBuyCarts = (qty: 1 | 5 | 10) => {
    const totalCost = qty * CART_PRICE_FP;
    if (saved.foodPointsWallet < totalCost) return;
    soundEngine.playChime();
    setSaved((prev) => {
      if (prev.foodPointsWallet < totalCost) return prev;
      return {
        ...prev,
        foodPointsWallet: prev.foodPointsWallet - totalCost,
        ownedCarts: prev.ownedCarts + qty,
      };
    });
    showShopFeedback(`🛒 Added +${qty} ${qty === 1 ? 'Shopping Cart' : 'Shopping Carts'}!`);
  };

  const handleBuyHammers = (qty: number) => {
    if (qty <= 0) return;
    const today = getTodayKey();
    const currentBoughtToday =
      saved.hammerBoughtDate === today ? saved.hammersBoughtToday : 0;
    const remainingCap = Math.max(0, HAMMER_DAILY_LIMIT - currentBoughtToday);
    const actualQty = Math.min(qty, remainingCap);
    const totalCost = actualQty * HAMMER_PRICE_FP;
    if (actualQty <= 0 || saved.foodPointsWallet < totalCost) return;

    soundEngine.playChime();
    setSaved((prev) => {
      const boughtToday = prev.hammerBoughtDate === today ? prev.hammersBoughtToday : 0;
      const capLeft = Math.max(0, HAMMER_DAILY_LIMIT - boughtToday);
      const count = Math.min(qty, capLeft);
      const cost = count * HAMMER_PRICE_FP;
      if (count <= 0 || prev.foodPointsWallet < cost) return prev;
      return {
        ...prev,
        foodPointsWallet: prev.foodPointsWallet - cost,
        ownedHammers: prev.ownedHammers + count,
        hammerBoughtDate: today,
        hammersBoughtToday: boughtToday + count,
      };
    });
    showShopFeedback(
      `🔨 Added +${actualQty} Golden ${actualQty === 1 ? 'Hammer' : 'Hammers'}!`,
    );
  };

  const getEquippedFor = (char: CharacterId, slot: 'outfit' | 'hat' | 'shoes'): string | null => {
    if (char === 'mochi') {
      return slot === 'outfit'
        ? saved.equippedMochiOutfit
        : slot === 'hat'
          ? saved.equippedMochiHat
          : saved.equippedMochiShoes;
    }
    return slot === 'outfit'
      ? saved.equippedSmochiOutfit
      : slot === 'hat'
        ? saved.equippedSmochiHat
        : saved.equippedSmochiShoes;
  };

  const setEquippedSlot = (
    char: CharacterId,
    slot: 'outfit' | 'hat' | 'shoes',
    itemId: string | null,
  ) => {
    setSaved((prev) => {
      if (char === 'mochi') {
        return {
          ...prev,
          equippedMochiOutfit: slot === 'outfit' ? itemId : prev.equippedMochiOutfit,
          equippedMochiHat: slot === 'hat' ? itemId : prev.equippedMochiHat,
          equippedMochiShoes: slot === 'shoes' ? itemId : prev.equippedMochiShoes,
        };
      }
      return {
        ...prev,
        equippedSmochiOutfit: slot === 'outfit' ? itemId : prev.equippedSmochiOutfit,
        equippedSmochiHat: slot === 'hat' ? itemId : prev.equippedSmochiHat,
        equippedSmochiShoes: slot === 'shoes' ? itemId : prev.equippedSmochiShoes,
      };
    });
  };

  const handleBuyOrEquipWardrobeItem = (item: WardrobeItemDef, targetChar: CharacterId) => {
    const isUnlocked = saved.unlockedOutfits.includes(item.id);
    const currentEquipped = getEquippedFor(targetChar, item.slot);

    if (isUnlocked) {
      soundEngine.playClick();
      const nextEq = currentEquipped === item.id ? null : item.id;
      setPreviewOutfitId(nextEq);
      setEquippedSlot(targetChar, item.slot, nextEq);
      return;
    }

    if (saved.foodPointsWallet < item.priceFp) return;
    soundEngine.playChime();
    setPreviewOutfitId(item.id);
    setSaved((prev) => {
      if (prev.unlockedOutfits.includes(item.id) || prev.foodPointsWallet < item.priceFp) {
        return prev;
      }
      const nextUnlocked = [...prev.unlockedOutfits, item.id];
      if (targetChar === 'mochi') {
        return {
          ...prev,
          foodPointsWallet: prev.foodPointsWallet - item.priceFp,
          unlockedOutfits: nextUnlocked,
          equippedMochiOutfit: item.slot === 'outfit' ? item.id : prev.equippedMochiOutfit,
          equippedMochiHat: item.slot === 'hat' ? item.id : prev.equippedMochiHat,
          equippedMochiShoes: item.slot === 'shoes' ? item.id : prev.equippedMochiShoes,
        };
      }
      return {
        ...prev,
        foodPointsWallet: prev.foodPointsWallet - item.priceFp,
        unlockedOutfits: nextUnlocked,
        equippedSmochiOutfit: item.slot === 'outfit' ? item.id : prev.equippedSmochiOutfit,
        equippedSmochiHat: item.slot === 'hat' ? item.id : prev.equippedSmochiHat,
        equippedSmochiShoes: item.slot === 'shoes' ? item.id : prev.equippedSmochiShoes,
      };
    });
    showShopFeedback(
      `🛍️ Unlocked & equipped ${item.name} on ${targetChar === 'mochi' ? 'Mochi' : 'Smochi'}!`,
    );
  };

  const handleClaimDailyChallenge = () => {
    const today = getTodayKey();
    const challenge = getDailyChallengeForDate(today);
    const isCompleted =
      saved.dailyChallengeCompletedDate === today ||
      (saved.dailyChallengeDate === today &&
        saved.dailyBestScore >= challenge.targetScore &&
        saved.dailyBestTreats >= challenge.targetTreats);
    if (!isCompleted || saved.lastDailyChallengeClaimDate === today) return;

    soundEngine.playChime();
    setSaved((prev) => {
      if (prev.lastDailyChallengeClaimDate === today) return prev;
      return {
        ...prev,
        foodPointsWallet: prev.foodPointsWallet + challenge.rewardFp,
        ownedHammers: prev.ownedHammers + challenge.rewardHammers,
        ownedCarts: prev.ownedCarts + challenge.rewardCarts,
        dailyChallengeDate: today,
        dailyChallengeCompletedDate: today,
        lastDailyChallengeClaimDate: today,
      };
    });
    setRewardFeedback(
      `📅 Daily Seed #${challenge.seedNumber} Claimed: ${challenge.rewardSummary}!`,
    );
  };

  const handleClaimDailyLadderReward = () => {
    const today = getTodayKey();
    if (saved.lastStreakLadderClaimDate === today) return;
    const rawStep = saved.streakLadderStep >= 7 ? 0 : saved.streakLadderStep;
    const reward = DAILY_STREAK_LADDER[rawStep];
    if (!reward) return;

    soundEngine.playChime();
    setSaved((prev) => {
      if (prev.lastStreakLadderClaimDate === today) return prev;
      const stepIdx = prev.streakLadderStep >= 7 ? 0 : prev.streakLadderStep;
      const r = DAILY_STREAK_LADDER[stepIdx];
      return {
        ...prev,
        ownedCarts: prev.ownedCarts + r.carts,
        foodPointsWallet: prev.foodPointsWallet + r.fp,
        ownedHammers: prev.ownedHammers + r.hammers,
        lastStreakLadderClaimDate: today,
        streakLadderStep: stepIdx + 1,
      };
    });
    setRewardFeedback(`🔥 Day ${reward.day} Streak Claimed: ${reward.title}!`);
  };

  const handleClaimWeeklyChallenge = (
    challengeId: 'weekly_treats' | 'weekly_upstairs' | 'weekly_score',
  ) => {
    const wk = getCurrentWeekKey();
    const def = WEEKLY_CHALLENGES.find((c) => c.id === challengeId);
    if (!def) return;

    const currentProgress =
      challengeId === 'weekly_treats'
        ? saved.weeklyTreatsEaten
        : challengeId === 'weekly_score'
          ? saved.weeklyBestRunScore
          : saved.weeklyUpstairsClimbs;
    if (currentProgress < def.target || saved.weeklyClaimedIds.includes(challengeId)) return;

    const preferredOutfits =
      saved.selectedChar === 'mochi'
        ? [...MOCHI_OUTFITS_12, ...SMOCHI_OUTFITS_12]
        : [...SMOCHI_OUTFITS_12, ...MOCHI_OUTFITS_12];
    const freeOutfit =
      challengeId === 'weekly_score'
        ? preferredOutfits.find((item) => !saved.unlockedOutfits.includes(item.id)) ?? null
        : null;
    const extraFpIfAllOwned = challengeId === 'weekly_score' && !freeOutfit ? 5000 : 0;

    soundEngine.playChime();
    setSaved((prev) => {
      const sameWeek = prev.weeklyKey === wk;
      const claimed = sameWeek ? prev.weeklyClaimedIds : [];
      if (claimed.includes(challengeId)) return prev;
      const nextUnlocked =
        freeOutfit && !prev.unlockedOutfits.includes(freeOutfit.id)
          ? [...prev.unlockedOutfits, freeOutfit.id]
          : prev.unlockedOutfits;
      return {
        ...prev,
        weeklyKey: wk,
        foodPointsWallet: prev.foodPointsWallet + def.rewardFp + extraFpIfAllOwned,
        ownedHammers: prev.ownedHammers + def.rewardHammers,
        ownedCarts: prev.ownedCarts + def.rewardCarts,
        unlockedOutfits: nextUnlocked,
        weeklyClaimedIds: [...claimed, challengeId],
      };
    });
    if (freeOutfit) {
      setRewardFeedback(
        `🏆 Gold Quest Claimed: +15,000 FP & Unlocked ${freeOutfit.emoji} ${freeOutfit.name}!`,
      );
    } else if (extraFpIfAllOwned > 0) {
      setRewardFeedback(
        `🏆 Gold Quest Claimed: +15,000 FP (+5,000 FP Outfit Bonus)!`,
      );
    } else {
      setRewardFeedback(`🎯 Weekly Quest Claimed: ${def.rewardLabel}!`);
    }
  };

  const handleBonkCrash = useCallback(
    (crashStats: RunStats) => {
      soundEngine.stopMusic();
      soundEngine.setMusicMode('normal');
      setFinalStats(crashStats);
      setStats(crashStats);
      flushDailyAttemptProgress(crashStats.score, crashStats.treatsEaten);
      checkDailyChallengeCompletion(crashStats.score, crashStats.treatsEaten);
      const wk = getCurrentWeekKey();
      setSaved((prev) => {
        const beatBest = crashStats.score > prev.highScore;
        if (beatBest) setIsNewBest(true);
        const sameWeek = prev.weeklyKey === wk;
        const prevWeeklyBest = sameWeek ? prev.weeklyBestRunScore : 0;
        return {
          ...prev,
          highScore: Math.max(prev.highScore, crashStats.score),
          weeklyKey: wk,
          weeklyTreatsEaten: sameWeek ? prev.weeklyTreatsEaten : 0,
          weeklyBestRunScore: Math.max(prevWeeklyBest, crashStats.score),
          weeklyUpstairsClimbs: sameWeek ? prev.weeklyUpstairsClimbs : 0,
          weeklyClaimedIds: sameWeek ? prev.weeklyClaimedIds : [],
        };
      });
      setPhase('BONK_CRASH');

      if (bonkTimerRef.current) window.clearTimeout(bonkTimerRef.current);
      bonkTimerRef.current = window.setTimeout(() => {
        setPhase('GAME_OVER');
      }, 1800);
    },
    [flushDailyAttemptProgress, checkDailyChallengeCompletion],
  );

  const handleBackToMenu = () => {
    if (phase === 'PLAYING' || phase === 'PAUSED') {
      flushDailyAttemptProgress(
        latestRunStatsRef.current.score,
        latestRunStatsRef.current.treatsEaten,
      );
    }
    if (bonkTimerRef.current) {
      window.clearTimeout(bonkTimerRef.current);
      bonkTimerRef.current = null;
    }
    if (milestoneTimerRef.current) {
      window.clearTimeout(milestoneTimerRef.current);
      milestoneTimerRef.current = null;
    }
    setMilestoneToast(null);
    setOutfitsOpen(false);
    setRewardsOpen(false);
    soundEngine.stopMusic();
    soundEngine.setMusicMode('normal');
    soundEngine.playClick();
    setPhase('START');
  };

  const openUnifiedShop = (preferredTab?: WardrobeTabId) => {
    soundEngine.playClick();
    setShopFeedback(null);
    const startTab: WardrobeTabId =
      preferredTab ?? (saved.selectedChar === 'mochi' ? 'mochi_outfits' : 'smochi_outfits');
    setWardrobeTab(startTab);
    setWardrobePreviewChar(saved.selectedChar);
    setPreviewOutfitId(
      saved.selectedChar === 'mochi' ? saved.equippedMochiOutfit : saved.equippedSmochiOutfit,
    );
    setOutfitsOpen(true);
  };

  const handleCopyRedditScore = () => {
    const rank = getRedditRankTitle(Math.max(finalStats.score, saved.highScore));
    const runnerLabel =
      saved.selectedChar === 'mochi' ? 'Mochi (Polar Bear)' : 'Smochi (Panda-Cat)';
    const dailyDone = saved.lastDailyChallengeClaimDate === getTodayKey();
    const text = [
      `🐻 **Mochi & Smochi: Snack Escape!** 🐱`,
      `Runner: **${runnerLabel}** · Rank: **${rank.emoji} ${rank.title}**`,
      `Score: **${finalStats.score.toLocaleString()}** (Best: ${saved.highScore.toLocaleString()}) · Treats: **${finalStats.treatsEaten}** 🧋`,
      `Daily Streak: 🔥 **${saved.streak} ${saved.streak === 1 ? 'Day' : 'Days'}**${dailyDone ? ' · ✅ Daily Mission Complete!' : ''}`,
    ].join('\n');

    navigator.clipboard?.writeText(text).catch(() => {});
    soundEngine.playChime();
    setCopiedScore(true);
    window.setTimeout(() => setCopiedScore(false), 2400);
  };

  const handleCopyRedditFlexCard = () => {
    const rank = getRedditRankTitle(saved.highScore);
    const runnerLabel =
      saved.selectedChar === 'mochi' ? 'Mochi (Polar Bear)' : 'Smochi (Panda-Cat)';
    const dailyDone = saved.lastDailyChallengeClaimDate === getTodayKey();
    const seedDef = getDailyChallengeForDate(getTodayKey());
    const text = [
      `🐻 **Mochi & Smochi: Snack Escape!** 🐱`,
      `Main Runner: **${runnerLabel}** · Flair Rank: **${rank.emoji} ${rank.title}**`,
      `High Score: **${saved.highScore.toLocaleString()}** · Upvote Streak: 🔥 **${saved.streak} ${saved.streak === 1 ? 'Day' : 'Days'}**`,
      `Daily Seed #${seedDef.seedNumber}: ${dailyDone ? '✅ Completed!' : '🏃 In Progress'} · Outfits Owned: **${ALL_WARDROBE_ITEMS.filter((i) => saved.unlockedOutfits.includes(i.id)).length}/44**`,
    ].join('\n');

    navigator.clipboard?.writeText(text).catch(() => {});
    soundEngine.playChime();
    setCopiedFlex(true);
    window.setTimeout(() => setCopiedFlex(false), 2400);
  };

  const chaserChar: CharacterId = saved.selectedChar === 'mochi' ? 'smochi' : 'mochi';
  const todayKey = getTodayKey();
  const todayChallenge = getDailyChallengeForDate(todayKey);
  const dailyChallengeDoneToday = saved.lastDailyChallengeClaimDate === todayKey;
  const dailyChallengeCompletedToday =
    dailyChallengeDoneToday ||
    saved.dailyChallengeCompletedDate === todayKey ||
    (saved.dailyChallengeDate === todayKey &&
      saved.dailyBestScore >= todayChallenge.targetScore &&
      saved.dailyBestTreats >= todayChallenge.targetTreats);
  const canClaimDailyChallenge = dailyChallengeCompletedToday && !dailyChallengeDoneToday;
  const dailyScoreProgress = dailyChallengeDoneToday
    ? todayChallenge.targetScore
    : saved.dailyChallengeDate === todayKey
      ? Math.min(todayChallenge.targetScore, saved.dailyBestScore)
      : 0;
  const dailyTreatsProgress = dailyChallengeDoneToday
    ? todayChallenge.targetTreats
    : saved.dailyChallengeDate === todayKey
      ? Math.min(todayChallenge.targetTreats, saved.dailyBestTreats)
      : 0;

  const rankInfo = getRedditRankTitle(finalStats.score);
  const menuRank = getRedditRankTitle(saved.highScore);
  const communityBoard = getDailyCommunityLeaderboard(todayKey);
  const mergedLeaderboard = [
    ...communityBoard.map((entry) => ({ ...entry, isPlayer: false })),
    {
      handle: 'You (Runner)',
      char: saved.selectedChar,
      score: saved.highScore,
      streak: saved.streak,
      isPlayer: true,
    },
  ].sort((a, b) => b.score - a.score);

  const hammersBoughtToday =
    saved.hammerBoughtDate === todayKey ? saved.hammersBoughtToday : 0;
  const remainingHammerDailyLimit = Math.max(0, HAMMER_DAILY_LIMIT - hammersBoughtToday);
  const maxAffordableHammers = Math.floor(saved.foodPointsWallet / HAMMER_PRICE_FP);
  const maxBuyHammers = Math.min(remainingHammerDailyLimit, maxAffordableHammers);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const rideMeterFraction = stats.activeRide
    ? Math.max(0, Math.min(1, stats.rideSecondsLeft / 20))
    : saved.ownedCarts > 0
      ? 1
      : 0;
  const ringDashOffset = ringCircumference * (1 - rideMeterFraction);
  const canUseCart = !stats.activeRide && saved.ownedCarts > 0;

  const canClaimDailyLadder = saved.lastStreakLadderClaimDate !== todayKey;
  const effectiveLadderStep =
    canClaimDailyLadder && saved.streakLadderStep >= 7 ? 0 : saved.streakLadderStep;
  const claimableWeeklyCount = WEEKLY_CHALLENGES.filter((c) => {
    const val =
      c.id === 'weekly_treats'
        ? saved.weeklyTreatsEaten
        : c.id === 'weekly_score'
          ? saved.weeklyBestRunScore
          : saved.weeklyUpstairsClimbs;
    return val >= c.target && !saved.weeklyClaimedIds.includes(c.id);
  }).length;
  const claimableRewardsCount =
    (canClaimDailyChallenge ? 1 : 0) + (canClaimDailyLadder ? 1 : 0) + claimableWeeklyCount;

  const activeWardrobeList =
    wardrobeTab === 'items' ? [] : getWardrobeItemsForTab(wardrobeTab);
  const activeWardrobeChar: CharacterId =
    wardrobeTab === 'mochi_outfits'
      ? 'mochi'
      : wardrobeTab === 'smochi_outfits'
        ? 'smochi'
        : wardrobePreviewChar;
  const activePreviewDef = getWardrobeItem(previewOutfitId);
  const previewOutfitResolved =
    activePreviewDef?.slot === 'outfit' && activePreviewDef.character === activeWardrobeChar
      ? activePreviewDef.id
      : getEquippedFor(activeWardrobeChar, 'outfit');
  const previewHatResolved =
    activePreviewDef?.slot === 'hat'
      ? activePreviewDef.id
      : getEquippedFor(activeWardrobeChar, 'hat');
  const previewShoesResolved =
    activePreviewDef?.slot === 'shoes'
      ? activePreviewDef.id
      : getEquippedFor(activeWardrobeChar, 'shoes');

  const totalWardrobeOwned = ALL_WARDROBE_ITEMS.filter((item) =>
    saved.unlockedOutfits.includes(item.id),
  ).length;

  return (
    <div
      className="game-touch-lock relative h-[100dvh] w-[100vw] max-w-full overflow-hidden bg-[#0A1128] select-none touch-none overscroll-none"
      style={{ touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none' }}
    >
      {/* ==================== FULL-BLEED 3D SUBWAY SURFERS RUNNER ==================== */}
      <div className="absolute inset-0 w-full h-full">
        <SubwaySurfers3DEngine
          playerChar={saved.selectedChar}
          mochiOutfit={saved.equippedMochiOutfit}
          mochiHat={saved.equippedMochiHat}
          mochiShoes={saved.equippedMochiShoes}
          smochiOutfit={saved.equippedSmochiOutfit}
          smochiHat={saved.equippedSmochiHat}
          smochiShoes={saved.equippedSmochiShoes}
          phase={phase}
          ownedCarts={saved.ownedCarts}
          ownedHammers={saved.ownedHammers}
          actionsRef={engineActionsRef}
          onStatsUpdate={handleStatsUpdate}
          onFoodPointsEarned={handleFoodPointsEarned}
          onTreatCollected={handleTreatCollected}
          onUpstairsClimbed={handleUpstairsClimbed}
          onJetpackActivated={handleJetpackActivated}
          onInventoryPowerupCollected={handleInventoryPowerupCollected}
          onConsumeCart={handleConsumeCart}
          onConsumeHammer={handleConsumeHammer}
          onBonkCrash={handleBonkCrash}
          onHammerSaveStart={handleHammerSaveStart}
          onHammerSaveResolved={handleHammerSaveResolved}
          onTreatPopup={handleTreatPopup}
          onCutsceneUpdate={handleCutsceneUpdate}
          onCutsceneComplete={handleStartRun}
        />
      </div>

      {/* ==================== 5-SECOND ANIMATED INTRO SPLASH SCREEN ==================== */}
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      {/* ==================== FULL-SCREEN 3D CUTSCENE FLOATING HUD (Zero 2D Box!) ==================== */}
      {phase === 'CUTSCENE' && (
        <div className="relative z-20 h-full w-full pointer-events-none flex flex-col justify-between p-3 sm:p-5">
          {/* Top Bar: Floating Comic Speech / Story Beat + Skip >> Pill */}
          <div className="w-full flex items-start justify-between gap-2">
            <div className="flex-1 flex justify-start sm:justify-center">
              {cutsceneInfo.beat === 'sneak' && (
                <div className="bg-[#0F1E36]/95 border-2 border-[#38BDF8] rounded-2xl px-3.5 py-2 shadow-[0_4px_0_#060D1A] text-xs sm:text-sm font-display font-bold text-white animate-comic-pop">
                  🤫 {saved.selectedChar === 'mochi' ? 'Mochi' : 'Smochi'} sneaks up to the glowing fridge...
                </div>
              )}
              {cutsceneInfo.beat === 'munch' && (
                <div className="bg-[#FFFDF8] border-3 border-[#4A3525] rounded-2xl px-4 py-2 shadow-[0_4px_0_#4A3525] text-xs sm:text-base font-display font-bold text-[#4A3525] animate-comic-pop">
                  {saved.selectedChar === 'mochi'
                    ? '*Nom nom!* Secret chocolates! 🍫😋'
                    : '*Nom nom!* Secret chocolates & boba! 🍫🧋😋'}
                </div>
              )}
              {cutsceneInfo.beat === 'caught' && (
                <div className="max-w-[360px] bg-[#FFFFFF] border-4 border-[#0A1128] rounded-3xl px-4 py-2.5 shadow-[0_6px_0_#DC2626] text-xs sm:text-base font-display font-bold text-[#0A1128] text-center animate-comic-pop">
                  {saved.selectedChar === 'mochi'
                    ? 'HEY! MY SECRET CHOCOLATES!! GET BACK HERE MOCHI!! 😤🍫'
                    : 'HEY! YOU ATE MY CHOCOLATES?! COME HERE SMOCHI!! 😤🍫'}
                </div>
              )}
              {cutsceneInfo.beat === 'bolt' && (
                <div className="bg-[#FACC15] border-3 border-[#0A1128] rounded-full px-5 py-1.5 shadow-[0_4px_0_#060D1A] text-sm sm:text-lg font-display font-bold text-[#0A1128] animate-comic-pop">
                  😱 RUN {saved.selectedChar === 'mochi' ? 'MOCHI' : 'SMOCHI'}!!
                </div>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-2 rounded-full bg-[#0F1E36]/95 border-2 border-[#38BDF8] text-[#BAE6FD] hover:text-white shadow-[0_3px_0_#060D1A] cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleSkipCutscene}
                className="px-4 py-1.5 rounded-full bg-[#0F1E36]/95 hover:bg-[#162B4D] border-2 border-[#FACC15] text-[#FACC15] hover:text-white font-display font-bold text-xs sm:text-sm shadow-[0_3px_0_#060D1A] active:translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                Skip &gt;&gt;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== START SCREEN OVERLAY ==================== */}
      {phase === 'START' && (
        <div className="relative z-20 h-full w-full flex items-center justify-center p-1.5 min-[769px]:p-4 [@media(max-height:520px)]:p-1.5 bg-[rgba(10,17,40,0.82)]">
          <div className="w-full max-w-[520px] bg-[#0F1E36] border-3 min-[769px]:border-4 border-[#38BDF8] rounded-2xl min-[769px]:rounded-[28px] p-2 min-[769px]:p-4 [@media(max-height:520px)]:p-1.5 shadow-[0_8px_0_#060D1A,0_0_32px_rgba(56,189,248,0.22)] flex flex-col gap-1 min-[769px]:gap-2.5 [@media(max-height:520px)]:gap-1 max-h-[98dvh] overflow-y-auto touch-pan-y overscroll-contain">
            {/* Top Meta Row: Streak + Reddit Rank + Best + Mute */}
            <div className="flex items-center justify-between gap-1 min-[769px]:gap-1.5">
              <div className="flex items-center gap-1 min-[769px]:gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 bg-[#162B4D] border-2 border-[#EC4899] rounded-xl min-[769px]:rounded-2xl px-1.5 min-[769px]:px-2 py-0.5 text-[10px] min-[769px]:text-[11px] font-extrabold text-white tabular-nums">
                  <Flame className="w-3 h-3 min-[769px]:w-3.5 min-[769px]:h-3.5 text-[#EC4899] fill-[#EC4899]" />
                  {saved.streak}d
                </span>
                <span className="inline-flex items-center gap-1 bg-[#162B4D] border-2 border-[#FF4500] rounded-xl min-[769px]:rounded-2xl px-1.5 min-[769px]:px-2 py-0.5 text-[10px] min-[769px]:text-[11px] font-extrabold text-[#FDBA74]">
                  ⬆️ {menuRank.title}
                </span>
                <span className="inline-flex items-center gap-1 bg-[#162B4D] border-2 border-[#FACC15] rounded-xl min-[769px]:rounded-2xl px-1.5 min-[769px]:px-2 py-0.5 text-[10px] min-[769px]:text-[11px] font-extrabold text-[#FACC15] tabular-nums">
                  <Trophy className="w-3 h-3 min-[769px]:w-3.5 min-[769px]:h-3.5 text-[#FACC15]" />
                  {saved.highScore.toLocaleString()}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-1 min-[769px]:p-2 rounded-xl min-[769px]:rounded-2xl bg-[#162B4D] hover:bg-[#1E3A63] border-2 border-[#38BDF8] text-[#38BDF8] shadow-[0_2px_0_#060D1A] active:translate-y-0.5 cursor-pointer shrink-0"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 min-[769px]:w-4 min-[769px]:h-4" /> : <Volume2 className="w-3.5 h-3.5 min-[769px]:w-4 min-[769px]:h-4" />}
              </button>
            </div>

            {/* Daily Login Reward Banner (+5 Free Shopping Carts) */}
            {dailyRewardBanner && (
              <div className="flex items-center justify-between gap-1.5 bg-gradient-to-r from-[#162B4D] to-[#1E3A68] border-2 border-[#FACC15] rounded-xl min-[769px]:rounded-2xl px-2.5 min-[769px]:px-3 py-0.5 min-[769px]:py-1.5 shadow-[0_2px_0_#060D1A]">
                <span className="text-[10px] min-[769px]:text-xs font-extrabold text-[#FACC15] truncate">
                  🎁 Daily Login Reward: +5 Free Shopping Carts!
                </span>
                <button
                  type="button"
                  onClick={() => setDailyRewardBanner(false)}
                  aria-label="Dismiss daily reward banner"
                  className="p-0.5 rounded-lg bg-[#0F1E36] border border-[#38BDF8] text-white cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3 min-[769px]:w-3.5 min-[769px]:h-3.5" />
                </button>
              </div>
            )}

            {/* Title Banner */}
            <div className="text-center bg-gradient-to-b from-[#1A3560] to-[#112442] border-2 min-[769px]:border-3 border-[#38BDF8] rounded-xl min-[769px]:rounded-2xl px-2.5 py-1 min-[769px]:px-3 min-[769px]:py-2 [@media(max-height:520px)]:py-1 shadow-[0_3px_0_#060D1A]">
              <h1 className="font-display font-bold text-base min-[769px]:text-[26px] [@media(max-height:520px)]:text-base leading-tight text-white drop-shadow-[0_2px_0_#060D1A]">
                Mochi &amp; Smochi: <span className="text-[#FACC15]">Snack Escape!</span>
              </h1>
              <p className="text-[10px] min-[769px]:text-xs [@media(max-height:520px)]:text-[10px] font-extrabold text-[#BAE6FD] leading-tight min-[769px]:mt-0.5">
                3-Lane Cozy House Dash — Don&apos;t Get Bonked!
              </p>
            </div>

            {/* Primary CTA: Big Green TAP TO RUN! directly below Title Banner */}
            <button
              type="button"
              onClick={handleTapToRun}
              className="w-full py-1.5 min-[769px]:py-2.5 [@media(max-height:520px)]:py-1.5 px-3 min-[769px]:px-4 rounded-xl min-[769px]:rounded-2xl bg-gradient-to-b from-[#34D399] via-[#10B981] to-[#059669] border-2 min-[769px]:border-3 border-[#FACC15] shadow-[0_4px_0_#064E3B] min-[769px]:shadow-[0_6px_0_#064E3B] active:translate-y-0.5 flex items-center justify-center gap-1.5 min-[769px]:gap-2 font-display font-bold text-base min-[769px]:text-xl [@media(max-height:520px)]:text-base text-white tracking-wide cursor-pointer"
            >
              <Play className="w-4 h-4 min-[769px]:w-6 min-[769px]:h-6 fill-white" />
              TAP TO RUN!
            </button>

            {/* Wallet + Daily Seed Status Bar */}
            <div className="flex flex-col gap-1 min-[769px]:gap-1.5 bg-[#162B4D] border-2 border-[#38BDF8]/80 rounded-xl min-[769px]:rounded-2xl px-2 py-1 min-[769px]:px-2.5 min-[769px]:py-2 shadow-[0_2px_0_#060D1A]">
              <div className="flex items-center justify-between gap-1 min-[769px]:gap-1.5 flex-wrap">
                <div className="flex items-center gap-1 min-[769px]:gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 bg-[#0A1426] border min-[769px]:border-2 border-[#FACC15] rounded-lg min-[769px]:rounded-xl px-1.5 min-[769px]:px-2 py-0.5 text-[10px] min-[769px]:text-xs font-extrabold text-[#FACC15] tabular-nums">
                    🪙 {saved.foodPointsWallet.toLocaleString()} FP
                  </span>
                  <span className="inline-flex items-center gap-1 bg-[#0A1426] border min-[769px]:border-2 border-[#38BDF8] rounded-lg min-[769px]:rounded-xl px-1.5 min-[769px]:px-2 py-0.5 text-[10px] min-[769px]:text-xs font-extrabold text-[#BAE6FD] tabular-nums">
                    🛒 x{saved.ownedCarts}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-[#0A1426] border min-[769px]:border-2 border-[#EC4899] rounded-lg min-[769px]:rounded-xl px-1.5 min-[769px]:px-2 py-0.5 text-[10px] min-[769px]:text-xs font-extrabold text-[#FBCFE8] tabular-nums">
                    🔨 x{saved.ownedHammers}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 bg-[#0A1426] border border-[#38BDF8]/60 rounded-lg min-[769px]:rounded-xl px-1.5 min-[769px]:px-2 py-0.5 text-[9px] min-[769px]:text-[10px] font-extrabold text-[#BAE6FD]">
                  📅 Seed #{todayChallenge.seedNumber}
                </span>
              </div>

              {/* Compact Today's Reddit Daily Seed Pill */}
              <div
                className={`flex items-center justify-between gap-1.5 rounded-lg min-[769px]:rounded-xl px-2 min-[769px]:px-2.5 py-0.5 min-[769px]:py-1 border ${
                  dailyChallengeDoneToday
                    ? 'bg-[#064E3B]/80 border-[#10B981] text-[#A7F3D0]'
                    : canClaimDailyChallenge
                      ? 'bg-[#78350F]/80 border-[#FACC15] text-[#FEF08A]'
                      : 'bg-[#0A1426] border-[#FACC15]/80 text-[#FDE047]'
                }`}
              >
                <span className="text-[10px] min-[769px]:text-[11px] font-extrabold truncate">
                  📅 Seed #{todayChallenge.seedNumber}: {todayChallenge.headline} — 25k Score &amp; 25 Treats
                </span>
                <span className="shrink-0 text-[9px] min-[769px]:text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-[#162B4D] border border-current whitespace-nowrap">
                  {dailyChallengeDoneToday
                    ? '✅ Claimed'
                    : canClaimDailyChallenge
                      ? '🎁 Claim!'
                      : `${dailyTreatsProgress}/25 🧋`}
                </span>
              </div>
            </div>

            {/* Character Select Cards */}
            <div className="grid grid-cols-2 gap-1.5 min-[769px]:gap-2.5">
              {/* Mochi Card */}
              <button
                type="button"
                onClick={() => handleSelectChar('mochi')}
                className={`text-left rounded-xl min-[769px]:rounded-2xl border-2 min-[769px]:border-3 p-1.5 min-[769px]:p-2 [@media(max-height:520px)]:p-1.5 transition-transform cursor-pointer flex flex-col items-center ${
                  saved.selectedChar === 'mochi'
                    ? 'bg-gradient-to-b from-[#1D3F73] to-[#13294B] border-[#FACC15] ring-2 min-[769px]:ring-3 ring-[#38BDF8]/70 shadow-[0_3px_0_#060D1A] min-[769px]:shadow-[0_5px_0_#060D1A] min-[769px]:-translate-y-0.5'
                    : 'bg-[#162B4D] border-[#38BDF8]/50 hover:border-[#38BDF8] shadow-[0_2px_0_#060D1A] min-[769px]:shadow-[0_3px_0_#060D1A]'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-display font-bold text-xs min-[769px]:text-base [@media(max-height:520px)]:text-xs text-white">
                    Mochi
                  </span>
                  <span
                    className={`text-[9px] min-[769px]:text-[10px] font-extrabold px-1.5 min-[769px]:px-2 py-0.5 rounded-full border ${
                      saved.selectedChar === 'mochi'
                        ? 'bg-[#FACC15] border-[#0A1128] text-[#0A1128]'
                        : 'bg-[#0A1426] border-[#38BDF8]/60 text-[#BAE6FD]'
                    }`}
                  >
                    {saved.selectedChar === 'mochi' ? 'SELECTED' : 'Polar Bear'}
                  </span>
                </div>
                <Plush3DPortrait
                  character="mochi"
                  size={96}
                  className="!w-13 !h-13 min-[769px]:!w-24 min-[769px]:!h-24 [@media(max-height:520px)]:!w-12 [@media(max-height:520px)]:!h-12"
                  mood="happy"
                  waving={saved.selectedChar === 'mochi'}
                  outfitId={saved.equippedMochiOutfit}
                  hatId={saved.equippedMochiHat}
                  shoesId={saved.equippedMochiShoes}
                />
                <p className="text-[9px] min-[769px]:text-[11px] [@media(max-height:520px)]:text-[9px] leading-tight min-[769px]:leading-snug font-bold text-[#E2E8F0] text-center mt-0.5 [@media(max-height:520px)]:line-clamp-1 line-clamp-2 min-[769px]:line-clamp-none">
                  Ate Smochi&apos;s secret strawberry cake! Smochi is chasing him with a wooden bat!
                </p>
              </button>

              {/* Smochi Card */}
              <button
                type="button"
                onClick={() => handleSelectChar('smochi')}
                className={`text-left rounded-xl min-[769px]:rounded-2xl border-2 min-[769px]:border-3 p-1.5 min-[769px]:p-2 [@media(max-height:520px)]:p-1.5 transition-transform cursor-pointer flex flex-col items-center ${
                  saved.selectedChar === 'smochi'
                    ? 'bg-gradient-to-b from-[#1D3F73] to-[#13294B] border-[#FACC15] ring-2 min-[769px]:ring-3 ring-[#EC4899]/70 shadow-[0_3px_0_#060D1A] min-[769px]:shadow-[0_5px_0_#060D1A] min-[769px]:-translate-y-0.5'
                    : 'bg-[#162B4D] border-[#38BDF8]/50 hover:border-[#38BDF8] shadow-[0_2px_0_#060D1A] min-[769px]:shadow-[0_3px_0_#060D1A]'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-display font-bold text-xs min-[769px]:text-base [@media(max-height:520px)]:text-xs text-white">
                    Smochi
                  </span>
                  <span
                    className={`text-[9px] min-[769px]:text-[10px] font-extrabold px-1.5 min-[769px]:px-2 py-0.5 rounded-full border ${
                      saved.selectedChar === 'smochi'
                        ? 'bg-[#FACC15] border-[#0A1128] text-[#0A1128]'
                        : 'bg-[#0A1426] border-[#38BDF8]/60 text-[#BAE6FD]'
                    }`}
                  >
                    {saved.selectedChar === 'smochi' ? 'SELECTED' : 'Panda-Cat'}
                  </span>
                </div>
                <Plush3DPortrait
                  character="smochi"
                  size={96}
                  className="!w-13 !h-13 min-[769px]:!w-24 min-[769px]:!h-24 [@media(max-height:520px)]:!w-12 [@media(max-height:520px)]:!h-12"
                  mood="happy"
                  waving={saved.selectedChar === 'smochi'}
                  outfitId={saved.equippedSmochiOutfit}
                  hatId={saved.equippedSmochiHat}
                  shoesId={saved.equippedSmochiShoes}
                />
                <p className="text-[9px] min-[769px]:text-[11px] [@media(max-height:520px)]:text-[9px] leading-tight min-[769px]:leading-snug font-bold text-[#E2E8F0] text-center mt-0.5 [@media(max-height:520px)]:line-clamp-1 line-clamp-2 min-[769px]:line-clamp-none">
                  Drank Mochi&apos;s last boba tea! Mochi is chasing her with a plushie bat!
                </p>
              </button>
            </div>

            {/* Secondary Action Row: Prominent SHOP + Dedicated 🏆 REWARDS */}
            <div className="grid grid-cols-2 gap-1.5 min-[769px]:gap-2">
              <button
                type="button"
                onClick={() => openUnifiedShop()}
                className="py-1.5 min-[769px]:py-2.5 [@media(max-height:520px)]:py-1.5 px-2.5 min-[769px]:px-3 rounded-xl min-[769px]:rounded-2xl bg-gradient-to-r from-[#FACC15] via-[#A855F7] to-[#6D28D9] border-2 min-[769px]:border-3 border-[#FDE047] shadow-[0_3px_0_#3B0764] min-[769px]:shadow-[0_5px_0_#3B0764,0_0_16px_rgba(250,204,21,0.34)] active:translate-y-0.5 flex items-center justify-center gap-1.5 min-[769px]:gap-2 font-display font-bold text-xs min-[769px]:text-base [@media(max-height:520px)]:text-xs text-white cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 min-[769px]:w-5 min-[769px]:h-5 text-[#FDE047] shrink-0" />
                <span className="leading-tight text-left drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                  🛍️ SHOP
                  <span className="block text-[9px] min-[769px]:text-[10px] font-extrabold text-[#FEF08A]">
                    Outfits, Hats &amp; Shoes
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRewardFeedback(null);
                  setCopiedFlex(false);
                  setRewardsTab(
                    canClaimDailyChallenge
                      ? 'daily'
                      : canClaimDailyLadder
                        ? 'streak'
                        : claimableWeeklyCount > 0
                          ? 'weekly'
                          : 'daily',
                  );
                  setRewardsOpen(true);
                }}
                className="relative py-1.5 min-[769px]:py-2.5 [@media(max-height:520px)]:py-1.5 px-2.5 min-[769px]:px-3 rounded-xl min-[769px]:rounded-2xl bg-gradient-to-r from-[#FF4500] via-[#F97316] to-[#F59E0B] border-2 min-[769px]:border-3 border-[#FDE047] shadow-[0_3px_0_#7C2D12] min-[769px]:shadow-[0_5px_0_#7C2D12,0_0_18px_rgba(249,115,22,0.42)] active:translate-y-0.5 flex items-center justify-center gap-1.5 min-[769px]:gap-2 font-display font-bold text-xs min-[769px]:text-base [@media(max-height:520px)]:text-xs text-white cursor-pointer"
              >
                <Trophy className="w-4 h-4 min-[769px]:w-5 min-[769px]:h-5 text-[#FEF08A] shrink-0" />
                <span className="leading-tight text-left drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
                  🏆 REWARDS
                  <span className="block text-[9px] min-[769px]:text-[10px] font-extrabold text-[#FEF08A]">
                    Daily, Streak &amp; Quests
                  </span>
                </span>
                {claimableRewardsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1 min-[769px]:-top-2 min-[769px]:-right-1.5 inline-flex items-center justify-center w-5 h-5 min-[769px]:w-6 min-[769px]:h-6 rounded-full bg-[#FACC15] border-2 border-[#0A1128] text-[#0A1128] text-[10px] min-[769px]:text-xs font-extrabold shadow-[0_0_12px_rgba(250,204,21,0.95)] animate-pulse">
                    !
                  </span>
                )}
              </button>
            </div>

            <p className="text-center text-[9px] min-[769px]:text-[11px] [@media(max-height:520px)]:text-[9px] leading-tight font-extrabold text-[#93C5FD]">
              Swipe or Arrow Keys / WASD: Switch Lanes · Jump · Slide under Laundry &amp; Pots
            </p>
          </div>
        </div>
      )}

      {/* ==================== UNIFIED 5-TAB SHOP MODAL (Main Menu & Game Over) ==================== */}
      {(phase === 'START' || phase === 'GAME_OVER') && outfitsOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[rgba(7,13,28,0.86)]">
          <div className="w-full max-w-[620px] bg-[#0F1E36] border-4 border-[#38BDF8] rounded-[28px] p-3.5 sm:p-5 shadow-[0_8px_0_#060D1A,0_0_32px_rgba(56,189,248,0.24)] flex flex-col gap-3 max-h-[93dvh] overflow-y-auto touch-pan-y overscroll-contain">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-bold text-lg sm:text-2xl text-white flex items-center gap-1.5">
                  <Shirt className="w-5 h-5 text-[#FACC15]" />
                  🛍️ Mochi &amp; Smochi Shop ({totalWardrobeOwned}/44)
                </h2>
                <span className="bg-[#162B4D] border-2 border-[#FACC15] rounded-xl px-2.5 py-1 text-xs font-extrabold text-[#FACC15] tabular-nums">
                  🪙 {saved.foodPointsWallet.toLocaleString()} FP
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setOutfitsOpen(false);
                }}
                aria-label="Close Shop"
                className="p-2 rounded-xl bg-[#EC4899] hover:bg-[#DB2777] border-2 border-[#0A1128] text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shopFeedback && (
              <div className="bg-[#064E3B] border-2 border-[#10B981] rounded-xl px-3 py-1.5 text-center text-xs font-extrabold text-[#ECFDF5]">
                {shopFeedback}
              </div>
            )}

            {/* 5 Complete Shop Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {(
                [
                  { id: 'mochi_outfits', label: '🐻 Mochi', sub: '12 Outfits' },
                  { id: 'smochi_outfits', label: '🐱 Smochi', sub: '12 Outfits' },
                  { id: 'hats', label: '🎩 10 Hats', sub: 'Both' },
                  { id: 'shoes', label: '👟 10 Shoes', sub: 'Both' },
                  { id: 'items', label: '🛒 Items', sub: 'Carts & 🔨' },
                ] as { id: WardrobeTabId; label: string; sub: string }[]
              ).map((tab) => {
                const active = wardrobeTab === tab.id;
                const tabItems = tab.id === 'items' ? [] : getWardrobeItemsForTab(tab.id);
                const ownedCount = tabItems.filter((item) =>
                  saved.unlockedOutfits.includes(item.id),
                ).length;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setWardrobeTab(tab.id);
                      if (tab.id !== 'items') {
                        const nextChar: CharacterId =
                          tab.id === 'mochi_outfits'
                            ? 'mochi'
                            : tab.id === 'smochi_outfits'
                              ? 'smochi'
                              : wardrobePreviewChar;
                        if (tab.id === 'mochi_outfits' || tab.id === 'smochi_outfits') {
                          setWardrobePreviewChar(nextChar);
                        }
                        const slot =
                          tab.id === 'hats' ? 'hat' : tab.id === 'shoes' ? 'shoes' : 'outfit';
                        setPreviewOutfitId(getEquippedFor(nextChar, slot) ?? tabItems[0]?.id ?? null);
                      }
                    }}
                    className={`py-2 px-1.5 rounded-2xl border-2 font-display font-bold text-xs transition-transform cursor-pointer flex flex-col items-center leading-tight ${
                      active
                        ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border-[#FACC15] text-white shadow-[0_3px_0_#060D1A]'
                        : 'bg-[#162B4D] border-[#38BDF8]/45 text-[#BAE6FD]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[10px] font-extrabold opacity-90">
                      {tab.id === 'items' ? tab.sub : `${ownedCount}/${tabItems.length}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {wardrobeTab === 'items' ? (
              <div className="flex flex-col gap-3">
                {/* Item 1: 20s Ride Pass (Shopping Cart / Mini Train) */}
                <div className="bg-[#162B4D] border-3 border-[#38BDF8] rounded-2xl p-3.5 flex flex-col gap-2.5 shadow-[0_4px_0_#060D1A]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-lg text-white">
                        🛒 20s Ride Pass
                      </div>
                      <p className="text-xs font-bold text-[#CBD5E1]">
                        Shopping Cart / Mini Train shield ride! Blocks 1 obstacle hit safely.
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="bg-[#0A1426] border-2 border-[#38BDF8] rounded-xl px-2 py-0.5 text-xs font-extrabold text-[#BAE6FD] tabular-nums">
                        Owned: 🛒 x{saved.ownedCarts}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#FACC15]">
                        100 FP each
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {([1, 5, 10] as const).map((qty) => {
                      const cost = qty * CART_PRICE_FP;
                      const canAfford = saved.foodPointsWallet >= cost;
                      return (
                        <button
                          key={qty}
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuyCarts(qty)}
                          className={`py-2 px-2 rounded-xl border-2 font-display font-bold text-xs sm:text-sm transition-transform ${
                            canAfford
                              ? 'bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-[#0A1128] text-[#0A1128] shadow-[0_3px_0_#060D1A] active:translate-y-0.5 cursor-pointer'
                              : 'bg-[#1E293B] border-[#334155] text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          Buy {qty} ({cost.toLocaleString()} FP)
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Item 2: Golden Hammer */}
                <div className="bg-[#162B4D] border-3 border-[#FACC15] rounded-2xl p-3.5 flex flex-col gap-2.5 shadow-[0_4px_0_#060D1A]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-lg text-white">
                        🔨 Golden Hammer
                      </div>
                      <p className="text-xs font-bold text-[#CBD5E1]">
                        Shatter any obstacle on crash with a 3-second smash revive!
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="bg-[#0A1426] border-2 border-[#FACC15] rounded-xl px-2 py-0.5 text-xs font-extrabold text-[#FACC15] tabular-nums">
                        Owned: 🔨 x{saved.ownedHammers}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#FACC15]">
                        100 FP each
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between bg-[#0A1426] border border-[#38BDF8]/55 rounded-xl px-2.5 py-1 text-xs font-extrabold text-[#E2E8F0]">
                    <span>Daily Hammer Limit</span>
                    <span className="tabular-nums text-[#38BDF8]">
                      Bought Today: {hammersBoughtToday} / {HAMMER_DAILY_LIMIT}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={remainingHammerDailyLimit < 1 || saved.foodPointsWallet < HAMMER_PRICE_FP}
                      onClick={() => handleBuyHammers(1)}
                      className={`py-2 px-2 rounded-xl border-2 font-display font-bold text-xs sm:text-sm transition-transform ${
                        remainingHammerDailyLimit >= 1 && saved.foodPointsWallet >= HAMMER_PRICE_FP
                          ? 'bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-[#0A1128] text-[#0A1128] shadow-[0_3px_0_#060D1A] active:translate-y-0.5 cursor-pointer'
                          : 'bg-[#1E293B] border-[#334155] text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Buy 1 (100 FP)
                    </button>

                    <button
                      type="button"
                      disabled={maxBuyHammers < 1}
                      onClick={() => handleBuyHammers(maxBuyHammers)}
                      className={`py-2 px-2 rounded-xl border-2 font-display font-bold text-xs sm:text-sm transition-transform ${
                        maxBuyHammers >= 1
                          ? 'bg-gradient-to-b from-[#34D399] to-[#10B981] border-[#0A1128] text-white shadow-[0_3px_0_#064E3B] active:translate-y-0.5 cursor-pointer'
                          : 'bg-[#1E293B] border-[#334155] text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {remainingHammerDailyLimit === 0
                        ? 'Daily Limit Reached'
                        : maxBuyHammers >= 1
                          ? `Buy Max (${maxBuyHammers} · ${(maxBuyHammers * HAMMER_PRICE_FP).toLocaleString()} FP)`
                          : 'Need 100 FP'}
                    </button>
                  </div>
                </div>

                <p className="text-center text-[11px] font-bold text-[#93C5FD]">
                  Earn FP by eating treats while running! Track spawns also drop free 🔨 &amp; 🛒.
                </p>
              </div>
            ) : (
              <>
                {/* Live 3D Rotating Preview Box */}
                <div className="bg-gradient-to-b from-[#162B4D] to-[#11223E] border-3 border-[#38BDF8]/80 rounded-2xl p-3 flex flex-col sm:flex-row items-center gap-3">
                  <div className="relative flex flex-col items-center shrink-0">
                    <Plush3DPortrait
                      character={activeWardrobeChar}
                      size={132}
                      mood="happy"
                      outfitId={previewOutfitResolved}
                      hatId={previewHatResolved}
                      shoesId={previewShoesResolved}
                      spin360
                    />
                    <span className="text-[10px] font-extrabold text-[#93C5FD] -mt-1">
                      360° Live 3D · Drag to spin
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 w-full flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                          {activeWardrobeChar === 'mochi' ? '🐻 Mochi' : '🐱 Smochi'}
                        </span>
                        {activePreviewDef && (
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${getRarityBadgeStyle(
                              activePreviewDef.rarity,
                            )}`}
                          >
                            {activePreviewDef.rarity}
                          </span>
                        )}
                      </div>

                      {(wardrobeTab === 'hats' || wardrobeTab === 'shoes') && (
                        <div className="inline-flex rounded-xl bg-[#0A1426] p-0.5 border border-[#38BDF8]/50">
                          {(['mochi', 'smochi'] as CharacterId[]).map((cId) => (
                            <button
                              key={cId}
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                setWardrobePreviewChar(cId);
                              }}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                                wardrobePreviewChar === cId
                                  ? 'bg-[#FACC15] text-[#0A1128]'
                                  : 'text-[#BAE6FD]'
                              }`}
                            >
                              {cId === 'mochi' ? '🐻 Mochi' : '🐱 Smochi'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="font-display font-bold text-base sm:text-lg text-white truncate">
                      {activePreviewDef
                        ? `${activePreviewDef.emoji} ${activePreviewDef.name}`
                        : 'Classic Plush Look'}
                    </div>
                    <p className="text-xs font-bold text-[#CBD5E1]">
                      {activePreviewDef?.description ??
                        'Tap any item below to preview it spinning in 3D, buy with FP, or equip!'}
                    </p>

                    {/* Primary Buy / Equip Button for Previewed Item */}
                    {activePreviewDef &&
                      (activePreviewDef.character === 'both' ||
                        activePreviewDef.character === activeWardrobeChar) && (
                        <div className="pt-0.5">
                          {(() => {
                            const isUnlocked = saved.unlockedOutfits.includes(activePreviewDef.id);
                            const isEquipped =
                              getEquippedFor(activeWardrobeChar, activePreviewDef.slot) ===
                              activePreviewDef.id;
                            const canAfford = saved.foodPointsWallet >= activePreviewDef.priceFp;
                            return (
                              <button
                                type="button"
                                disabled={!isUnlocked && !canAfford}
                                onClick={() =>
                                  handleBuyOrEquipWardrobeItem(activePreviewDef, activeWardrobeChar)
                                }
                                className={`px-3.5 py-1.5 rounded-xl border-2 font-display font-bold text-xs transition-transform ${
                                  isEquipped
                                    ? 'bg-[#10B981] border-[#064E3B] text-white cursor-pointer'
                                    : isUnlocked
                                      ? 'bg-[#38BDF8] border-[#0A1128] text-[#0A1128] cursor-pointer active:translate-y-0.5'
                                      : canAfford
                                        ? 'bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-[#0A1128] text-[#0A1128] shadow-[0_2px_0_#060D1A] active:translate-y-0.5 cursor-pointer'
                                        : 'bg-[#1E293B] border-[#334155] text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {isEquipped
                                  ? 'Equipped ✓ (Tap to Unequip)'
                                  : isUnlocked
                                    ? `Equip on ${activeWardrobeChar === 'mochi' ? 'Mochi' : 'Smochi'}`
                                    : `Buy (${activePreviewDef.priceFp.toLocaleString()} FP)`}
                              </button>
                            );
                          })()}
                        </div>
                      )}

                    {/* Quick Equipped Loadout Chips (Outfit / Hat / Shoes) */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(
                        [
                          { slot: 'outfit', label: 'Outfit' },
                          { slot: 'hat', label: 'Hat' },
                          { slot: 'shoes', label: 'Shoes' },
                        ] as const
                      ).map(({ slot, label }) => {
                        const eqId = getEquippedFor(activeWardrobeChar, slot);
                        const eqDef = getWardrobeItem(eqId);
                        if (!eqDef) return null;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setEquippedSlot(activeWardrobeChar, slot, null);
                              if (previewOutfitId === eqDef.id) setPreviewOutfitId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0A1426] border border-[#38BDF8]/60 text-[10px] font-extrabold text-[#BAE6FD] hover:text-white cursor-pointer"
                          >
                            <span>
                              {eqDef.emoji} {label}
                            </span>
                            <span className="text-[#F87171]">×</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Grid of Items in Current Tab (10k -> 100k FP) */}
                <div className="grid grid-cols-2 gap-2.5">
                  {activeWardrobeList.map((item) => {
                    const isUnlocked = saved.unlockedOutfits.includes(item.id);
                    const isEquipped = getEquippedFor(activeWardrobeChar, item.slot) === item.id;
                    const isPreviewing = previewOutfitId === item.id;
                    const canAfford = saved.foodPointsWallet >= item.priceFp;

                    return (
                      <div
                        key={item.id}
                        onClick={() => setPreviewOutfitId(item.id)}
                        className={`rounded-2xl border-2 p-2.5 flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                          isEquipped
                            ? 'bg-[#1D3F73] border-[#FACC15] shadow-[0_3px_0_#060D1A]'
                            : isPreviewing
                              ? 'bg-[#1A3560] border-[#38BDF8]'
                              : 'bg-[#162B4D] border-[#38BDF8]/40 hover:border-[#38BDF8]/80'
                        }`}
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="flex items-center gap-1.5">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/60 shrink-0"
                                style={{ backgroundColor: item.accentHex }}
                              />
                              <span className="text-2xl leading-none shrink-0">{item.emoji}</span>
                            </span>
                            <span
                              className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border ${getRarityBadgeStyle(
                                item.rarity,
                              )}`}
                            >
                              {item.rarity}
                            </span>
                          </div>
                          <div className="font-display font-bold text-xs sm:text-sm text-white leading-tight mt-0.5">
                            {item.name}
                          </div>
                          <div className="text-[10px] font-bold text-[#CBD5E1] leading-snug">
                            {item.description}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!isUnlocked && !canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleBuyOrEquipWardrobeItem(item, activeWardrobeChar);
                          }}
                          className={`w-full py-1.5 px-2 rounded-xl border-2 font-display font-bold text-xs transition-transform tabular-nums ${
                            isEquipped
                              ? 'bg-[#10B981] border-[#064E3B] text-white cursor-pointer'
                              : isUnlocked
                                ? 'bg-[#38BDF8] border-[#0A1128] text-[#0A1128] cursor-pointer active:translate-y-0.5'
                                : canAfford
                                  ? 'bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-[#0A1128] text-[#0A1128] shadow-[0_2px_0_#060D1A] active:translate-y-0.5 cursor-pointer'
                                  : 'bg-[#1E293B] border-[#334155] text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {isEquipped
                            ? 'Equipped ✓'
                            : isUnlocked
                              ? 'Equip'
                              : `Buy (${item.priceFp.toLocaleString()} FP)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== 4-TAB REDDIT REWARDS & STREAK HUB ==================== */}
      {(phase === 'START' || phase === 'GAME_OVER') && rewardsOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[rgba(7,13,28,0.86)]">
          <div className="w-full max-w-[580px] bg-[#0F1E36] border-4 border-[#FACC15] rounded-[28px] p-4 sm:p-5 shadow-[0_8px_0_#060D1A,0_0_32px_rgba(250,204,21,0.26)] flex flex-col gap-3 max-h-[93dvh] overflow-y-auto touch-pan-y overscroll-contain">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-lg sm:text-2xl text-white">
                  🏆 Reddit Rewards &amp; Streak Hub
                </h2>
                <p className="text-[11px] font-extrabold text-[#BAE6FD]">
                  🪙 {saved.foodPointsWallet.toLocaleString()} FP · 🛒 x{saved.ownedCarts} · 🔨 x{saved.ownedHammers} · 🔥 {saved.streak}d Streak
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRewardsOpen(false);
                }}
                aria-label="Close Rewards"
                className="p-2 rounded-xl bg-[#EC4899] hover:bg-[#DB2777] border-2 border-[#0A1128] text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4 Complete Hub Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  {
                    id: 'daily',
                    label: '📅 Daily Seed',
                    badge: canClaimDailyChallenge,
                  },
                  {
                    id: 'streak',
                    label: '🔥 7-Day Streak',
                    badge: canClaimDailyLadder,
                  },
                  {
                    id: 'weekly',
                    label: '🎯 Weekly Quests',
                    badge: claimableWeeklyCount > 0,
                  },
                  {
                    id: 'ranks',
                    label: '👑 Ranks & Top',
                    badge: false,
                  },
                ] as const
              ).map((tab) => {
                const active = rewardsTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setRewardsTab(tab.id);
                    }}
                    className={`relative py-2 px-2 rounded-2xl border-2 font-display font-bold text-xs cursor-pointer transition-transform ${
                      active
                        ? 'bg-gradient-to-b from-[#FF4500] to-[#D97706] border-[#FDE047] text-white shadow-[0_3px_0_#060D1A]'
                        : 'bg-[#162B4D] border-[#38BDF8]/40 text-[#BAE6FD]'
                    }`}
                  >
                    {tab.label}
                    {tab.badge && (
                      <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FACC15] text-[#0A1128] text-[10px] font-extrabold leading-none">
                        !
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {rewardFeedback && (
              <div className="bg-[#064E3B] border-2 border-[#10B981] rounded-xl px-3 py-2 text-center text-xs font-extrabold text-[#ECFDF5]">
                {rewardFeedback}
              </div>
            )}

            {/* TAB 1: Today's Daily Challenge (Reddit Daily Seed) */}
            {rewardsTab === 'daily' && (
              <div className="flex flex-col gap-3">
                <div className="bg-gradient-to-b from-[#162B4D] to-[#11223E] border-3 border-[#FACC15] rounded-2xl p-4 flex flex-col gap-3 shadow-[0_4px_0_#060D1A]">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <span className="inline-block bg-[#FF4500] border border-[#FDE047] rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase tracking-wide mb-1">
                        Reddit Daily Seed #{todayChallenge.seedNumber}
                      </span>
                      <h3 className="font-display font-bold text-lg sm:text-xl text-white leading-tight">
                        📅 {todayChallenge.headline}
                      </h3>
                      <p className="text-xs font-extrabold text-[#BAE6FD] mt-0.5">
                        Reddit Daily Seed #{todayChallenge.seedNumber}: Score{' '}
                        <span className="text-[#FACC15]">25,000+ Points</span> &amp; Eat{' '}
                        <span className="text-[#FACC15]">25 Treats</span> in a Run!
                      </p>
                    </div>

                    <div className="bg-[#0A1426] border-2 border-[#38BDF8] rounded-xl px-2.5 py-1.5 text-right shrink-0">
                      <div className="text-[9px] font-extrabold uppercase text-[#93C5FD]">
                        Next Seed In
                      </div>
                      <div className="font-display font-bold text-sm text-[#38BDF8] tabular-nums">
                        ⏱️ {dailyCountdown}
                      </div>
                    </div>
                  </div>

                  {/* Live Score & Treats Progress Bars */}
                  <div className="flex flex-col gap-2 bg-[#0A1426] border-2 border-[#38BDF8]/40 rounded-xl p-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-extrabold mb-1">
                        <span className="text-[#E2E8F0]">🏃 Best Run Score Today</span>
                        <span className="text-[#FACC15] tabular-nums">
                          {dailyScoreProgress.toLocaleString()} /{' '}
                          {todayChallenge.targetScore.toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full h-3 bg-[#162B4D] rounded-full overflow-hidden border border-[#38BDF8]/50">
                        <div
                          className="h-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15] rounded-full transition-[width]"
                          style={{
                            width: `${Math.min(
                              100,
                              (dailyScoreProgress / todayChallenge.targetScore) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-extrabold mb-1">
                        <span className="text-[#E2E8F0]">🧋 Treats Eaten in Best Run</span>
                        <span className="text-[#34D399] tabular-nums">
                          {dailyTreatsProgress} / {todayChallenge.targetTreats} Treats
                        </span>
                      </div>
                      <div className="w-full h-3 bg-[#162B4D] rounded-full overflow-hidden border border-[#38BDF8]/50">
                        <div
                          className="h-full bg-gradient-to-r from-[#EC4899] to-[#34D399] rounded-full transition-[width]"
                          style={{
                            width: `${Math.min(
                              100,
                              (dailyTreatsProgress / todayChallenge.targetTreats) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#162B4D] border border-[#FACC15]/60 rounded-xl px-3 py-2 text-xs font-extrabold">
                    <span className="text-[#CBD5E1]">Mission Reward:</span>
                    <span className="text-[#FDE047]">{todayChallenge.rewardSummary}</span>
                  </div>

                  {dailyChallengeDoneToday ? (
                    <div className="w-full py-2.5 px-4 rounded-2xl bg-[#064E3B] border-2 border-[#10B981] text-center font-display font-bold text-sm text-[#A7F3D0]">
                      ✅ Daily Seed #{todayChallenge.seedNumber} Claimed! Next seed in {dailyCountdown}
                    </div>
                  ) : canClaimDailyChallenge ? (
                    <button
                      type="button"
                      onClick={handleClaimDailyChallenge}
                      className="w-full py-3 px-4 rounded-2xl bg-gradient-to-b from-[#34D399] to-[#10B981] border-3 border-[#FACC15] shadow-[0_5px_0_#064E3B] active:translate-y-0.5 font-display font-bold text-sm sm:text-base text-white cursor-pointer"
                    >
                      🎁 Claim +3,500 FP + 1 Hammer 🔨 + 2 Carts 🛒
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePlayStoryCutscene}
                      className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-2 border-[#0A1128] shadow-[0_4px_0_#060D1A] active:translate-y-0.5 font-display font-bold text-sm text-[#0A1128] cursor-pointer"
                    >
                      ▶️ Run Now to Unlock (+3,500 FP + 1🔨 + 2🛒)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: 7-Day Reddit Upvote Streak (Daily Login Ladder) */}
            {rewardsTab === 'streak' && (
              <div className="bg-[#162B4D] border-2 border-[#38BDF8] rounded-2xl p-3.5 flex flex-col gap-3 shadow-[0_4px_0_#060D1A]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="font-display font-bold text-base sm:text-lg text-white">
                      🔥 7-Day Reddit Upvote Streak
                    </div>
                    <div className="text-[11px] font-bold text-[#BAE6FD]">
                      Claim a bigger reward every day — Day 7 unlocks the Reddit Gold Chest!
                    </div>
                  </div>
                  <span className="bg-[#0A1426] border border-[#FACC15] rounded-xl px-2.5 py-1 text-xs font-extrabold text-[#FACC15]">
                    {canClaimDailyLadder ? '🎁 Today Ready!' : '✅ Claimed Today'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DAILY_STREAK_LADDER.map((d, idx) => {
                    const claimedAlready = idx < effectiveLadderStep;
                    const isTodayClaimable = canClaimDailyLadder && idx === effectiveLadderStep;
                    return (
                      <div
                        key={d.day}
                        className={`rounded-2xl border-2 p-2.5 flex flex-col justify-between gap-1.5 ${
                          d.day === 7 ? 'col-span-2 sm:col-span-3' : ''
                        } ${
                          isTodayClaimable
                            ? 'bg-gradient-to-b from-[#1D3F73] to-[#13294B] border-[#FACC15] ring-2 ring-[#FACC15]/60'
                            : claimedAlready
                              ? 'bg-[#064E3B]/75 border-[#10B981]'
                              : d.day === 7
                                ? 'bg-gradient-to-r from-[#451A03] to-[#1E1B4B] border-[#FACC15]/70'
                                : 'bg-[#0A1426] border-[#38BDF8]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display font-bold text-xs sm:text-sm text-[#FACC15]">
                            Day {d.day} {d.day === 7 ? '· Reddit Gold Chest' : ''}
                          </span>
                          <span className="text-lg leading-none">{d.emoji}</span>
                        </div>
                        <div className="text-xs font-extrabold text-white leading-snug">
                          {d.title}
                        </div>
                        {isTodayClaimable ? (
                          <button
                            type="button"
                            onClick={handleClaimDailyLadderReward}
                            className="mt-0.5 w-full py-1.5 rounded-xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-2 border-[#0A1128] font-display font-bold text-xs text-[#0A1128] cursor-pointer active:translate-y-0.5"
                          >
                            CLAIM!
                          </button>
                        ) : (
                          <div className="text-[11px] font-extrabold text-[#93C5FD]">
                            {claimedAlready ? '✓ Claimed' : 'Locked'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: Weekly Reddit Quests (3 Detailed Missions) */}
            {rewardsTab === 'weekly' && (
              <div className="bg-[#162B4D] border-2 border-[#EC4899] rounded-2xl p-3.5 flex flex-col gap-3 shadow-[0_4px_0_#060D1A]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base sm:text-lg text-white">
                      🎯 Weekly Reddit Quests
                    </div>
                    <div className="text-[11px] font-bold text-[#FBCFE8]">
                      Complete Bronze, Silver &amp; Gold weekly challenges for huge rewards!
                    </div>
                  </div>
                  <span className="bg-[#0A1426] border border-[#EC4899] rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-[#FBCFE8]">
                    {saved.weeklyKey}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {WEEKLY_CHALLENGES.map((ch) => {
                    const rawVal =
                      ch.id === 'weekly_treats'
                        ? saved.weeklyTreatsEaten
                        : ch.id === 'weekly_score'
                          ? saved.weeklyBestRunScore
                          : saved.weeklyUpstairsClimbs;
                    const clamped = Math.min(ch.target, rawVal);
                    const pct = Math.max(0, Math.min(100, (clamped / ch.target) * 100));
                    const isClaimed = saved.weeklyClaimedIds.includes(ch.id);
                    const canClaim = clamped >= ch.target && !isClaimed;
                    const tierBadgeClass =
                      ch.tier === 'Gold'
                        ? 'bg-[#78350F] border-[#FACC15] text-[#FEF08A]'
                        : ch.tier === 'Silver'
                          ? 'bg-[#334155] border-[#CBD5E1] text-white'
                          : 'bg-[#7C2D12] border-[#FB923C] text-[#FFEDD5]';

                    return (
                      <div
                        key={ch.id}
                        className="bg-[#0A1426] border-2 border-[#38BDF8]/45 rounded-2xl p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${tierBadgeClass}`}
                            >
                              {ch.tier} Quest
                            </span>
                            <span className="text-lg leading-none">{ch.emoji}</span>
                            <span className="font-display font-bold text-xs sm:text-sm text-white">
                              {ch.title}
                            </span>
                          </div>
                          <span className="bg-[#162B4D] border border-[#FACC15]/80 rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-[#FACC15] whitespace-nowrap">
                            {ch.rewardLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-3 bg-[#162B4D] rounded-full overflow-hidden border border-[#38BDF8]/40">
                            <div
                              className="h-full bg-gradient-to-r from-[#38BDF8] to-[#34D399] rounded-full transition-[width]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-extrabold text-[#BAE6FD] tabular-nums">
                            {clamped.toLocaleString()} / {ch.target.toLocaleString()}
                          </span>
                        </div>

                        {canClaim ? (
                          <button
                            type="button"
                            onClick={() => handleClaimWeeklyChallenge(ch.id)}
                            className="w-full py-2 rounded-xl bg-gradient-to-b from-[#34D399] to-[#10B981] border-2 border-[#FACC15] font-display font-bold text-xs sm:text-sm text-white cursor-pointer active:translate-y-0.5"
                          >
                            🎁 Claim {ch.rewardLabel}
                          </button>
                        ) : isClaimed ? (
                          <div className="text-xs font-extrabold text-[#34D399]">
                            ✓ Weekly Quest Claimed!
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: Reddit Karma Ranks & Top Runners */}
            {rewardsTab === 'ranks' && (
              <div className="flex flex-col gap-3">
                {/* Player Reddit Community Flair Rank + Tier Ladder */}
                <div className="bg-[#162B4D] border-2 border-[#FF4500] rounded-2xl p-3.5 flex flex-col gap-2.5 shadow-[0_4px_0_#060D1A]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-extrabold uppercase text-[#FDBA74]">
                        Your Reddit Community Flair Rank
                      </div>
                      <div className="font-display font-bold text-lg sm:text-xl text-white">
                        {menuRank.emoji} {menuRank.title}
                      </div>
                      <div className="text-[11px] font-bold text-[#CBD5E1]">
                        {menuRank.nextScore !== null
                          ? `Reach ${menuRank.nextScore.toLocaleString()} High Score to rank up!`
                          : 'Max r/GamesOnReddit Legend Rank Unlocked!'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-extrabold text-[#FACC15]">High Score</div>
                      <div className="font-display font-bold text-lg text-[#FACC15] tabular-nums">
                        {saved.highScore.toLocaleString()}
                      </div>
                      <div className="text-[10px] font-extrabold text-[#FBCFE8]">
                        🔥 {saved.streak}d Streak
                      </div>
                    </div>
                  </div>

                  {/* All 5 Karma Flair Tiers */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '🌱 New Redditor', min: 0 },
                      { label: '🍿 Snack Lurker', min: 8000 },
                      { label: '⬆️ Upvote Sprinter', min: 25000 },
                      { label: '🔥 Karma Chaser', min: 50000 },
                      { label: '👑 r/GamesOnReddit Legend', min: 100000 },
                    ].map((tier) => {
                      const unlocked = saved.highScore >= tier.min;
                      return (
                        <span
                          key={tier.label}
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                            unlocked
                              ? 'bg-[#064E3B] border-[#10B981] text-[#A7F3D0]'
                              : 'bg-[#0A1426] border-[#38BDF8]/30 text-slate-400'
                          }`}
                        >
                          {tier.label}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Compact Top Runners Leaderboard */}
                <div className="bg-[#162B4D] border-2 border-[#38BDF8] rounded-2xl p-3 flex flex-col gap-2 shadow-[0_4px_0_#060D1A]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display font-bold text-base text-white">
                      🏆 Top Runners Leaderboard
                    </div>
                    <span className="text-[10px] font-extrabold text-[#93C5FD]">
                      Seed #{todayChallenge.seedNumber}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {mergedLeaderboard.map((row, idx) => (
                      <div
                        key={`${row.handle}-${idx}`}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 border-2 ${
                          row.isPlayer
                            ? 'bg-gradient-to-r from-[#1D3F73] to-[#13294B] border-[#FACC15] text-white'
                            : 'bg-[#0A1426] border-[#38BDF8]/35 text-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-display font-bold text-sm text-[#FACC15] w-6 shrink-0">
                            #{idx + 1}
                          </span>
                          <span className="text-base leading-none shrink-0">
                            {row.char === 'mochi' ? '🐻' : '🐱'}
                          </span>
                          <span className="font-display font-bold text-xs sm:text-sm truncate">
                            {row.handle}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-extrabold text-[#FBCFE8]">
                            🔥{row.streak}d
                          </span>
                          <span className="font-display font-bold text-xs sm:text-sm text-[#34D399] tabular-nums">
                            {row.score.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Copy Reddit Flex Card Button inside Tab 4 */}
                <button
                  type="button"
                  onClick={handleCopyRedditFlexCard}
                  className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#F472B6] to-[#EC4899] hover:to-[#DB2777] border-2 border-[#FACC15] shadow-[0_4px_0_#831843] active:translate-y-0.5 flex items-center justify-center gap-2 font-display font-bold text-xs sm:text-sm text-white cursor-pointer"
                >
                  {copiedFlex ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      ✅ Copied Reddit Flex Card!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      📋 Copy Reddit Flex Card
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ALWAYS-VISIBLE TOP-RIGHT PAUSE/PLAY + SOUND BAR (z-999) ==================== */}
      {(phase === 'PLAYING' || phase === 'PAUSED') && (
        <div className="mobile-top-actions fixed top-2.5 right-2.5 sm:top-4 sm:right-4 z-[999] flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={phase === 'PAUSED' ? handleResumeRun : handlePauseRun}
            aria-label={phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
            className="mobile-top-action-btn w-[46px] h-[46px] rounded-full bg-gradient-to-b from-[#FACC15] to-[#F59E0B] hover:from-[#FDE047] hover:to-[#F59E0B] border-3 border-[#38BDF8] ring-2 ring-[#0A1128] text-[#0A1128] shadow-[0_4px_0_#060D1A,0_0_16px_rgba(56,189,248,0.45)] active:translate-y-0.5 flex items-center justify-center cursor-pointer transition-transform"
          >
            {phase === 'PAUSED' ? (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            ) : (
              <Pause className="w-5 h-5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="mobile-top-action-btn w-[46px] h-[46px] rounded-full bg-[#0F1E36] hover:bg-[#162B4D] border-3 border-[#38BDF8] text-[#BAE6FD] hover:text-white shadow-[0_4px_0_#060D1A] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      )}

      {/* ==================== LIVE PLAYING HUD ==================== */}
      {phase === 'PLAYING' && (
        <div className="mobile-hud-wrapper relative z-10 h-full w-full flex flex-col justify-between items-center p-2.5 sm:p-4 pointer-events-none">
          <div className="mobile-hud-top-row w-full pr-[106px] sm:pr-[116px] lg:pr-0 flex justify-center">
            <div className="mobile-hud-stack w-full max-w-[560px] flex flex-col gap-2">
            {/* Top Stats Bar (solid warm background, zero backdrop-blur) */}
            <div className="mobile-hud-bar pointer-events-auto flex items-center justify-between gap-2 bg-[rgba(255,253,248,0.95)] border-3 border-[#4A3525] rounded-2xl px-3 py-2 shadow-[0_4px_0_#4A3525]">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <div className="mr-1">
                  <div className="mobile-hud-score-label text-[10px] font-extrabold uppercase tracking-wider text-[#4A3525]/70">
                    Score
                  </div>
                  <div className="mobile-hud-score-val font-display font-bold text-lg sm:text-xl leading-none text-[#4A3525] tabular-nums">
                    {stats.score.toLocaleString()}
                  </div>
                </div>

                {stats.combo > 1 && (
                  <span className="mobile-hud-chip bg-[#FFD166] border-2 border-[#4A3525] rounded-xl px-1.5 py-0.5 font-display font-bold text-xs text-[#4A3525]">
                    x{stats.combo}
                  </span>
                )}

                <div className="mobile-hud-chip bg-[#FFE5EC] border-2 border-[#4A3525] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-extrabold text-[#4A3525] tabular-nums">
                  🧋 {stats.treatsEaten}
                </div>

                <div className="mobile-hud-chip bg-[#FFF3B0] border-2 border-[#4A3525] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-extrabold text-[#4A3525] tabular-nums">
                  🪙 {saved.foodPointsWallet.toLocaleString()} FP
                </div>

                <div className="mobile-hud-chip bg-[#E0F4FF] border-2 border-[#4A3525] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-extrabold text-[#4A3525] tabular-nums">
                  🛒 x{saved.ownedCarts}
                </div>

                <div className="mobile-hud-chip bg-[#FFE066] border-2 border-[#4A3525] rounded-xl px-2 py-1 text-[11px] sm:text-xs font-extrabold text-[#4A3525] tabular-nums">
                  🔨 x{saved.ownedHammers}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleBackToMenu}
                  aria-label="Back to main menu"
                  className="mobile-hud-home-btn p-2 rounded-xl bg-[#FFF3DC] border-2 border-[#4A3525] text-[#4A3525] cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Room Zone Mini Pill / Spooky Store Room Badge / 2nd Floor Badge / Rooftop Sky Badge + Chaser Warning */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {stats.jetpackSecondsLeft > 0 ? (
                  <div className="mobile-hud-pill bg-[#0F1E36] border-2 border-[#38BDF8] rounded-full px-3.5 py-1 text-xs font-extrabold text-[#38BDF8] shadow-[0_3px_0_#060D1A] inline-flex items-center gap-1.5 tabular-nums">
                    <span>🚀</span>
                    <span>ROOFTOP SKY FLIGHT</span>
                  </div>
                ) : stats.basementSecondsLeft > 0 && stats.basementAquariumSecondsLeft > 0 ? (
                  <div className="mobile-hud-pill bg-[#052C44] border-2 border-[#22D3EE] rounded-full px-3.5 py-1 text-xs font-extrabold text-[#67E8F9] shadow-[0_3px_0_#060D1A] inline-flex items-center gap-1.5 tabular-nums">
                    <span>🐠</span>
                    <span>GLOWING AQUARIUM ({stats.basementAquariumSecondsLeft}s)</span>
                  </div>
                ) : stats.basementSecondsLeft > 0 ? (
                  <div className="mobile-hud-pill bg-[#090B10] border-2 border-[#38BDF8] rounded-full px-3.5 py-1 text-xs font-extrabold text-[#E2E8F0] shadow-[0_3px_0_#000000] inline-flex items-center gap-1.5 tabular-nums">
                    <span>🕯️</span>
                    <span>DARK BASEMENT ({stats.basementSecondsLeft}s)</span>
                  </div>
                ) : stats.upstairsSecondsLeft > 0 ? (
                  <div className="mobile-hud-pill bg-[#1E1B4B] border-2 border-[#FACC15] rounded-full px-3.5 py-1 text-xs font-extrabold text-[#FACC15] shadow-[0_3px_0_#060D1A] inline-flex items-center gap-1.5 tabular-nums">
                    <span>🏛️</span>
                    <span>2ND FLOOR GALLERY ({stats.upstairsSecondsLeft}s)</span>
                  </div>
                ) : stats.spookySecondsLeft > 0 ? (
                  <div className="mobile-hud-pill bg-[#1A1025] border-2 border-[#FF9E00] rounded-full px-3.5 py-1 text-xs font-extrabold text-[#FF9E00] shadow-[0_3px_0_#0D0A12] inline-flex items-center gap-1.5 tabular-nums">
                    <span>🕷️</span>
                    <span>OLD STORE ROOM ({stats.spookySecondsLeft}s)</span>
                  </div>
                ) : (
                  <div
                    key={stats.zoneIndex}
                    className="mobile-hud-pill bg-[rgba(255,253,248,0.92)] border-2 border-[#4A3525] rounded-full px-3 py-1 text-[11px] font-extrabold text-[#4A3525] shadow-[0_2px_0_#4A3525] inline-flex items-center gap-1"
                  >
                    <span>{(ZONE_META[stats.zoneIndex] ?? ZONE_META[0]).emoji}</span>
                    <span>{(ZONE_META[stats.zoneIndex] ?? ZONE_META[0]).label}</span>
                  </div>
                )}

                {/* Compact Live Daily Mission Progress Pill */}
                <div
                  className={`mobile-hud-pill rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-extrabold border-2 tabular-nums ${
                    dailyChallengeCompletedToday
                      ? 'bg-[#064E3B] border-[#10B981] text-[#A7F3D0]'
                      : 'bg-[#0F1E36] border-[#FACC15] text-[#FDE047]'
                  }`}
                >
                  {dailyChallengeDoneToday
                    ? '✅ Daily Done!'
                    : canClaimDailyChallenge
                      ? '🎁 Daily Done! Claim in 🏆'
                      : `📅 ${Math.min(25, stats.treatsEaten)}/25 🧋 · ${Math.min(25000, stats.score).toLocaleString()}/25k`}
                </div>
              </div>

              {stats.chaserClose && stats.jetpackSecondsLeft <= 0 && (
                <div className="mobile-hud-pill bg-[#FF4D6D] border-2 border-[#4A3525] rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-white shadow-[0_3px_0_#4A3525] whitespace-nowrap">
                  ⚾ {chaserChar === 'smochi' ? 'Smochi' : 'Mochi'} Close!
                </div>
              )}
            </div>

            {/* Clean Smooth-Draining Jetpack Power Bar (Power Bar Only — No Timer Text) */}
            {stats.jetpackSecondsLeft > 0 && (
              <div className="mobile-jetpack-bar self-center w-full max-w-xs sm:max-w-sm bg-[#0F1E36] border-2 border-[#38BDF8] rounded-2xl px-3.5 py-2 shadow-[0_4px_0_#060D1A,0_0_20px_rgba(56,189,248,0.38)]">
                <div className="flex items-center justify-center text-xs font-display font-bold mb-1.5 text-[#FACC15]">
                  <span>🚀 JETPACK POWER</span>
                </div>
                <div className="w-full h-3 bg-[#0A1426] border border-[#38BDF8]/70 rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full transition-[width] duration-75 bg-gradient-to-r from-[#F97316] via-[#FACC15] to-[#FDE047]"
                    style={{
                      width: `${Math.max(0, Math.min(100, stats.jetpackProgress * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {milestoneToast && (
              <div
                className={`self-center border-2 rounded-full px-4 py-1 font-display font-bold text-xs sm:text-sm animate-float-pop ${
                  milestoneToast.startsWith('🕷️')
                    ? 'bg-[#1A1025] border-[#FF9E00] text-[#FF9E00] shadow-[0_3px_0_#0D0A12]'
                    : milestoneToast.startsWith('🎉')
                      ? 'bg-[#064E3B] border-[#FACC15] text-[#FDE047] shadow-[0_3px_0_#060D1A]'
                      : milestoneToast.startsWith('🚀') ||
                          milestoneToast.startsWith('💥') ||
                          milestoneToast.startsWith('🪜') ||
                          milestoneToast.startsWith('🏛️') ||
                          milestoneToast.startsWith('⬇️')
                        ? 'bg-[#0F1E36] border-[#38BDF8] text-[#FACC15] shadow-[0_3px_0_#060D1A]'
                        : 'bg-[#FFD166] border-[#4A3525] text-[#4A3525] shadow-[0_3px_0_#4A3525]'
                }`}
              >
                {milestoneToast}
              </div>
            )}
            </div>
          </div>

          {/* Right-Side Inventory Ride Bubble (Uses Saved Shopping Carts / 20s Shield Countdown) */}
          <div className="mobile-ride-dock pointer-events-auto absolute right-2.5 sm:right-5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={handleSummonRide}
              disabled={!canUseCart}
              aria-label={
                stats.activeRide
                  ? `Active ride shield ${stats.rideSecondsLeft} seconds remaining`
                  : canUseCart
                    ? `Use 1 Shopping Cart (${saved.ownedCarts} owned)`
                    : 'No Shopping Carts owned'
              }
              className={`mobile-ride-btn relative w-[68px] h-[68px] rounded-full border-3 border-[#4A3525] flex flex-col items-center justify-center transition-transform ${
                stats.activeRide
                  ? 'bg-[#E0F4FF] shadow-[0_4px_0_#4A3525] cursor-default'
                  : canUseCart
                    ? 'bg-gradient-to-b from-[#FFE066] to-[#FFB703] ring-4 ring-[#38BDF8] shadow-[0_5px_0_#4A3525] cursor-pointer active:translate-y-0.5'
                    : 'bg-[rgba(255,253,248,0.82)] opacity-70 shadow-[0_3px_0_#4A3525] cursor-not-allowed'
              }`}
            >
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(74,53,37,0.16)"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke={stats.activeRide ? '#0EA5E9' : canUseCart ? '#10B981' : 'rgba(74,53,37,0.2)'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <span className="relative z-10 text-xl leading-none">
                {stats.activeRide
                  ? stats.activeRide === 'cart'
                    ? '🛒'
                    : '🚂'
                  : nextRidePreview === 'cart'
                    ? '🛒'
                    : '🚂'}
              </span>
              <span className="relative z-10 font-display font-bold text-[10px] leading-tight text-[#4A3525] tabular-nums mt-0.5">
                {stats.activeRide ? `${stats.rideSecondsLeft}s` : `x${saved.ownedCarts}`}
              </span>
            </button>
            <span className="bg-[rgba(255,253,248,0.92)] border-2 border-[#4A3525] rounded-full px-2 py-0.5 text-[9px] font-extrabold text-[#4A3525] shadow-[0_2px_0_#4A3525]">
              {stats.activeRide ? 'SHIELD ON!' : canUseCart ? 'USE CART' : 'EMPTY'}
            </span>
          </div>

          {/* Center Popups */}
          <div className="flex flex-col items-center gap-1 pointer-events-none">
            {popups.map((p) => (
              <div
                key={p.id}
                className="bg-[#FFFDF8] border-2 border-[#4A3525] rounded-full px-3.5 py-1 font-display font-bold text-xs sm:text-sm text-[#4A3525] shadow-[0_3px_0_#4A3525] animate-float-pop"
              >
                {p.text}
              </div>
            ))}
          </div>

          {/* Desktop Control Hint (Hidden on mobile/touch devices) */}
          <div className="desktop-control-hint bg-[rgba(255,253,248,0.88)] border-2 border-[#4A3525] rounded-full px-3 py-1 text-[11px] font-extrabold text-[#4A3525]">
            Swipe or Keys: ◀ ▶ Lane · ▲ Jump · ▼ Slide
          </div>

          {/* Mobile/Touch On-Screen Control Buttons (Visible only on <=768px or coarse pointer) */}
          <div
            className="mobile-touch-controls pointer-events-auto w-full max-w-[420px] items-center justify-center gap-1.5 pb-1 touch-none select-none"
            style={{ touchAction: 'none', userSelect: 'none' }}
          >
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineActionsRef.current?.moveLane(-1);
              }}
              className="flex-1 min-h-[44px] py-1.5 px-2 rounded-2xl bg-[#0F1E36]/45 active:bg-[#38BDF8]/60 border-2 border-white/35 text-white/95 shadow-[0_3px_0_rgba(6,13,26,0.55)] active:translate-y-0.5 flex flex-col items-center justify-center leading-none touch-none select-none cursor-pointer"
            >
              <span className="text-base leading-none">◀</span>
              <span className="text-[9px] font-extrabold tracking-wide opacity-90 mt-0.5">Left</span>
            </button>
            <button
              type="button"
              aria-label="Jump"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineActionsRef.current?.jump();
              }}
              className="flex-1 min-h-[44px] py-1.5 px-2 rounded-2xl bg-[#0F1E36]/45 active:bg-[#34D399]/60 border-2 border-white/35 text-white/95 shadow-[0_3px_0_rgba(6,13,26,0.55)] active:translate-y-0.5 flex flex-col items-center justify-center leading-none touch-none select-none cursor-pointer"
            >
              <span className="text-base leading-none">▲</span>
              <span className="text-[9px] font-extrabold tracking-wide opacity-90 mt-0.5">Jump</span>
            </button>
            <button
              type="button"
              aria-label="Slide"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineActionsRef.current?.slide();
              }}
              className="flex-1 min-h-[44px] py-1.5 px-2 rounded-2xl bg-[#0F1E36]/45 active:bg-[#FACC15]/60 border-2 border-white/35 text-white/95 shadow-[0_3px_0_rgba(6,13,26,0.55)] active:translate-y-0.5 flex flex-col items-center justify-center leading-none touch-none select-none cursor-pointer"
            >
              <span className="text-base leading-none">▼</span>
              <span className="text-[9px] font-extrabold tracking-wide opacity-90 mt-0.5">Slide</span>
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineActionsRef.current?.moveLane(1);
              }}
              className="flex-1 min-h-[44px] py-1.5 px-2 rounded-2xl bg-[#0F1E36]/45 active:bg-[#38BDF8]/60 border-2 border-white/35 text-white/95 shadow-[0_3px_0_rgba(6,13,26,0.55)] active:translate-y-0.5 flex flex-col items-center justify-center leading-none touch-none select-none cursor-pointer"
            >
              <span className="text-base leading-none">▶</span>
              <span className="text-[9px] font-extrabold tracking-wide opacity-90 mt-0.5">Right</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== GAME PAUSED OVERLAY CARD ==================== */}
      {phase === 'PAUSED' && (
        <div className="relative z-30 h-full w-full flex items-center justify-center p-4 bg-[rgba(7,13,28,0.74)]">
          <div className="w-full max-w-[380px] bg-[#0F1E36] border-4 border-[#38BDF8] rounded-[28px] p-5 shadow-[0_8px_0_#060D1A,0_0_28px_rgba(56,189,248,0.22)] flex flex-col items-center gap-3.5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-3 border-[#0A1128] shadow-[0_4px_0_#060D1A] flex items-center justify-center text-3xl">
              ⏸️
            </div>
            <div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white">
                Game Paused
              </h2>
              <p className="text-xs font-extrabold text-[#BAE6FD] mt-1 tabular-nums">
                Score: {stats.score.toLocaleString()} · 🧋 {stats.treatsEaten} · 🪙{' '}
                {saved.foodPointsWallet.toLocaleString()} FP
              </p>
            </div>

            <div className="w-full flex flex-col gap-2.5 mt-1">
              <button
                type="button"
                onClick={handleResumeRun}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-b from-[#34D399] to-[#10B981] border-3 border-[#FACC15] shadow-[0_6px_0_#064E3B] active:translate-y-1 active:shadow-[0_2px_0_#064E3B] flex items-center justify-center gap-2 font-display font-bold text-lg text-white cursor-pointer"
              >
                <span>▶️</span>
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleBackToMenu}
                className="w-full py-3 px-4 rounded-2xl bg-[#162B4D] hover:bg-[#1E3A63] border-3 border-[#38BDF8] shadow-[0_5px_0_#060D1A] active:translate-y-1 active:shadow-[0_2px_0_#060D1A] flex items-center justify-center gap-2 font-display font-bold text-base text-white cursor-pointer"
              >
                <span>🏠</span>
                <span>Main Menu</span>
              </button>
            </div>

            <p className="text-[11px] font-extrabold text-[#93C5FD]">
              Tip: Press P or Esc anytime to pause or resume
            </p>
          </div>
        </div>
      )}

      {/* ==================== GOLDEN HAMMER SMASH REVIVE OVERLAY (3s) ==================== */}
      {phase === 'HAMMER_SAVE' && (
        <div className="relative z-30 h-full w-full flex items-center justify-center p-4 bg-[rgba(7,13,28,0.68)]">
          <div className="w-full max-w-[390px] bg-[#0F1E36] border-4 border-[#FACC15] rounded-[28px] p-5 shadow-[0_8px_0_#060D1A,0_0_28px_rgba(250,204,21,0.22)] flex flex-col items-center gap-3 text-center">
            <div className="text-5xl animate-bounce">🔨</div>
            <h2 className="font-display font-bold text-2xl text-white">
              Obstacle Ahead!
            </h2>
            <p className="text-xs font-extrabold text-[#CBD5E1]">
              Use 1 Golden Hammer ({saved.ownedHammers} left) to smash right through and keep your score!
            </p>
            <div className="w-full h-3 bg-[#162B4D] border-2 border-[#38BDF8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FACC15] transition-[width] duration-75"
                style={{ width: `${Math.max(0, Math.min(100, (hammerCountdown / 3) * 100))}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => engineActionsRef.current?.smashWithHammer()}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] border-3 border-[#0A1128] shadow-[0_6px_0_#060D1A] active:translate-y-1 active:shadow-[0_2px_0_#060D1A] font-display font-bold text-lg text-[#0A1128] cursor-pointer"
            >
              🔨 SMASH OBSTACLE &amp; CONTINUE! ({Math.ceil(hammerCountdown)}s)
            </button>
          </div>
        </div>
      )}

      {/* ==================== 1.8s FULL-SCREEN 3D CATCH & *BONK!* CUTSCENE (Zero 2D popup card) ==================== */}

      {/* ==================== GAME OVER CARD ==================== */}
      {phase === 'GAME_OVER' && (
        <div className="relative z-20 h-full w-full flex items-center justify-center p-2.5 sm:p-4 bg-[rgba(7,13,28,0.78)]">
          <div className="w-full max-w-[490px] bg-[#0F1E36] border-4 border-[#38BDF8] rounded-[28px] p-3.5 sm:p-4 shadow-[0_8px_0_#060D1A,0_0_30px_rgba(56,189,248,0.22)] flex flex-col items-center gap-2.5 max-h-[96dvh] overflow-y-auto">
            {/* Cartoon Scene Portraits: Dizzy Runner + Angry Chaser with Bat */}
            <div className="w-full bg-gradient-to-b from-[#162B4D] to-[#11223E] border-3 border-[#38BDF8]/80 rounded-2xl p-2 flex items-center justify-center gap-2 relative">
              <div className="flex flex-col items-center">
                <Plush3DPortrait
                  character={saved.selectedChar}
                  size={96}
                  mood="dizzy"
                  outfitId={
                    saved.selectedChar === 'mochi'
                      ? saved.equippedMochiOutfit
                      : saved.equippedSmochiOutfit
                  }
                  hatId={
                    saved.selectedChar === 'mochi'
                      ? saved.equippedMochiHat
                      : saved.equippedSmochiHat
                  }
                  shoesId={
                    saved.selectedChar === 'mochi'
                      ? saved.equippedMochiShoes
                      : saved.equippedSmochiShoes
                  }
                  className="animate-bonk"
                />
                <span className="text-[11px] font-extrabold text-white">
                  Dizzy {saved.selectedChar === 'mochi' ? 'Mochi' : 'Smochi'} 💫
                </span>
              </div>
              <div className="font-display font-bold text-xl text-white bg-[#EC4899] border-2 border-[#FACC15] rounded-xl px-2.5 py-1 -rotate-6 shadow-[0_3px_0_#060D1A]">
                BONK!
              </div>
              <div className="flex flex-col items-center">
                <Plush3DPortrait
                  character={chaserChar}
                  size={96}
                  mood="angry"
                  withBat
                  outfitId={
                    chaserChar === 'mochi'
                      ? saved.equippedMochiOutfit
                      : saved.equippedSmochiOutfit
                  }
                  hatId={
                    chaserChar === 'mochi'
                      ? saved.equippedMochiHat
                      : saved.equippedSmochiHat
                  }
                  shoesId={
                    chaserChar === 'mochi'
                      ? saved.equippedMochiShoes
                      : saved.equippedSmochiShoes
                  }
                />
                <span className="text-[11px] font-extrabold text-white">
                  Gotcha! ⚾
                </span>
              </div>
            </div>

            <div className="text-center">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-white">
                Caught by {chaserChar === 'smochi' ? 'Smochi' : 'Mochi'}!
              </h2>
              <div className="text-xs font-extrabold text-[#FACC15]">
                Rank: {rankInfo.emoji} {rankInfo.title} · 🔥 {saved.streak}-Day Streak
              </div>
            </div>

            {/* Score Grid */}
            <div className="w-full grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#162B4D] border-2 border-[#38BDF8] rounded-2xl p-2">
                <div className="text-[10px] font-extrabold uppercase text-[#93C5FD]">
                  Final Score
                </div>
                <div className="font-display font-bold text-lg sm:text-xl text-white tabular-nums">
                  {finalStats.score.toLocaleString()}
                </div>
              </div>
              <div className="bg-[#162B4D] border-2 border-[#EC4899] rounded-2xl p-2">
                <div className="text-[10px] font-extrabold uppercase text-[#FBCFE8]">
                  Treats Eaten
                </div>
                <div className="font-display font-bold text-lg sm:text-xl text-white tabular-nums">
                  {finalStats.treatsEaten} 🧋
                </div>
              </div>
              <div className="bg-[#162B4D] border-2 border-[#FACC15] rounded-2xl p-2 relative">
                {isNewBest && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[#EC4899] text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full border border-[#FACC15] whitespace-nowrap">
                    NEW BEST!
                  </span>
                )}
                <div className="text-[10px] font-extrabold uppercase text-[#FDE047]">
                  High Score
                </div>
                <div className="font-display font-bold text-lg sm:text-xl text-[#FACC15] tabular-nums">
                  {saved.highScore.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Earned Food Points + Wallet Summary */}
            <div className="w-full flex items-center justify-between gap-2 bg-[#162B4D] border-2 border-[#38BDF8]/65 rounded-xl px-3 py-1.5 text-[11px] sm:text-xs font-extrabold text-[#E2E8F0] tabular-nums">
              <span className="text-[#34D399]">+{finalStats.runFoodPoints} FP Earned</span>
              <span>
                Wallet: 🪙 {saved.foodPointsWallet.toLocaleString()} FP · 🛒 x{saved.ownedCarts} · 🔨 x{saved.ownedHammers}
              </span>
            </div>

            {/* 1-Click Formatted Reddit Comment Share Card */}
            <button
              type="button"
              onClick={handleCopyRedditScore}
              className="w-full py-2 rounded-2xl bg-gradient-to-b from-[#F472B6] to-[#EC4899] hover:from-[#F472B6] hover:to-[#DB2777] border-2 border-[#FACC15] shadow-[0_4px_0_#831843] active:translate-y-0.5 flex items-center justify-center gap-2 font-display font-bold text-xs sm:text-sm text-white cursor-pointer"
            >
              {copiedScore ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  ✅ Copied! Paste in Reddit Comments!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  📋 Copy Score Card for Reddit Comments
                </>
              )}
            </button>

            {/* Switch, SHOP, REWARDS, and PLAY AGAIN */}
            <div className="w-full grid grid-cols-12 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleBackToMenu}
                className="col-span-3 py-2.5 px-1 rounded-2xl bg-[#162B4D] hover:bg-[#1E3A63] border-3 border-[#38BDF8] shadow-[0_4px_0_#060D1A] active:translate-y-0.5 font-display font-bold text-xs sm:text-sm text-white cursor-pointer"
              >
                Switch
              </button>
              <button
                type="button"
                onClick={() => openUnifiedShop()}
                className="col-span-3 py-2.5 px-1 rounded-2xl bg-gradient-to-r from-[#FACC15] via-[#A855F7] to-[#6D28D9] border-3 border-[#FDE047] shadow-[0_4px_0_#3B0764] active:translate-y-0.5 flex items-center justify-center gap-1 font-display font-bold text-xs sm:text-sm text-white cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#FDE047] shrink-0" />
                <span>🛍️ SHOP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRewardFeedback(null);
                  setCopiedFlex(false);
                  setRewardsTab(
                    canClaimDailyChallenge
                      ? 'daily'
                      : canClaimDailyLadder
                        ? 'streak'
                        : claimableWeeklyCount > 0
                          ? 'weekly'
                          : 'daily',
                  );
                  setRewardsOpen(true);
                }}
                className="relative col-span-3 py-2.5 px-1 rounded-2xl bg-gradient-to-r from-[#FF4500] via-[#F97316] to-[#F59E0B] border-3 border-[#FDE047] shadow-[0_4px_0_#7C2D12] active:translate-y-0.5 flex items-center justify-center gap-1 font-display font-bold text-xs sm:text-sm text-white cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-[#FEF08A] shrink-0" />
                <span>🏆 REWARDS</span>
                {claimableRewardsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#FACC15] border-2 border-[#0A1128] text-[#0A1128] text-[10px] font-extrabold shadow-[0_0_10px_rgba(250,204,21,0.95)] animate-pulse">
                    !
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handlePlayStoryCutscene}
                className="col-span-3 py-2.5 px-1 rounded-2xl bg-gradient-to-b from-[#34D399] to-[#10B981] border-3 border-[#FACC15] shadow-[0_5px_0_#064E3B] active:translate-y-0.5 flex items-center justify-center gap-1 font-display font-bold text-xs sm:text-sm text-white cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white shrink-0" />
                PLAY AGAIN
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
