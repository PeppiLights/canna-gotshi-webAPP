/**
 * progression.ts
 * Progression and Badge system calculations based on XP and Login Streaks.
 */

export interface Strain {
  id: string;
  name: string;
  type: 'Sativa' | 'Indica' | 'Hybrid';
  difficulty: 'Einfach' | 'Mittel' | 'Pro';
  growRateModifier: number;
  optimalLight: number;
  description: string;
  flavorProfile: string;
  personality: string;
}

export interface LevelThreshold {
  level: number;
  title: string;
  xp: number;
  streak: number;
  unlockedStrains: string[];
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  { level: 1, title: "Begleiter 🌱", xp: 0, streak: 0, unlockedStrains: ["northern", "widow"] },
  { level: 2, title: "Lehrling-Grower 🪴", xp: 200, streak: 1, unlockedStrains: ["northern", "widow", "amnesia"] },
  { level: 3, title: "Gärtner-Züchter 🌸", xp: 500, streak: 3, unlockedStrains: ["northern", "widow", "amnesia", "purple"] },
  { level: 4, title: "Terpene-Kenner 🧪", xp: 1000, streak: 5, unlockedStrains: ["northern", "widow", "amnesia", "purple", "lemon"] },
  { level: 5, title: "Cannabis-Großmeister 👑", xp: 2000, streak: 7, unlockedStrains: ["northern", "widow", "amnesia", "purple", "lemon", "gorilla"] }
];

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  type: 'xp' | 'streak' | 'special';
  conditionText: string;
}

export const BADGES: Badge[] = [
  {
    id: "first_seed",
    title: "Grünes Erbe 🌱",
    description: "Sammle deine ersten 50 XP, um das grüne Genpaket zu beanspruchen.",
    icon: "🌱",
    textColor: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
    borderColor: "border-emerald-500/20",
    type: 'xp',
    conditionText: "50 XP benötigt"
  },
  {
    id: "streak_rookie",
    title: "Tägliches Gießen 🔥",
    description: "Zeige Engagement durch eine Login-Serie von mindestens 2 Tagen.",
    icon: "🔥",
    textColor: "text-amber-500",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/20",
    type: 'streak',
    conditionText: "2er-Serie benötigt"
  },
  {
    id: "xp_collector",
    title: "Wachstumsschub ⚡",
    description: "Arbeite dich hoch auf 600 cumulative XP Punkte durch fürsorgliche Pflanzenbetreuung.",
    icon: "⚡",
    textColor: "text-sky-400",
    bgColor: "bg-sky-500/10",
    borderColor: "border-sky-500/20",
    type: 'xp',
    conditionText: "600 XP benötigt"
  },
  {
    id: "streak_expert",
    title: "Plantage-Hüter 🍀",
    description: "Halte deine Zuchtstation für eine Serie von 5 Tagen am Laufen.",
    icon: "🍀",
    textColor: "text-lime-400",
    bgColor: "bg-lime-500/10",
    borderColor: "border-lime-500/20",
    type: 'streak',
    conditionText: "5er-Serie benötigt"
  },
  {
    id: "terpene_master",
    title: "Terpene Master ⚛️",
    description: "Erreiche 1200 XP und bilde dich weiter in Aromakunde.",
    icon: "⚛️",
    textColor: "text-fuchsia-400",
    bgColor: "bg-fuchsia-500/10",
    borderColor: "border-fuchsia-500/20",
    type: 'xp',
    conditionText: "1200 XP benötigt"
  },
  {
    id: "godlike_gardener",
    title: "Ganja-Gottheit 👑",
    description: "Kombiniere unübertroffenes Wissen von 2500+ XP mit einer 7-Tage-Serie.",
    icon: "👑",
    textColor: "text-yellow-400",
    bgColor: "bg-yellow-500/10",
    borderColor: "border-yellow-500/20",
    type: 'special',
    conditionText: "2500 XP & 7er-Serie"
  }
];

export function calculateLevel(xp: number, streak: number) {
  let currentLvl = 1;
  for (const t of LEVEL_THRESHOLDS) {
    if (xp >= t.xp && streak >= t.streak) {
      currentLvl = t.level;
    } else {
      break;
    }
  }

  const nextLvlIndex = currentLvl; // LEVEL_THRESHOLDS is 0-indexed, so index currentLvl is level currentLvl+1
  const currentThreshold = LEVEL_THRESHOLDS[currentLvl - 1];
  const nextThreshold = LEVEL_THRESHOLDS[nextLvlIndex] || null;

  return {
    level: currentLvl,
    title: currentThreshold.title,
    minXp: currentThreshold.xp,
    maxXp: nextThreshold ? nextThreshold.xp : currentThreshold.xp + 2000,
    requiredStreakForNext: nextThreshold ? nextThreshold.streak : 0,
    unlockedStrains: currentThreshold.unlockedStrains
  };
}

export function getUnlockedBadges(xp: number, streak: number): string[] {
  const ids: string[] = [];
  if (xp >= 50) ids.push("first_seed");
  if (streak >= 2) ids.push("streak_rookie");
  if (xp >= 600) ids.push("xp_collector");
  if (streak >= 5) ids.push("streak_expert");
  if (xp >= 1200) ids.push("terpene_master");
  if (xp >= 2500 && streak >= 7) ids.push("godlike_gardener");
  return ids;
}
