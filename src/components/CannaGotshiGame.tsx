/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Sprout, 
  Droplet, 
  Sun, 
  Wind, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  RefreshCw, 
  Flame, 
  Send, 
  Award, 
  Calendar, 
  CheckCircle, 
  Music, 
  Scissors, 
  Dna, 
  ChevronRight,
  User,
  Bot,
  Cloud,
  Bookmark,
  Coins,
  Bug,
  Gamepad2,
  ShoppingBag,
  Wrench,
  Cpu,
  Zap,
  Trophy,
  Database
} from "lucide-react";
import { motion } from "motion/react";
import { Strain, PlantState, Achievement, ChatMessage, GrowStage, HarvestRecord } from "../types";
import { doc, setDoc, collection, query, orderBy, limit, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db, auth, handleFirestoreError, OperationType } from "../firebase";
import CommunityForum from "./CommunityForum";
import FirebaseConsole from "./FirebaseConsole";
import { useAmbientAudio } from "../hooks/useAmbientAudio";
import NotificationCenter from "./NotificationCenter";
import PestAttackGame from "./PestAttackGame";
import DailyRewardModal from "./DailyRewardModal";
import { calculateLevel, LEVEL_THRESHOLDS } from "../utils/progression";
import { Sliders, TrendingUp, HelpCircle, GraduationCap } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area
} from "recharts";

// Static definitions of unique cannabis strains available in our Tamagotchi
export const AVAILABLE_STRAINS: Strain[] = [
  {
    id: "amnesia",
    name: "Amnesia Haze",
    type: "Sativa",
    difficulty: "Mittel",
    growRateModifier: 0.95,
    optimalLight: 100,
    description: "Der legendäre Sativa-Klassiker aus Amsterdam. Wächst elegant in die Höhe und verlangt nach vollem Lichtspektrum.",
    flavorProfile: "Zitronig, erdig mit einer süßen Haze-Note.",
    personality: "Hyperaktiv, spirituell und liebt ausgiebige lofi-Vibes."
  },
  {
    id: "northern",
    name: "Northern Lights",
    type: "Indica",
    difficulty: "Einfach",
    growRateModifier: 1.15,
    optimalLight: 75,
    description: "Eine der widerstandsfähigsten Indicas aller Zeiten. Fehlerverzeihend, extrem robust und liebt entspannten Reggae.",
    flavorProfile: "Pinienartig, süß-würzig mit holzigen Nuancen.",
    personality: "Super entspannt, redet sehr langsam und liebt ein Nickerchen im Halbschatten."
  },
  {
    id: "widow",
    name: "White Widow",
    type: "Hybrid",
    difficulty: "Mittel",
    growRateModifier: 1.05,
    optimalLight: 75,
    description: "Ein weltberühmter, harziger Hybrid mit schneeweißen Trichomen. Benötigt einen perfekt ausgewogenen NPK-Dünger.",
    flavorProfile: "Scharf, würzig mit feinen Sandelholz-Noten.",
    personality: "Analytisch, klug, redet wie ein Laborchemiker und liebt klassische Musik."
  },
  {
    id: "purple",
    name: "Purple Kush",
    type: "Indica",
    difficulty: "Pro",
    growRateModifier: 1.0,
    optimalLight: 50,
    description: "Bildet wunderschöne violette Blätter und fette Blüten aus. Reagiert empfindlich auf Nährstoffmangel, belohnt aber mit unvergleichlicher Potenz.",
    flavorProfile: "Traube, süße Waldbeeren mit schwerem Kräuteraroma.",
    personality: "Philosophisch, tiefgründig und schwärmt ununterbrochen von Farben und Frequenzen."
  },
  {
    id: "lemon",
    name: "Super Lemon Haze",
    type: "Sativa",
    difficulty: "Mittel",
    growRateModifier: 1.10,
    optimalLight: 100,
    description: "Mehrfach preisgekrönter Zitrusschatz. Wächst agil, benötigt intensives Licht und verzeiht kleine Pflegefehler.",
    flavorProfile: "Intensive Zitronenmelisse kombiniert mit spritzigem Grapefruit-Aromakraft.",
    personality: "Extrem gut gelaunt, redet rasend schnell und tanzt ununterbrochen."
  },
  {
    id: "gorilla",
    name: "Gorilla Glue #4",
    type: "Hybrid",
    difficulty: "Pro",
    growRateModifier: 1.00,
    optimalLight: 75,
    description: "Klebriger, harzbeladener Weltklasse-Hybrid. Reagiert hochempfindlich auf falsche Pflege, belohnt mit maximaler Blütenstärke.",
    flavorProfile: "Kräftig chemisch, erdig mit Kakao-Nuancen.",
    personality: "Besitzergreifend, anhänglich und schwärmt von Metal-Gitarrenriffs."
  }
];

function getLeaderboardAvatarSvg(seed: string) {
  const hash = (seed || "sprout").split("").reduce((acc, char) => char.charCodeAt(0) + acc, 0);
  const colorHue = (hash * 37) % 360;
  const secondaryHue = (colorHue + 120) % 360;
  
  return (
    <svg className="w-8 h-8 rounded-full border border-lime-400 p-0.5 bg-gray-950 inline-block shrink-0" viewBox="0 0 100 100">
      <defs>
        <radialGradient id={`leadergrad-${hash}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={`hsl(${colorHue}, 80%, 40%)`} />
          <stop offset="100%" stopColor="#090d16" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill={`url(#leadergrad-${hash})`} />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(0 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(45 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(90 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(135 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(180 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(225 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(270 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(315 50 50)" />
      <circle cx="50" cy="50" r="10" fill="#a3e635" />
    </svg>
  );
}

// --- PROGRESSION SYSTEM (XP & LEVELING) HELPERS & METADATA ---

export const REQ_LEVELS: Record<string, number> = {
  northern: 1,
  widow: 1,
  amnesia: 2,
  purple: 3,
  lemon: 4,
  gorilla: 5
};

export const UNLOCK_COSTS: Record<string, number> = {
  amnesia: 200,
  purple: 350,
  lemon: 450,
  gorilla: 600
};

export const UNLOCK_XP_REWARDS: Record<string, number> = {
  amnesia: 155,
  purple: 260,
  lemon: 350,
  gorilla: 500
};

export function getLevelFromXp(xp: number, streak: number = 0): number {
  return calculateLevel(xp, streak).level;
}

export function getTitleForLevel(level: number): string {
  if (level === 1) return "Begleiter 🌱";
  if (level === 2) return "Lehrling-Grower 🪴";
  if (level === 3) return "Gärtner-Züchter 🌸";
  if (level === 4) return "Terpene-Kenner 🧪";
  return "Cannabis-Großmeister 👑";
}

export function getXpProgressForLevel(xp: number, streak: number = 0): { currentLevelXp: number; nextLevelXp: number; percentage: number } {
  const info = calculateLevel(xp, streak);
  const minXp = info.minXp;
  const maxXp = info.maxXp;
  const currentLevelXp = Math.max(0, xp - minXp);
  const nextLevelXp = maxXp - minXp;
  const percentage = Math.min(100, Math.max(0, (currentLevelXp / nextLevelXp) * 100));
  return { currentLevelXp, nextLevelXp, percentage };
}

export const ACHIEVEMENT_REWARDS: Record<string, { xp: number; coins: number }> = {
  germinate: { xp: 60, coins: 40 },
  lst_master: { xp: 90, coins: 60 },
  reggae_dub: { xp: 50, coins: 30 },
  perfect_care: { xp: 140, coins: 90 },
  first_harvest: { xp: 220, coins: 160 },
};

export default function CannaGotshiGame({
  user,
  token,
  onUpdateUser
}: {
  user: any;
  token: string | null;
  onUpdateUser?: (updatedUser: any) => void;
}) {
  // Game state
  const [selectedStrain, setSelectedStrain] = useState<Strain>(AVAILABLE_STRAINS[1]); // Northern Lights default
  const [plantName, setPlantName] = useState("");
  const [plant, setPlant] = useState<PlantState | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(false);
  const [isAmbientEnabled, setIsAmbientEnabled] = useState(true);
  const [gameState, setGameState] = useState<"lobby" | "growing" | "harvest">("lobby");
  
  // Synchronized Currency & Level state
  const [coins, setCoins] = useState(0);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [unlockedStrains, setUnlockedStrains] = useState<string[]>(["northern", "widow"]);
  const [levelUpBanner, setLevelUpBanner] = useState<{ show: boolean; level: number } | null>(null);

  // Initialize atmospheric ambient nature & feedback controller hook
  const { playSfx } = useAmbientAudio(isAudioEnabled, isAmbientEnabled);

  const loadLocalStats = () => {
    setCoins(Number(localStorage.getItem("cannagotshi_guest_coins") || "0"));
    setXp(Number(localStorage.getItem("cannagotshi_guest_xp") || "0"));
    setStreak(Number(localStorage.getItem("cannagotshi_guest_streak") || "0"));
    setIsAudioEnabled(localStorage.getItem("cannagotshi_guest_audio_enabled") === "true");
    setIsAmbientEnabled(localStorage.getItem("cannagotshi_guest_ambient_enabled") !== "false");
    try {
      const storedStrains = JSON.parse(localStorage.getItem("cannagotshi_guest_unlocked_strains") || '["northern", "widow"]');
      setUnlockedStrains(storedStrains);
    } catch (e) {
      setUnlockedStrains(["northern", "widow"]);
    }
  };

  useEffect(() => {
    if (user) {
      setCoins(user.coins || 0);
      setXp(user.xp || 0);
      setStreak(user.streakDays || 0);
      setUnlockedStrains(user.unlockedStrains || ["northern", "widow"]);
      if (user.preferences) {
        if (typeof user.preferences.isAudioEnabled === "boolean") {
          setIsAudioEnabled(user.preferences.isAudioEnabled);
        }
        if (typeof user.preferences.isAmbientEnabled === "boolean") {
          setIsAmbientEnabled(user.preferences.isAmbientEnabled);
        }
      }
    } else {
      loadLocalStats();
    }
  }, [user]);

  useEffect(() => {
    window.addEventListener("cannagotshi_guest_stats_changed", loadLocalStats);
    return () => {
      window.removeEventListener("cannagotshi_guest_stats_changed", loadLocalStats);
    };
  }, []);

  // Care feed menu active helper
  const [activeTab, setActiveTab ] = useState<"status" | "feed" | "coach" | "achievements" | "forum" | "notifications" | "arcade" | "shop" | "ranking" | "simulator">("status");
  const [unreadNotifCount, setUnreadNotifCount ] = useState(0);

  // --- GROW SIMULATOR / LABOR SANDBOX STATES ---
  const [simStrainId, setSimStrainId] = useState<string>("northern");
  const [simTemp, setSimTemp] = useState<number>(24);
  const [simHumidity, setSimHumidity] = useState<number>(55);
  const [simLightLevel, setSimLightLevel] = useState<number>(80);
  const [simLightHours, setSimLightHours] = useState<number>(18);
  const [simWaterInterval, setSimWaterInterval] = useState<number>(2);
  const [simNutrientType, setSimNutrientType] = useState<"none" | "balanced" | "aggressive" | "burning">("balanced");
  const [simLST, setSimLST] = useState<boolean>(false);
  const [simCo2, setSimCo2] = useState<boolean>(false);
  
  // Simulation Outcome Analytics Data
  const [simChartData, setSimChartData] = useState<any[]>([]);
  const [simSummary, setSimSummary] = useState<{
    days: number;
    finalYield: number;
    finalPotency: number;
    avgHealth: number;
    status: "success" | "mold" | "dried" | "starved" | "burnt";
    rating: string;
    grade: string;
    logs: string[];
  } | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Global High Score Rankings
  const [rankings, setRankings] = useState<HarvestRecord[]>([]);
  const [rankingFilter, setRankingFilter] = useState<"yield" | "potency">("yield");

  // --- INTERACTIVE TUTORIAL STATE ---
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);

  // Real-time listener for global harvests ranking from Firestore
  useEffect(() => {
    const harvestsCol = collection(db, "harvests");
    const orderField = rankingFilter === "yield" ? "yieldGrams" : "potencyPct";
    const q = query(harvestsCol, orderBy(orderField, "desc"), limit(30));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const records: HarvestRecord[] = [];
      snapshot.forEach((snap) => {
        records.push({
          id: snap.id,
          ...snap.data()
        } as HarvestRecord);
      });
      setRankings(records);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "harvests");
    });

    return () => unsubscribe();
  }, [rankingFilter]);

  // --- LOYALTY & REWARDS SYSTEM STATES ---
  const [isDailyRewardOpen, setIsDailyRewardOpen] = useState(false);
  const [claimedEvents, setClaimedEvents] = useState<string[]>([]);
  const [pestHighScore, setPestHighScore] = useState<number>(0);

  // Synchronise tutorial steps with tab selections
  useEffect(() => {
    if (tutorialStep === 2 && activeTab === "feed") {
      setTutorialStep(3);
    }
  }, [activeTab, tutorialStep]);

  // --- LOYALTY & REWARDS SYSTEM SYNCHRONIZATION & LIFECYCLES ---
  useEffect(() => {
    if (user) {
      setClaimedEvents(user.claimedEvents || []);
      setPestHighScore(user.pestHighScore || 0);
    } else {
      try {
        const storedClaims = JSON.parse(localStorage.getItem("cannagotshi_guest_claimed_events") || "[]");
        setClaimedEvents(storedClaims);
      } catch (e) {
        setClaimedEvents([]);
      }
      setPestHighScore(Number(localStorage.getItem("cannagotshi_guest_pest_highscore") || "0"));
    }
  }, [user]);

  // Listen for completed arcade games to record high scores
  useEffect(() => {
    const handlePestCompleted = async (e: Event) => {
      const customEvent = e as CustomEvent<{ score: number; gameWon: boolean }>;
      const { score, gameWon } = customEvent.detail;
      
      const currentHigh = pestHighScore;
      if (score > currentHigh) {
        setPestHighScore(score);
        
        if (user) {
          try {
            const userRef = doc(db, "users", user.id);
            await setDoc(userRef, { pestHighScore: score }, { merge: true });
          } catch (err) {
            console.error("Error saving pestHighScore:", err);
          }
        } else {
          localStorage.setItem("cannagotshi_guest_pest_highscore", String(score));
        }

        addDbNotification(
          "🏆 Neuer Highscore!",
          `Glückwunsch! Du hast einen neuen persönlichen Highscore von ${score} Punkten im Schädlingsspiel aufgestellt!`,
          "progress"
        );
      }
    };

    window.addEventListener("pest_game_completed", handlePestCompleted);
    return () => {
      window.removeEventListener("pest_game_completed", handlePestCompleted);
    };
  }, [pestHighScore, user]);

  // Unlock daily login streak achievements
  useEffect(() => {
    if (streak >= 3) {
      unlockAchievement("daily_streak_3");
    }
  }, [streak]);

  // Claim event reward
  const claimEventReward = async (eventId: string, expReward: number, coinReward: number) => {
    if (claimedEvents.includes(eventId)) return;

    playRetroSound("level");
    
    const updatedEvents = [...claimedEvents, eventId];
    setClaimedEvents(updatedEvents);

    if (user) {
      try {
        const userRef = doc(db, "users", user.id);
        await setDoc(userRef, { claimedEvents: updatedEvents }, { merge: true });
      } catch (err) {
        console.error("Error saving claimedEvents:", err);
      }
    } else {
      localStorage.setItem("cannagotshi_guest_claimed_events", JSON.stringify(updatedEvents));
    }

    await addRewards(expReward, coinReward, `Event abgeschlossen: ${getEventName(eventId)}`);

    addDbNotification(
      "🎉 Event-Belohnung!",
      `Super Arbeit! Du hast das Event "${getEventName(eventId)}" erfolgreich gemeistert und erhältst +${coinReward} GC und +${expReward} EP!`,
      "reward"
    );

    unlockAchievement("event_champion");
  };

  const getEventName = (id: string) => {
    if (id === "event_big_harvest") return "Der Hanf-Giga-Bud Cup";
    if (id === "event_pest_hunter") return "Elite-Schädlingsabwehr";
    if (id === "event_genetic_master") return "Botanische Meisterschaft";
    return "In-App Event";
  };
  
  // Chat state
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Achievements
  const [achievements, setAchievements] = useState<Achievement[]>([
    { id: "germinate", title: "Die Keimung", description: "Bringe deinen canna°gotshi Samen erfolgreich zum Sprießen", unlocked: false, icon: "Sprout" },
    { id: "lst_master", title: "Low-Stress-Profi", description: "Wende in der Vegetationsphase LST an, um das Ertragspotenzial zu maximieren", unlocked: false, icon: "Scissors" },
    { id: "reggae_dub", title: "Rasta Vibes", description: "Spiele deiner Pflanze rasta Reggae-Beats vor", unlocked: false, icon: "Music" },
    { id: "perfect_care", title: "Grüner Daumen", description: "Erreiche die Blütenphase mit 95%+ Pflanzengesundheit", unlocked: false, icon: "Flame" },
    { id: "first_harvest", title: "Ernte-Dank", description: "Führe deine erste erfolgreiche Ernte durch", unlocked: false, icon: "Award" },
    { id: "rare_strain", title: "Genetik-Pionier", description: "Schalte eine seltene, anspruchsvolle Sorte im Labor frei (z.B. Amnesia Haze oder Purple Kush)", unlocked: false, icon: "Dna" },
    { id: "daily_streak_3", title: "Treuer Gärtner", description: "Erreiche einen täglichen Login-Streak von mindestens 3 Tagen", unlocked: false, icon: "Flame" },
    { id: "event_champion", title: "Event-Veteran", description: "Meistere eine In-App-Herausforderung und fordere deine Prämie ein", unlocked: false, icon: "Trophy" }
  ]);

  // Save/Load system state
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [loadPromptOpen, setLoadPromptOpen] = useState(false);
  const [showFirebaseConsole, setShowFirebaseConsole] = useState(false);
  const [savedInstance, setSavedInstance] = useState<{ plant: PlantState | null; achievements: Achievement[] } | null>(null);

  // Save handler logic
  const saveGameToServer = async (currentPlant: any, currentAchievements: any) => {
    if (!user) return;
    setSaveStatus("saving");
    try {
      const userRef = doc(db, "users", user.id);
      await setDoc(userRef, {
        savedGame: {
          plant: currentPlant,
          achievements: currentAchievements
        }
      }, { merge: true });

      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 1800);
    } catch (e) {
      console.error("Error saving game state to Firestore:", e);
      setSaveStatus("error");
    }
  };

  // Autosave background sync with bounce protection
  useEffect(() => {
    if (!user || !plant || gameState !== "growing") return;
    const timer = setTimeout(() => {
      saveGameToServer(plant, achievements);
    }, 1200);
    return () => clearTimeout(timer);
  }, [plant, achievements, user, gameState]);

  // Handle incoming user credentials to pull down cloud saves
  useEffect(() => {
    if (user) {
      if (user.savedGame && user.savedGame.plant) {
        setSavedInstance(user.savedGame as any);
        if (gameState === "lobby") {
          setLoadPromptOpen(true);
        }
      } else {
        setSavedInstance(null);
        setLoadPromptOpen(false);
      }
    } else {
      setSavedInstance(null);
      setLoadPromptOpen(false);
    }
  }, [user, gameState]);

  // Audio synthesizer for retro game effects and soundscapes
  const playRetroSound = (type: any) => {
    playSfx(type);
  };

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isTyping]);

  // Unified XP (EP) and GanjaCoins Reward Distribution & Level-Up Manager
  const addRewards = async (xpGained: number, coinsGained: number, reason: string, extraUserUpdatesSub: any = {}) => {
    // Determine target XP and coins
    const currentXp = xp;
    const currentCoins = coins;
    const newXp = currentXp + xpGained;
    const newCoins = currentCoins + coinsGained;

    // Check if level-up occurred
    const oldLevel = getLevelFromXp(currentXp, streak);
    const newLevel = getLevelFromXp(newXp, streak);
    const levelUpOccurred = newLevel > oldLevel;

    // Dispatch status logging & achievements popups
    if (xpGained > 0 || coinsGained > 0) {
      if (levelUpOccurred) {
        setLevelUpBanner({ show: true, level: newLevel });
        playRetroSound("level");

        let unlockText = "";
        if (newLevel === 2) unlockText = "🔓 Freigeschaltet: Amnesia Haze, CyberGrow LED-Dimmhilfe & Aktivkohlelüfter!";
        else if (newLevel === 3) unlockText = "🔓 Freigeschaltet: Purple Kush, UV-B Terpenbooster & AeroDrip Bewässerung! Bonus: +2 Vitalität täglich!";
        else if (newLevel === 4) unlockText = "🔓 Freigeschaltet: Sorte Super Lemon Haze, CannaPH™ Digital-Regler & Ganja-Discokugel! Bonus: +300 Coins!";
        else if (newLevel === 5) unlockText = "🔓 Freigeschaltet: Sorte Gorilla Glue #4, Blattgold-Kultivierungstopf (24k) & permanent 20% Rabatt im Shop!";
        else unlockText = `🔓 Großmeister-Macht verstärkt auf Level ${newLevel}!`;

        addDbNotification(
          `⚡ LEVEL UP! Stufe ${newLevel}`,
          `Hut ab! Du bist auf Stufe ${newLevel} aufgestiegen! ${unlockText}`,
          "reward"
        );
      } else {
        addDbNotification(
          "🎁 Belohnung erhalten",
          `Du hast +${xpGained} EP und +${coinsGained} GanjaCoins erhalten (${reason})!`,
          "reward"
        );
      }
    }

    // Apply level specific immediate passive rewards
    let rawExtraUpdates = { ...extraUserUpdatesSub };
    let finalCoins = newCoins;

    if (levelUpOccurred && newLevel === 4) {
      // Immediate gift of +300 GC
      finalCoins = newCoins + 300;
      rawExtraUpdates.coins = finalCoins;
    }

    // Locally update components state to avoid lagging delays
    setXp(newXp);
    setCoins(finalCoins);

    // Persist changes
    if (user) {
      try {
        const userRef = doc(db, "users", user.id);
        const updatedFields = {
          xp: newXp,
          coins: finalCoins,
          ...rawExtraUpdates
        };
        await setDoc(userRef, updatedFields, { merge: true });
        if (onUpdateUser) {
          onUpdateUser({
            ...user,
            ...updatedFields
          });
        }
      } catch (err) {
        console.warn("Failed updating user stats in Firestore:", err);
      }
    } else {
      localStorage.setItem("cannagotshi_guest_xp", String(newXp));
      localStorage.setItem("cannagotshi_guest_coins", String(finalCoins));

      if (rawExtraUpdates.unlockedStrains) {
        localStorage.setItem("cannagotshi_guest_unlocked_strains", JSON.stringify(rawExtraUpdates.unlockedStrains));
      }

      if (rawExtraUpdates.totalHarvests !== undefined) {
        const nextHarvestsCount = Number(localStorage.getItem("cannagotshi_guest_harvests") || "0") + 1;
        const nextYieldGrams = Number(localStorage.getItem("cannagotshi_guest_yield") || "0") + (rawExtraUpdates.totalYieldDelta || 0);
        localStorage.setItem("cannagotshi_guest_harvests", String(nextHarvestsCount));
        localStorage.setItem("cannagotshi_guest_yield", String(nextYieldGrams));
      }

      window.dispatchEvent(new Event("cannagotshi_guest_stats_changed"));
    }
  };

  // Unlock an achievement helper
  const unlockAchievement = (id: string) => {
    let newlyUnlocked: Achievement | null = null;

    setAchievements(prev => {
      const idx = prev.findIndex(a => a.id === id);
      if (idx !== -1 && !prev[idx].unlocked) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], unlocked: true };
        newlyUnlocked = updated[idx];
        return updated;
      }
      return prev;
    });

    if (newlyUnlocked) {
      const ach = newlyUnlocked as Achievement;
      playRetroSound("level");
      if (plant) {
        setPlant(p => p ? {
          ...p,
          logs: [`🏆 Errungenschaft freigeschaltet: ${ach.title}!`, ...p.logs]
        } : null);
      }
      
      const r = ACHIEVEMENT_REWARDS[id] || { xp: 50, coins: 30 };
      setTimeout(() => {
        addRewards(r.xp, r.coins, `Errungenschaft: ${ach.title}`);
      }, 60);
    }
  };

  // Add notification to Firestore helper
  const addDbNotification = async (title: string, message: string, type: "progress" | "task" | "reward") => {
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const notifId = "notif-" + Math.random().toString(36).substring(2, 11);
      const notifRef = doc(db, "notifications", notifId);
      await setDoc(notifRef, {
        id: notifId,
        userId: uid,
        title,
        message,
        type,
        isRead: false,
        createdAt: new Date()
      });
    } catch (err) {
      console.warn("Could not save notification to Firestore:", err);
    }
  };

  // Initialize a new Canna°Gotshi plant
  const handleStartGame = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = plantName.trim() || `${selectedStrain.type} Baby`;
    
    const initialPlant: PlantState = {
      strainId: selectedStrain.id,
      name: finalName,
      stage: "seed",
      ageDays: 1,
      growthPercentage: 0,
      health: 80,
      moisture: 60, // ideal starting moisture
      lightLevel: 50,
      nutrients: {
        nitrogen: 50,
        phosphorus: 50,
        potassium: 50
      },
      hasLST: false,
      totalCareCount: 0,
      activeMusic: (user?.preferences?.preferredMusicTheme || "silent") as any,
      harvestYieldGrams: 0,
      harvestPotencyPct: 0,
      boughtEquipment: [],
      logs: [
        `🌱 Samen der Sorte "${selectedStrain.name}" gepflanzt!`,
        `💡 Optimale Lichtintensität: ${selectedStrain.optimalLight}% LED.`,
        `💧 Halte die Feuchtigkeit stets im grünen Bereich (40-75%).`
      ]
    };

    setPlant(initialPlant);
    setGameState("growing");
    setActiveTab("status");
    playRetroSound("click");

    // Advance tutorial step
    if (tutorialStep === 0 || tutorialStep === 1) {
      setTutorialStep(2);
    }

    // Seed chat
    setChatMessages([
      {
        id: "sys-1",
        role: "assistant",
        content: `Yo Grower! Ich bin Garry, dein KI-Growcoach. Samen von **${selectedStrain.name}** namens **"${finalName}"** liegen in der feuchten Erde. Lass uns die idealen Licht- und Feuchtigkeitswerte einstellen, damit bald der erste Keimling sprießt! Drücke auf 'Wachstums-Tick (Nächster Tag)', um die Zeit vergehen zu lassen. Frag mich jederzeit um Rat!`,
        timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  // Unlock premium strain using GanjaCoins
  const handleUnlockStrain = async (strainId: string, cost: number, strainName: string) => {
    if (coins < cost) {
      alert(`Mensch! Du hast nur ${coins} GC. Du brauchst ${cost} GC, um ${strainName} freizuschalten.`);
      return;
    }

    const xpReward = UNLOCK_XP_REWARDS[strainId] || 150;
    const updatedStrains = [...unlockedStrains, strainId];

    await addRewards(xpReward, -cost, `Sorte freigeschaltet: ${strainName}`, {
      unlockedStrains: updatedStrains
    });

    if (strainId === "amnesia" || strainId === "purple") {
      unlockAchievement("rare_strain");
    }

    addDbNotification(
      "🔓 Genetik freigeschaltet!",
      `Glückwunsch! Du hast die Sorte "${strainName}" erfolgreich im Zuchtlabor freigeschaltet und erhältst +${xpReward} EP!`,
      "reward"
    );
  };

  // Run day-by-day deterministic laboratory sandbox plant growing simulation
  const runGrowSimulation = () => {
    setIsSimulating(true);
    playRetroSound("level");
    
    const strainObj = AVAILABLE_STRAINS.find(s => s.id === simStrainId) || AVAILABLE_STRAINS[0];
    
    let stage: GrowStage = "seed";
    let growthPercentage = 0;
    let health = 100;
    let moisture = 80;
    let nitrogen = 50;
    let phosphorus = 50;
    let potassium = 50;
    let ageDays = 0;
    
    const data: any[] = [];
    const logs: string[] = [
      `🧪 Labor-Simulation gestartet für Sorte: ${strainObj.name}`, 
      `📦 Setup-Parametrierung: LST=${simLST ? "Ja" : "Nein"}, CO2-Vermehrer=${simCo2 ? "Aktiviert" : "Standard"}, Photoperiode=${simLightHours}h/Tag` 
    ];
    
    let moldDangerDays = 0;
    let droughtDays = 0;
    let nutrientBurnDays = 0;
    let starvationDays = 0;
    let sumHealth = 0;
    let isDead = false;
    let resultStatus: "success" | "mold" | "dried" | "starved" | "burnt" = "success";

    while (stage !== "harvested" && !isDead && ageDays < 90) {
      ageDays++;
      
      // Moisture decay based on Temp, Humidity & Light hours
      const tempFactor = simTemp > 28 ? 1.4 : simTemp < 18 ? 0.7 : 1.0;
      const humFactor = simHumidity < 40 ? 1.35 : simHumidity > 70 ? 0.65 : 1.0;
      const lightFactor = simLightHours === 24 ? 1.3 : simLightHours === 12 ? 0.8 : 1.0;
      const dailyWaterReduction = Math.round(15 * tempFactor * humFactor * lightFactor);
      
      moisture = Math.max(10, moisture - dailyWaterReduction);
      
      // Auto-water action simulation
      if (ageDays % simWaterInterval === 0) {
        moisture = Math.min(100, moisture + 45);
        if (ageDays < 15 || ageDays % 10 === 0) {
          logs.push(`Tag ${ageDays}: 💧 Bewässert. Feuchtigkeit stabilisiert sich.`);
        }
      }

      // Nutrient absorption metabolism rates
      const metabolismMultiplier = simCo2 ? 1.25 : 1.0;
      const baseAbsorb = stage === "flowering" ? 9 : 12;
      const nAbsorb = Math.round((stage === "vegetative" ? baseAbsorb : baseAbsorb / 2) * metabolismMultiplier);
      const pAbsorb = Math.round((stage === "flowering" ? baseAbsorb : baseAbsorb / 2) * metabolismMultiplier);
      const kAbsorb = Math.round((stage === "flowering" ? baseAbsorb : baseAbsorb / 2) * metabolismMultiplier);
      
      nitrogen = Math.max(10, nitrogen - nAbsorb);
      phosphorus = Math.max(10, phosphorus - pAbsorb);
      potassium = Math.max(10, potassium - kAbsorb);

      // Care action: fertilization feeding interval
      if (ageDays % 3 === 0) {
        if (simNutrientType === "balanced") {
          if (stage === "seed" || stage === "seedling") {
            nitrogen = Math.min(100, nitrogen + 20);
            phosphorus = Math.min(100, phosphorus + 15);
            potassium = Math.min(100, potassium + 15);
          } else if (stage === "vegetative") {
            nitrogen = Math.min(100, nitrogen + 40);
            phosphorus = Math.min(100, phosphorus + 20);
            potassium = Math.min(100, potassium + 25);
          } else { // flowering stage needs big P/K
            nitrogen = Math.min(100, nitrogen + 10);
            phosphorus = Math.min(100, phosphorus + 45);
            potassium = Math.min(100, potassium + 35);
          }
        } else if (simNutrientType === "aggressive") {
          nitrogen = Math.min(100, nitrogen + 45);
          phosphorus = Math.min(100, phosphorus + 45);
          potassium = Math.min(100, potassium + 45);
        } else if (simNutrientType === "burning") {
          nitrogen = Math.min(100, nitrogen + 75);
          phosphorus = Math.min(100, phosphorus + 75);
          potassium = Math.min(100, potassium + 75);
        }
      }

      // Environmental health impacts calculation
      let healthDelta = 0;
      let speedFactor = strainObj.growRateModifier;

      // Photoperiod rules
      if (stage === "flowering") {
        if (simLightHours !== 12) {
          healthDelta -= 4;
          speedFactor *= 0.3;
          if (ageDays % 12 === 0) {
            logs.push(`Tag ${ageDays}: ⚠️ Blühstopp! Photoperiodische Sorten brauchen 12/12h Licht zum Blühen.`);
          }
        } else {
          healthDelta += 4;
          speedFactor *= 1.25;
        }
      } else { // vegetative stage or seeding
        if (simLightHours === 24) {
          speedFactor *= 1.35;
          healthDelta -= 1; // minor photoperiod stress from lack of nights
        } else if (simLightHours === 18) {
          speedFactor *= 1.2;
          healthDelta += 4; // ideal vegetative lighting
        } else { // 12/12 in veg slows growth down
          speedFactor *= 0.85;
          healthDelta += 2;
        }
      }

      // PPFD Light Level Diff
      const lightDiff = Math.abs(simLightLevel - strainObj.optimalLight);
      if (lightDiff > 40) {
        healthDelta -= 6;
        speedFactor *= 0.45;
      } else if (lightDiff > 20) {
        healthDelta -= 2;
        speedFactor *= 0.85;
      } else {
        healthDelta += 4;
        speedFactor *= 1.2;
      }

      // Temp guidelines
      if (simTemp < 17) {
        healthDelta -= 4;
        speedFactor *= 0.55;
      } else if (simTemp > 31) {
        healthDelta -= 5;
        speedFactor *= 0.65;
      } else {
        healthDelta += 3;
        speedFactor *= 1.1;
      }

      // Relative Humidity (RH) guidelines
      let idealRh = { min: 40, max: 80 };
      if (stage === "seed" || stage === "seedling") idealRh = { min: 60, max: 85 };
      else if (stage === "vegetative") idealRh = { min: 50, max: 70 };
      else if (stage === "flowering") idealRh = { min: 35, max: 50 };

      if (simHumidity > idealRh.max) {
        if (stage === "flowering") {
          moldDangerDays++;
          healthDelta -= 3;
          if (moldDangerDays >= 10 && resultStatus === "success") {
            resultStatus = "mold";
          }
        } else {
          healthDelta -= 1;
        }
      } else if (simHumidity < idealRh.min) {
        healthDelta -= 2;
        speedFactor *= 0.8;
      } else {
        healthDelta += 3;
      }

      // Moisture health impacts
      if (moisture < 25) {
        droughtDays++;
        healthDelta -= 10;
        speedFactor *= 0.2;
        if (droughtDays >= 7 && resultStatus === "success") {
          resultStatus = "dried";
        }
      } else if (moisture > 92) {
        healthDelta -= 8;
        speedFactor *= 0.45;
      } else if (moisture > 40 && moisture < 80) {
        healthDelta += 4;
        speedFactor *= 1.15;
      }

      // Nutrients health outcomes
      const totalNPK = nitrogen + phosphorus + potassium;
      if (totalNPK < 50) {
        starvationDays++;
        healthDelta -= 6;
        speedFactor *= 0.4;
        if (starvationDays >= 12 && resultStatus === "success") {
          resultStatus = "starved";
        }
      } else if (nitrogen > 85 || phosphorus > 85 || potassium > 85) {
        nutrientBurnDays++;
        healthDelta -= 8;
        speedFactor *= 0.5;
        if (nutrientBurnDays >= 10 && resultStatus === "success") {
          resultStatus = "burnt";
        }
      } else {
        healthDelta += 3;
      }

      // Training modifiers
      if (simLST && stage === "vegetative") {
        speedFactor *= 1.15; // LST increases canopy coverage and growth
      }

      // Tick calculations
      health = Math.min(100, Math.max(0, health + healthDelta));
      sumHealth += health;

      if (health <= 0) {
        isDead = true;
        logs.push(`Tag ${ageDays}: 💀 KRITISCHER FEHLSCHLAG! Die Vitalität deiner Simulation sank unter die Überlebensgrenze.`);
        if (resultStatus === "success") resultStatus = "dried";
        break;
      }

      const dayGrowthAdded = Math.max(3, Math.round(8 * speedFactor));
      growthPercentage += dayGrowthAdded;

      // Check stage milestones
      if (growthPercentage >= 100) {
        const completedStageName = stage === "seed" ? "Samen" : stage === "seedling" ? "Sämling" : stage === "vegetative" ? "Wachstum" : "Blüte";
        growthPercentage = 0;
        if (stage === "seed") {
          stage = "seedling";
          logs.push(`Tag ${ageDays}: 🌱 Keimphase überstanden! Erster Keimling blickt ans Kunstlicht.`);
        } else if (stage === "seedling") {
          stage = "vegetative";
          logs.push(`Tag ${ageDays}: 🪴 Vegetations-Schnittstelle erreicht! Sonnensegel entfalten sich.`);
        } else if (stage === "vegetative") {
          stage = "flowering";
          logs.push(`Tag ${ageDays}: 🌸 Übergang zur Blüte gestartet! Die weiblichen Kelche beginnen zu formen.`);
        } else if (stage === "flowering") {
          stage = "harvested";
          logs.push(`Tag ${ageDays}: 🏆 Ernte-Schnittstelle erfolgreich erreicht! Die Trichome schimmern milchig-weiß!`);
        }
      }

      // Track daily stats
      data.push({
        day: ageDays,
        Stage: stage === "seed" ? "Samen" : stage === "seedling" ? "Sämling" : stage === "vegetative" ? "Wachstum" : "Blüte",
        Wachstum: Math.min(100, Math.round(growthPercentage)),
        Gesundheit: health,
        Feuchtigkeit: moisture,
        Stickstoff: nitrogen,
        Phosphor: phosphorus,
        Kalium: potassium
      });
    }

    // Outcomes
    const avgHealth = Math.round(sumHealth / (ageDays || 1));
    const isSuccess = stage === "harvested" && !isDead;
    
    let finalYield = 0;
    let finalPotency = 0;
    let rating = "Ernteausfall 🚫";
    let grade = "Die Pflanze ist während der Simulation eingegangen.";

    if (isSuccess) {
      const baseYield = simStrainId === 'amnesia' ? 85 : simStrainId === 'northern' ? 95 : simStrainId === 'widow' ? 80 : 70;
      const trainingBonus = simLST ? 1.45 : 1.0;
      const healthFactor = avgHealth / 100;
      
      // Reduce yield based on disasters
      let qualityDiscount = 1.0;
      if (resultStatus === "mold") {
        qualityDiscount = 0.35;
        logs.push("⚠️ Schimmelpilze (Budrot) haben weite Teile der dicken Blütenstände infiziert.");
      } else if (nutrientBurnDays > 4) {
        qualityDiscount = 0.85;
      } else if (droughtDays > 4) {
        qualityDiscount = 0.75;
      }

      finalYield = Math.round(baseYield * trainingBonus * healthFactor * qualityDiscount);
      
      const basePotency = (simStrainId === 'purple' ? 22 : simStrainId === 'amnesia' ? 24 : simStrainId === 'widow' ? 20 : 18);
      finalPotency = Math.round(basePotency * healthFactor);
      if (simCo2) finalPotency = Math.min(32, Math.round(finalPotency * 1.15));

      // Calculate rating terms
      if (resultStatus === "mold") {
        rating = "Blütenfäulnis / Schimmel 🍄";
        grade = "Suboptimale Growbox-Feuchtigkeit! Die dichten Indica-Buds litten unter extrem hohem Raum-Schimmelrisiko.";
      } else if (avgHealth >= 90) {
        rating = "Premium Elite-Grade 💎🏆";
        grade = "Qualität: Makellos gereifte Sinsemilla-Buds! Hervorragende Terpenprofile und maximale Harzkristallisierung.";
      } else if (avgHealth >= 75) {
        rating = "Apotheken-Standard ⭐";
        grade = "Qualität: Sehr gut. Sauberer Geschmack mit gut entwickelter Blütenmasse.";
      } else if (avgHealth >= 48) {
        rating = "Straßen-Standard 🌿";
        grade = "Qualität: Akzeptables Gras, aber deutlich gestresst. Erhöhte Anteile an gelben Blättern im Trimm.";
      } else {
        rating = "Knaster / Heu-Qualität 🏜️";
        grade = "Qualität: Schwach gereifte Buds, kratzig im Rauch aufgrund von Nährstoffbrand oder Trockenstress.";
      }
    } else {
      if (resultStatus === "dried") {
        rating = "Vertrocknet 🔥🌵";
        grade = "Klimatologisches Desaster: Unregelmäßige Bewässerungsintervalle in Kombination mit trockenem Substrat ließen die Kappillaren kollabieren.";
      } else if (resultStatus === "starved") {
        rating = "Nährstoff-Mangel 🍂";
        grade = "Unterernährung: Zu geringe Zufuhr von pflanzenverfügbaren Hauptnährstoffen stoppte das Wachstum komplett.";
      } else if (resultStatus === "burnt") {
        rating = "Überdüngung (Verbrennung) 💥";
        grade = "Salz-Vergiftung: Die gewählte Düngerkonzentration führte zu irreversiblem Plasmolyse-Zelltod in den Saugwurzeln.";
      }
    }

    setSimChartData(data);
    setSimSummary({
      days: ageDays,
      finalYield,
      finalPotency,
      avgHealth,
      status: resultStatus,
      rating,
      grade,
      logs: logs.reverse()
    });
    
    setIsSimulating(false);
  };

  // Grow simulation cycle (triggers when user presses the next day / fast forward button)
  const handleTimeTick = () => {
    if (!plant) return;
    playRetroSound("click");

    // Advance tutorial step
    if (tutorialStep === 5) {
      setTutorialStep(6);
    }

    // Dynamic pre-tick evaluations for side-effects notification dispatching
    try {
      const strainObjCalc = AVAILABLE_STRAINS.find(s => s.id === plant.strainId)!;
      let progressWithModifiers = 8 * strainObjCalc.growRateModifier;
      if (plant.activeMusic === "reggae") progressWithModifiers *= 1.25;
      else if (plant.activeMusic === "classical") progressWithModifiers *= 1.15;
      else if (plant.activeMusic === "lofi") progressWithModifiers *= 1.25;
      else if (plant.activeMusic === "metal") progressWithModifiers *= 1.1;

      const projectedGrowth = plant.growthPercentage + progressWithModifiers;
      if (projectedGrowth >= 100) {
        if (plant.stage === "seed") {
          addDbNotification("🌱 Samen gekeimt", `Dein Samen "${plant.name}" ist erfolgreich gekeimt und schaut aus der Erde!`, "progress");
        } else if (plant.stage === "seedling") {
          addDbNotification("🪴 Vegetative Phase", `"${plant.name}" hat die vegetative Wachstumsphase erreicht! Neue Knospen verzweigen sich.`, "progress");
        } else if (plant.stage === "vegetative") {
          addDbNotification("🌸 Blütephase eingeleitet", `"${plant.name}" hat mit der Blüte begonnen! Jetzt Phosphat (P) und Kalium (K) erhöhen!`, "progress");
        } else if (plant.stage === "flowering") {
          addDbNotification("🏆 Reife vollendet!", `Deine Pflanze "${plant.name}" ist voll ausgereift und bereit zur Ernte!`, "reward");
        }
      }

      const predictedMoisture = Math.max(10, plant.moisture - 15);
      if (predictedMoisture < 35) {
        addDbNotification("⚠️ Ernsthafter Wassermangel", `Die Erde von "${plant.name}" ist staubtrocken (${predictedMoisture}%). Gieße sie bald!`, "task");
      }

      // Nutrient predictions & reminders
      const decayFactor = plant.boughtEquipment?.includes("soil_boost") ? 0.7 : 1.0;
      const predictedN = Math.max(10, plant.nutrients.nitrogen - Math.round((plant.stage === 'vegetative' ? 14 : 7) * decayFactor));
      const predictedP = Math.max(10, plant.nutrients.phosphorus - Math.round((plant.stage === 'flowering' ? 14 : 6) * decayFactor));
      const predictedK = Math.max(10, plant.nutrients.potassium - Math.round((plant.stage === 'flowering' ? 12 : 7) * decayFactor));
      const predictedNPK = predictedN + predictedP + predictedK;

      if (predictedNPK < 60) {
        addDbNotification("🧪 Akuter Nährstoffmangel", `Dein canna°gotshi "${plant.name}" benötigt dringend Hauptnährstoffe (vorgesehener NPK-Gehalt: ${predictedNPK}%). Bitte verabreiche Pflanzendünger!`, "task");
      } else if (plant.nutrients.nitrogen > 90 || plant.nutrients.phosphorus > 90 || plant.nutrients.potassium > 90) {
        addDbNotification("⚠️ Nährstoffüberlauf / Nährstoffbrand", `Achtung, die Düngerkonzentration von "${plant.name}" liegt im kritischen Bereich! Spüle die Erde oder gieße reines Wasser.`, "task");
      }
    } catch (err) {
      console.warn("Notification predictions error: ", err);
    }

    setPlant(prev => {
      if (!prev) return null;
      const strainObj = AVAILABLE_STRAINS.find(s => s.id === prev.strainId)!;
      
      const hasLedPro = prev.boughtEquipment?.includes("led_pro");
      const hasDrip = prev.boughtEquipment?.includes("drip_irrigation");
      const hasCarbon = prev.boughtEquipment?.includes("carbon_scrubber");
      const hasSoilBoost = prev.boughtEquipment?.includes("soil_boost");
      const hasUVBooster = prev.boughtEquipment?.includes("uv_booster");
      const hasPhMeter = prev.boughtEquipment?.includes("ph_meter_pro");
      const hasDiscoBall = prev.boughtEquipment?.includes("disco_ball");

      // Compute delta values based on current actions and strain rules
      let healthDelta = 0;
      let newAge = prev.ageDays + 1;
      let progressAdded = 8 * strainObj.growRateModifier; // Base speed per day
      
      // 1. Music influence
      if (prev.activeMusic === 'reggae') {
        progressAdded *= 1.25; // reggae music boosts grow speed
        healthDelta += 2;
        unlockAchievement("reggae_dub");
      } else if (prev.activeMusic === 'classical') {
        progressAdded *= 1.15;
        healthDelta += 1;
      } else if (prev.activeMusic === 'metal') {
        progressAdded *= 1.1; // wild!
        healthDelta -= 1; // minor shock
      } else if (prev.activeMusic === 'lofi') {
        progressAdded *= 1.2;
        healthDelta += 2;
      }

      // Equipment: Carbon Scrubber CO2 Booster
      if (hasCarbon) {
        progressAdded *= 1.15;
      }

      // 2. Light calculations
      // Check absolute difference to optimal light percentage
      const lightDiff = Math.abs(prev.lightLevel - strainObj.optimalLight);
      if (prev.lightLevel === 0) {
        healthDelta -= hasLedPro ? 4 : 8; // Complete darkness starves the plant
      } else if (lightDiff > 40) {
        // Terrible light setting
        healthDelta -= hasLedPro ? 4 : 10;
        progressAdded *= hasLedPro ? 0.6 : 0.3;
      } else if (lightDiff > 20) {
        healthDelta -= hasLedPro ? 1 : 3;
        progressAdded *= hasLedPro ? 0.9 : 0.7;
      } else {
        healthDelta += 4; // Perfect photoperiod
        progressAdded *= 1.25;
      }

      if (hasLedPro) {
        progressAdded *= 1.20; // LED Pro speed boosts 20%
      }

      // 3. Moisture calculations
      if (prev.moisture < 30) {
        // Dry and thirsty
        healthDelta -= 15;
        progressAdded *= 0.2;
      } else if (prev.moisture < 45) {
        // slightly dry
        healthDelta -= 3;
        progressAdded *= 0.8;
      } else if (prev.moisture > 85) {
        // drowning
        healthDelta -= 12;
        progressAdded *= 0.4;
      } else if (prev.moisture > 75) {
        // wet
        healthDelta += 1;
      } else {
        // optimal
        healthDelta += 5;
        progressAdded *= 1.2;
      }

      // 4. Nutrient calculations
      const totalNPK = prev.nutrients.nitrogen + prev.nutrients.phosphorus + prev.nutrients.potassium;
      if (totalNPK < 60) {
        // Hunger
        healthDelta -= 8;
        progressAdded *= 0.5;
      } else if (prev.nutrients.nitrogen > 90 || prev.nutrients.phosphorus > 90 || prev.nutrients.potassium > 90) {
        // Nutrient burn (overfed)
        const burnPenalty = hasPhMeter ? 7 : 12; // 40% reduction of damage
        healthDelta -= burnPenalty;
        progressAdded *= hasPhMeter ? 0.8 : 0.6;
      } else {
        healthDelta += 3;
      }

      if (hasSoilBoost) {
        healthDelta += 4; // Organic root booster increases health recovery
      }

      if (hasPhMeter) {
        healthDelta += 4; // CannaPH Digitales Steuergerät recovery
      }

      if (hasDiscoBall) {
        healthDelta += 3; // Retro Ganja-Disco-Kugel Joy bonus
      }

      // Absorb nutrients and water over time (decay stats)
      let waterReduction = 15;
      let newMoisture = Math.max(10, prev.moisture - waterReduction);
      
      let logsAdded: string[] = [];

      if (hasPhMeter) {
        logsAdded.push("🧪 CannaPH™ Digitales Steuergerät: Wurzelchemie optimal tariert (+4 Vitalität)!");
      }
      if (hasDiscoBall) {
        logsAdded.push("🪩 Retro Ganja-Disco-Kugel: Glitzerndes Farbspiel im Growtent (+3 Vitalität)!");
      }

      const currentLevelForBonus = getLevelFromXp(xp);
      if (currentLevelForBonus >= 3) {
        healthDelta += 2;
        logsAdded.push("🌿 Meister-Züchter-Bonus (Stufe 3+): +2 Vitalität regeneriert!");
      }

      // Equipment: Auto-Drip Irrigation
      if (hasDrip && newMoisture < 45) {
        newMoisture = 60;
        logsAdded.push("💧 AeroDrip-Pro Auto-Wasser: Substrat-Feuchtigkeit auf optimalen 60% stabilisiert!");
      }

      const decayFactor = hasSoilBoost ? 0.7 : 1.0; // Soil boost saves 30% nutrients
      let newN = Math.max(10, prev.nutrients.nitrogen - Math.round((prev.stage === 'vegetative' ? 14 : 7) * decayFactor));
      let newP = Math.max(10, prev.nutrients.phosphorus - Math.round((prev.stage === 'flowering' ? 14 : 6) * decayFactor));
      let newK = Math.max(10, prev.nutrients.potassium - Math.round((prev.stage === 'flowering' ? 12 : 7) * decayFactor));

      // New health bounds
      let newHealth = Math.min(100, Math.max(0, prev.health + healthDelta));

      // Advance growth percentage
      let newGrowth = prev.growthPercentage + progressAdded;
      let currentStage: GrowStage = prev.stage;

      // Handle plant death
      if (newHealth <= 0) {
        logsAdded.push(`💀 Oh nein! "${prev.name}" ist leider eingegangen. Zu wenig Pflege, falsches Licht oder extreme Dürre haben sie bezwungen...`);
        alert(`Deine Pflanze "${prev.name}" ist leider gestorben. Bitte versuche es mit einer neuen Anzucht!`);
        setGameState("lobby");
        return null;
      }

      // Growth Phase transitions
      if (newGrowth >= 100) {
        newGrowth = 0;
        if (currentStage === "seed") {
          currentStage = "seedling";
          logsAdded.push(`🌱 Juhu! Die Keimung ist geglückt! "${prev.name}" schaut aus der Erde.`);
          unlockAchievement("germinate");
        } else if (currentStage === "seedling") {
          currentStage = "vegetative";
          logsAdded.push(`🪴 Vegetative Phase erreicht! Knospen verzweigen sich. Jetzt braucht fette Sonnensegel Stickstoff (N).`);
        } else if (currentStage === "vegetative") {
          currentStage = "flowering";
          logsAdded.push(`🌸 Blütephase eingeleitet! Knospen entwickeln feine weiße Härchen. Jetzt Phosphat (P) und Kalium (K) erhöhen!`);
          if (newHealth >= 95) {
            unlockAchievement("perfect_care");
          }
        } else if (currentStage === "flowering") {
          currentStage = "harvested";
          logsAdded.push(`🏆 Reife vollendet! "${prev.name}" ist bereit für die Ernte!`);
          
          // Calculate final yields based on health history, LST modifier and strain factor
          const baseYield = prev.strainId === 'amnesia' ? 85 : prev.strainId === 'northern' ? 95 : prev.strainId === 'widow' ? 80 : 70;
          const trainingBonus = prev.hasLST ? 1.5 : 1.0;
          const healthFactor = newHealth / 100;
          
          const finalYield = Math.round(baseYield * trainingBonus * healthFactor);
          const basePotency = (prev.strainId === 'purple' ? 22 : prev.strainId === 'amnesia' ? 24 : prev.strainId === 'widow' ? 20 : 18);
          let finalPotency = Math.round(basePotency * healthFactor);
          if (hasUVBooster) {
            finalPotency = Math.min(35, Math.round(finalPotency * 1.25)); // UV Potency Boost +25%
            logsAdded.push("✨ MaryJane Trichom-Booster hat den Wirkstoffanteil verdichtet!");
          }

          // Level 4 Passive Bonus: Terpen-Guru potency booster (+15%)
          const currentLevelForPotency = getLevelFromXp(xp);
          if (currentLevelForPotency >= 4) {
            finalPotency = Math.min(35, Math.round(finalPotency * 1.15));
            logsAdded.push("🌿 Terpen-Guru-Zertifikatsbonus (Stufe 4+): +15% Wirkstoffstärke!");
          }
          
          unlockAchievement("first_harvest");
          setGameState("harvest");
          
          // Unified harvest rewards calculation (XP & GC)
          const harvestXpGained = 250 + finalYield + Math.round(finalPotency * 3.5);
          const harvestCoinsGained = 155 + finalYield;

          // Dispatch the rewards & trigger database stats increment in a single write
          setTimeout(() => {
            addRewards(harvestXpGained, harvestCoinsGained, `Erfolgreiche Ernte von "${prev.name}"`, {
              totalHarvests: (user?.totalHarvests || 0) + 1,
              totalYield: (user?.totalYield || 0) + finalYield,
              totalYieldDelta: finalYield,
              savedGame: null // Reset saved session game because plant lifecycle completed
            });
          }, 100);

          // Register the harvest record to Firestore for global public rankings / leaderboard
          const harvestId = "harvest-" + Math.random().toString(36).substring(2, 11);
          const fUserId = auth.currentUser?.uid || (user?.id || "guest");
          const fUserName = user?.nickname || localStorage.getItem("cannagotshi_guest_nickname") || "Gast-Gärtner";
          const fStrainName = AVAILABLE_STRAINS.find(s => s.id === prev.strainId)?.name || "Kush Hybrid";
          setDoc(doc(db, "harvests", harvestId), {
            id: harvestId,
            userId: fUserId,
            userName: fUserName,
            plantName: prev.name || "CannaBaby",
            strainId: prev.strainId,
            strainName: fStrainName,
            yieldGrams: finalYield,
            potencyPct: finalPotency,
            harvestedAt: serverTimestamp()
          }).catch((err) => {
            console.warn("Failed saving harvest to global ranking in Firestore:", err);
          });
          
          return {
            ...prev,
            stage: "harvested",
            growthPercentage: 100,
            health: newHealth,
            moisture: newMoisture,
            nutrients: { nitrogen: newN, phosphorus: newP, potassium: newK },
            harvestYieldGrams: finalYield,
            harvestPotencyPct: finalPotency,
            logs: [`🎉 Ernte erfolgreich eingefahren! Ertrag: ${finalYield}g Spitzenqualität mit ${finalPotency}% Wirkstoffgehalt.`, ...logsAdded, ...prev.logs]
          };
        }
      }

      // Daily condition prompts for daily logs
      if (newMoisture < 35) logsAdded.push(`⚠ Warnung: Die Erde von "${prev.name}" ist sehr trocken.`);
      if (newHealth < 40) logsAdded.push(`⚠ Achtung: Deiner canna°gotshi geht es psychisch/physisch nicht gut (${newHealth}%).`);

      return {
        ...prev,
        ageDays: newAge,
        stage: currentStage,
        growthPercentage: Math.min(100, Math.round(newGrowth)),
        health: newHealth,
        moisture: Math.round(newMoisture),
        nutrients: { nitrogen: Math.round(newN), phosphorus: Math.round(newP), potassium: Math.round(newK) },
        logs: [...logsAdded, `📅 Tag ${newAge}: Werte aktualisiert. Gesundheit: ${newHealth}%.`, ...prev.logs].slice(0, 30)
      };
    });
  };

  // Purchase premium equipment using earned GanjaCoins
  const handleBuyEquipment = async (itemId: string, cost: number, itemName: string) => {
    if (!plant) return;
    const isGrandMaster = getLevelFromXp(xp, streak) >= 5;
    const actualCost = isGrandMaster ? Math.round(cost * 0.8) : cost;
    
    if (coins < actualCost) {
      alert(`Mensch! Du hast nur ${coins} GC. Du brauchst ${actualCost} GC für "${itemName}".`);
      return;
    }

    // Deduct coins & update state
    const remainingCoins = Math.max(0, coins - actualCost);
    setCoins(remainingCoins);

    if (user) {
      try {
        const userRef = doc(db, "users", user.id);
        const updatedFields = { coins: remainingCoins };
        await setDoc(userRef, updatedFields, { merge: true });
        if (onUpdateUser) {
          onUpdateUser({
            ...user,
            ...updatedFields
          });
        }
      } catch (err) {
        console.warn("Failed updating coins on Firestore:", err);
      }
    } else {
      localStorage.setItem("cannagotshi_guest_coins", String(remainingCoins));
      window.dispatchEvent(new Event("cannagotshi_guest_stats_changed"));
    }

    // Modify plant state
    setPlant(prev => {
      if (!prev) return null;
      const equip = prev.boughtEquipment || [];
      if (equip.includes(itemId)) return prev;

      const updatedEquip = [...equip, itemId];
      const detailLogs = [
        `🛒 [PRO-EQUIPMENT] "${itemName}" wurde installiert!`,
        ...prev.logs
      ];

      return {
        ...prev,
        boughtEquipment: updatedEquip,
        logs: detailLogs.slice(0, 30)
      };
    });

    playRetroSound("level");
    addDbNotification(
      "🛠️ Equipment montiert!",
      `Du hast "${itemName}" für dein Growbox-Setup gekauft und aktiviert.`,
      "reward"
    );
  };

  // Water the plantaction
  const handleWater = () => {
    if (!plant) return;
    playRetroSound("water");
    const nextMoist = Math.min(100, plant.moisture + 30);
    addDbNotification("💧 Bewässerung durchgeführt", `Du hast "${plant.name}" gegossen! Feuchtigkeit liegt bei ${nextMoist}%.`, "task");
    
    // Advance tutorial step
    if (tutorialStep === 3) {
      setTutorialStep(4);
    }

    setPlant(prev => {
      if (!prev) return null;
      const newMoist = Math.min(100, prev.moisture + 30);
      return {
        ...prev,
        moisture: newMoist,
        totalCareCount: prev.totalCareCount + 1,
        logs: [`💧 Gegossen. Feuchtigkeit liegt jetzt bei ${newMoist}%`, ...prev.logs]
      };
    });
  };

  // Adjust lighting intensity slider
  const handleLightChange = (level: number) => {
    if (!plant) return;
    playRetroSound("light");

    // Advance tutorial step
    if (tutorialStep === 4) {
      setTutorialStep(5);
    }

    setPlant(prev => {
      if (!prev) return null;
      return {
        ...prev,
        lightLevel: level,
        logs: [`💡 LED-Lichtleistung eingestellt auf ${level}%`, ...prev.logs]
      };
    });
  };

  // Feeding actions (adds specific N-P-K balances to the grow soil)
  const handleFeed = (type: "veg" | "bloom" | "organ") => {
    if (!plant) return;
    playRetroSound("feed");
    const blendName = type === "veg" ? "N-Boost Wachstums-Dünger" : type === "bloom" ? "P-K Blütedünger" : "Bio-Kompost Allround-Mix";
    addDbNotification("🧪 Dünger verabreicht", `Dein canna°gotshi "${plant.name}" hat ${blendName} erhalten!`, "task");
    setPlant(prev => {
      if (!prev) return null;
      let { nitrogen, phosphorus, potassium } = prev.nutrients;
      let blendName = "";

      if (type === "veg") {
        nitrogen = Math.min(100, nitrogen + 40);
        phosphorus = Math.min(100, phosphorus + 10);
        potassium = Math.min(100, potassium + 15);
        blendName = "N-Boost Wachstums-Dünger (reich an Stickstoff)";
      } else if (type === "bloom") {
        nitrogen = Math.min(100, nitrogen + 5);
        phosphorus = Math.min(100, phosphorus + 45);
        potassium = Math.min(100, potassium + 35);
        blendName = "P-K Blütedünger (schwere Buds)";
      } else {
        nitrogen = Math.min(100, nitrogen + 20);
        phosphorus = Math.min(100, phosphorus + 20);
        potassium = Math.min(100, potassium + 20);
        blendName = "Bio-Kompost Allround-Mix";
      }

      return {
        ...prev,
        nutrients: { nitrogen, phosphorus, potassium },
        totalCareCount: prev.totalCareCount + 1,
        logs: [`🧪 Nährstoffe verabreicht: ${blendName}. N:${nitrogen} P:${phosphorus} K:${potassium}`, ...prev.logs]
      };
    });
  };

  // Low-stress training action (Available in veg growth only)
  const handleLST = () => {
    if (!plant || plant.stage !== "vegetative") return;
    playRetroSound("feed");
    addDbNotification("✂ Low-Stress-Training", `Du hast "${plant.name}" heruntergebunden (LST). Knospen erhalten ab sofort signifikant mehr Licht!`, "task");
    setPlant(prev => {
      if (!prev) return null;
      unlockAchievement("lst_master");
      return {
        ...prev,
        hasLST: true,
        logs: [`✂ Low-Stress-Training (LST) vollzogen! Zweige heruntergebunden zur besseren Lichtverteilung. Potenzial-Ertrag verdoppelt!`, ...prev.logs]
      };
    });
  };

  // Change musical background in grow room
  const handleMusicChange = (music: PlantState["activeMusic"]) => {
    if (!plant) return;
    playRetroSound("light");
    setPlant(prev => {
      if (!prev) return null;
      return {
        ...prev,
        activeMusic: music,
        logs: [`🎵 Soundbox auf Soundtyp "${music.toUpperCase()}" gestellt.`, ...prev.logs]
      };
    });
  };

  // Reset/Restart game parameters
  const handleReset = () => {
    playRetroSound("click");
    setGameState("lobby");
    setPlant(null);
    setPlantName("");
  };

  // AI Chat prompt trigger linking to the Gemini backend
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !plant) return;

    const userMessage: ChatMessage = {
      id: Math.random().toString(),
      role: "user",
      content: chatInput,
      timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMessage]);
    setChatInput("");
    setIsTyping(true);

    try {
      const response = await fetch("/api/gemini/coach", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: [...chatMessages, userMessage],
          plantState: plant,
          strain: AVAILABLE_STRAINS.find(s => s.id === plant.strainId)
        })
      });

      if (!response.ok) {
        throw new Error("Netzwerkfehler");
      }

      const data = await response.json();
      
      setChatMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "assistant",
          content: data.text,
          timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err: any) {
      console.error(err);
      setChatMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "assistant",
          content: "Yo Bro, meine Telepathie-Verbindung zu Ganja-Garry bricht gerade etwas ab. Achte einfach weiter auf deine Feuchtigkeit im Boden (Wässern) und halt das LED-Licht stabil! Ganja-Schwingung vorbei, peace! 🌱✌",
          timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  // Helper rendering of state-specific procedural graphic (dynamic SVG container)
  const renderPlantSVG = () => {
    if (!plant) return null;
    const isSad = plant.health < 45 || plant.moisture < 35 || plant.moisture > 85;
    const isSleeping = plant.lightLevel === 0;

    // SVG graphics parameters depending on growth
    const sizePct = plant.growthPercentage / 100;

    return (
      <div className="relative w-full h-full flex flex-col items-center justify-center p-2">
        {/* Style tag injects pristine performance animations */}
        <style>{`
          @keyframes cyberLaserScan {
            0% { transform: translateY(10px); opacity: 0; }
            5% { opacity: 0.7; }
            95% { opacity: 0.7; }
            100% { transform: translateY(175px); opacity: 0; }
          }
          .cyber-laser-beam {
            animation: cyberLaserScan 5s infinite ease-in-out;
          }

          @keyframes cyberSproutRise {
            0% { transform: scaleY(0.1) translateY(40px); opacity: 0.5; }
            100% { transform: scaleY(1) translateY(0); opacity: 1; }
          }
          .cyber-sprout-animation {
            animation: cyberSproutRise 2.5s cubic-bezier(0.175, 0.885, 0.32, 1.1) forwards;
            transform-origin: bottom center;
          }

          @keyframes retroGlitchShake {
            0%, 100% { transform: translate(0, 0) rotate(0deg); }
            25% { transform: translate(-1px, 0.5px) rotate(-1deg); }
            50% { transform: translate(1px, -1px) rotate(1.5deg); }
            75% { transform: translate(-0.5px, -0.5px) rotate(-0.5deg); }
          }
          .cyber-glitch-leaf {
            animation: retroGlitchShake 3.5s infinite steps(3);
          }

          @keyframes cyberSway {
            0%, 100% { transform: rotate(-2deg); }
            50% { transform: rotate(2deg); }
          }
          .cyber-sway-animation {
            animation: cyberSway 6s infinite ease-in-out;
            transform-origin: 100px 140px;
          }

          @keyframes crystalPulse {
            0%, 100% { opacity: 0.2; transform: scale(0.8); }
            50% { opacity: 1; transform: scale(1.4); }
          }
          .crystal-accent-one {
            animation: crystalPulse 2s infinite ease-in-out;
          }
          .crystal-accent-two {
            animation: crystalPulse 2.8s infinite ease-in-out 0.6s;
          }
          .crystal-accent-three {
            animation: crystalPulse 3.5s infinite ease-in-out 1.2s;
          }

          @keyframes neonFlow {
            0%, 100% { filter: drop-shadow(0 0 3px rgba(74,222,128,0.4)) drop-shadow(0 0 1px rgba(168,85,247,0.2)); }
            50% { filter: drop-shadow(0 0 12px rgba(168,85,247,0.8)) drop-shadow(0 0 4px rgba(74,222,128,0.6)); }
          }
          .bud-aurora {
            animation: neonFlow 4s infinite ease-in-out;
          }

          @keyframes targetRotate {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          .target-frame {
            animation: targetRotate 24s infinite linear;
            transform-origin: 100px 100px;
          }

          @keyframes steamRise {
            0% { transform: translateY(0) scaleX(0.8); opacity: 0; }
            10% { opacity: 0.5; }
            80% { opacity: 0.5; }
            100% { transform: translateY(-35px) scaleX(1.2); opacity: 0; }
          }
          .steam-line-1 {
            animation: steamRise 3.5s infinite ease-in-out;
            transform-origin: bottom center;
          }
          .steam-line-2 {
            animation: steamRise 4.2s infinite ease-in-out 1.2s;
            transform-origin: bottom center;
          }

          @keyframes signalPulse {
            0%, 100% { stroke-opacity: 0.2; }
            50% { stroke-opacity: 0.8; }
          }
          .signal-link {
            animation: signalPulse 2s infinite ease-in-out;
          }
        `}</style>

        {/* Floating Mini Cyber HUD Dashboard overlay inside visualizer box */}
        <div className="absolute top-3 left-4 right-4 flex justify-between items-center z-15 pointer-events-none font-mono text-[8.5px] text-[#4ade80]/70 uppercase tracking-widest bg-gray-950/40 px-2.5 py-1 rounded-sm border border-emerald-500/10">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse" />
            <span>SYS_SYS: LIVE</span>
          </div>
          <div>GRP: {Math.round(plant.growthPercentage)}%</div>
          <div>BIOS: v1.1</div>
        </div>

        {/* RENDER STAGES ON CANVAS */}
        {(() => {
          const isGoldPot = plant?.boughtEquipment?.includes("gold_pot");
          const hasDiscoBall = plant?.boughtEquipment?.includes("disco_ball");
          switch (plant.stage) {
            case "seed":
              return (
                <svg viewBox="0 0 200 200" className="w-full h-full max-h-[300px] relative z-10">
                  <defs>
                    <pattern id="cyber-grid-seed" width="16" height="16" patternUnits="userSpaceOnUse">
                      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#10b981" strokeWidth="0.5" opacity="0.12" />
                    </pattern>
                    <linearGradient id="gold-glow-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f59e0b" />
                      <stop offset="35%" stopColor="#fbbf24" />
                      <stop offset="70%" stopColor="#d97706" />
                      <stop offset="100%" stopColor="#78350f" />
                    </linearGradient>
                    <radialGradient id="disco-grad" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="40%" stopColor="#cbd5e0" />
                      <stop offset="85%" stopColor="#94a3b8" />
                      <stop offset="100%" stopColor="#1e293b" />
                    </radialGradient>
                  </defs>
                  
                  {/* Cyber Grid pattern */}
                  <rect width="200" height="200" fill="url(#cyber-grid-seed)" pointerEvents="none" />

                  {/* Corner Targets */}
                  <path d="M 15 15 L 25 15 M 15 15 L 15 25" stroke="#10b981" strokeWidth="1.5" opacity="0.4" fill="none" />
                  <path d="M 185 15 L 175 15 M 185 15 L 185 25" stroke="#10b981" strokeWidth="1.5" opacity="0.4" fill="none" />
                  <path d="M 15 185 L 25 185 M 15 185 L 15 175" stroke="#10b981" strokeWidth="1.5" opacity="0.4" fill="none" />
                  <path d="M 185 185 L 175 185 M 185 185 L 185 175" stroke="#10b981" strokeWidth="1.5" opacity="0.4" fill="none" />

                  {/* Diagnostic Ring targeting seed */}
                  <circle cx="100" cy="138" r="16" stroke="#22c55e" strokeWidth="1" strokeDasharray="4,6" opacity="0.3" className="target-frame" />

                  {/* Disco Ball hanging ceiling light */}
                  {hasDiscoBall && (
                    <g className="animate-pulse">
                      <line x1="100" y1="0" x2="100" y2="25" stroke="#718096" strokeWidth="1" />
                      <circle cx="100" cy="30" r="7" fill="url(#disco-grad)" stroke="#cbd5e0" strokeWidth="0.5" />
                      <line x1="91" y1="30" x2="85" y2="30" stroke="#f472b6" strokeWidth="0.5" opacity="0.6" />
                      <line x1="109" y1="30" x2="115" y2="30" stroke="#60a5fa" strokeWidth="0.5" opacity="0.6" />
                    </g>
                  )}

                  {/* Soft, pot */}
                  <path d="M 50 140 L 60 190 L 140 190 L 150 140 Z" fill={isGoldPot ? "url(#gold-glow-grad)" : "#2d3748"} stroke={isGoldPot ? "#fbbf24" : "#4a5568"} strokeWidth="3" />
                  <ellipse cx="100" cy="140" rx="50" ry="10" fill={isGoldPot ? "#1e1b4b" : "#1a202c"} />
                  <ellipse cx="100" cy="140" rx="46" ry="8" fill="#4a3728" /> {/* Soil */}
                  
                  {/* The seed lying in the earth */}
                  <ellipse cx="100" cy="138" rx="6" ry="4" fill="#a0aec0" transform="rotate(15 100 138)" className="cyber-glitch-leaf" />
                  
                  {/* Holographic Laser Scanner Beam */}
                  <g className="cyber-laser-beam">
                    <line x1="20" y1="0" x2="180" y2="0" stroke="#22c55e" strokeWidth="1.5" opacity="0.8" />
                    <line x1="20" y1="0" x2="180" y2="0" stroke="#86efac" strokeWidth="3.5" opacity="0.3" />
                  </g>

                  {/* Magic sparkles indicating virtual life */}
                  <motion.circle 
                    cx="100" 
                    cy="125" 
                    r="2" 
                    fill="#9eff4f"
                    animate={{ y: [0, -10, 0], opacity: [0, 1, 0] }}
                    transition={{ repeat: Infinity, duration: 1.8 }}
                  />
                  
                  <text x="100" y="35" fill="#4ade80" opacity="0.4" fontSize="6.5" textAnchor="middle" fontWeight="bold" letterSpacing="1">GENESIS_INIT // READY</text>
                </svg>
              );
            case "seedling":
              return (
                <svg viewBox="0 0 200 200" className="w-full h-full max-h-[300px] relative z-10">
                  <defs>
                    <pattern id="cyber-grid-seedling" width="16" height="16" patternUnits="userSpaceOnUse">
                      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#10b981" strokeWidth="0.5" opacity="0.12" />
                    </pattern>
                  </defs>
                  
                  {/* Cyber Grid pattern */}
                  <rect width="200" height="200" fill="url(#cyber-grid-seedling)" pointerEvents="none" />

                  {/* Target Crosshair */}
                  <line x1="100" y1="50" x2="100" y2="70" stroke="#10b981" strokeWidth="0.5" opacity="0.3" />
                  <line x1="100" y1="130" x2="100" y2="150" stroke="#10b981" strokeWidth="0.5" opacity="0.3" />

                  {/* Disco Ball hanging ceiling light */}
                  {hasDiscoBall && (
                    <g className="animate-pulse">
                      <line x1="100" y1="0" x2="100" y2="25" stroke="#718096" strokeWidth="1" />
                      <circle cx="100" cy="30" r="7" fill="url(#disco-grad)" stroke="#cbd5e0" strokeWidth="0.5" />
                      <line x1="91" y1="30" x2="85" y2="30" stroke="#f472b6" strokeWidth="0.5" opacity="0.6" />
                      <line x1="109" y1="30" x2="115" y2="30" stroke="#60a5fa" strokeWidth="0.5" opacity="0.6" />
                    </g>
                  )}
                  
                  {/* Pot */}
                  <path d="M 50 140 L 60 190 L 140 190 L 150 140 Z" fill={isGoldPot ? "url(#gold-glow-grad)" : "#2d3748"} stroke={isGoldPot ? "#fbbf24" : "#4a5568"} strokeWidth="3" />
                  <ellipse cx="100" cy="140" rx="50" ry="10" fill={isGoldPot ? "#1e1b4b" : "#1a202c"} />
                  <ellipse cx="100" cy="140" rx="46" ry="8" fill="#4a3728" />

                  {/* Animated sprout rising inside a g tag */}
                  <g className="cyber-sprout-animation">
                    {/* Tiny sprout stem */}
                    <path d="M 100 140 Q 98 115 100 100" fill="none" stroke="#76e828" strokeWidth="4" strokeLinecap="round" />
                    
                    {/* Adorable sprout leaves with retro glitch shake */}
                    <g className="cyber-glitch-leaf">
                      {/* Left page leaf */}
                      <path d="M 100 100 Q 85 90 85 100 Q 85 110 100 100 Z" fill="#9eff4f" />
                      {/* Right page leaf */}
                      <path d="M 100 100 Q 115 90 115 100 Q 115 110 100 100 Z" fill="#9eff4f" />
                    </g>

                    {/* Small blinking seedling eyes */}
                    <circle cx="95" cy="115" r="1.5" fill="#1a202c" />
                    <circle cx="105" cy="115" r="1.5" fill="#1a202c" />
                  </g>

                  {/* Laser Scan line Sweep */}
                  <g className="cyber-laser-beam">
                    <line x1="20" y1="0" x2="180" y2="0" stroke="#22c55e" strokeWidth="1" opacity="0.6" />
                  </g>

                  {/* HUD Diagnostics */}
                  <text x="35" y="115" fill="#86efac" opacity="0.5" fontSize="6" fontWeight="black">H2O : OK</text>
                  <text x="145" y="115" fill="#86efac" opacity="0.5" fontSize="6" fontWeight="black">TMP : 26C</text>
                </svg>
              );
            case "vegetative":
              return (
                <svg viewBox="0 0 200 200" className="w-full h-full max-h-[300px] relative z-10">
                  <defs>
                    <pattern id="cyber-grid-veg" width="16" height="16" patternUnits="userSpaceOnUse">
                      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#10b981" strokeWidth="0.5" opacity="0.12" />
                    </pattern>
                  </defs>
                  
                  {/* Cyber Grid pattern */}
                  <rect width="200" height="200" fill="url(#cyber-grid-veg)" pointerEvents="none" />

                  {/* Disco Ball hanging ceiling light */}
                  {hasDiscoBall && (
                    <g className="animate-pulse">
                      <line x1="100" y1="0" x2="100" y2="25" stroke="#718096" strokeWidth="1" />
                      <circle cx="100" cy="30" r="7" fill="url(#disco-grad)" stroke="#cbd5e0" strokeWidth="0.5" />
                      <line x1="91" y1="30" x2="85" y2="30" stroke="#f472b6" strokeWidth="0.5" opacity="0.6" />
                      <line x1="109" y1="30" x2="115" y2="30" stroke="#60a5fa" strokeWidth="0.5" opacity="0.6" />
                    </g>
                  )}
                  
                  {/* Pot */}
                  <path d="M 50 140 L 60 190 L 140 190 L 150 140 Z" fill={isGoldPot ? "url(#gold-glow-grad)" : "#2d3748"} stroke={isGoldPot ? "#fbbf24" : "#4a5568"} strokeWidth="3" />
                  <ellipse cx="100" cy="140" rx="50" ry="10" fill={isGoldPot ? "#1e1b4b" : "#1a202c"} />
                  <ellipse cx="100" cy="140" rx="46" ry="8" fill="#4a3728" />

                  {/* Swaying group representing fan wind waves in grow tent */}
                  <g className="cyber-sway-animation">
                    {/* Main stem growing progressively taller based on progress */}
                    {/* Using cubic bezier to allow swaying animations */}
                    <motion.path 
                      d={`M 100 140 Q ${96 + Math.sin(Date.now() / 800) * 2} 110 100 ${90 - (sizePct * 35)}`} 
                      fill="none" 
                      stroke="#58c114" 
                      strokeWidth="6" 
                      strokeLinecap="round" 
                    />

                    {/* Branches scaling out based on growth percentage */}
                    {sizePct > 0.1 && (
                      <g className="cyber-glitch-leaf">
                        {/* Left Branch */}
                        <path d={`M 100 ${120 - (sizePct * 10)} Q 80 110 70 ${110 - (sizePct * 5)}`} fill="none" stroke="#58c114" strokeWidth="4" strokeLinecap="round" />
                        {/* Left Leaf Structure */}
                        <path d={`M 70 ${110 - (sizePct * 5)} Q 55 95 60 ${115 - (sizePct * 5)} Z`} fill="#3ba80a" />
                      </g>
                    )}

                    {sizePct > 0.4 && (
                      <g className="cyber-glitch-leaf" style={{ animationDelay: "1s" }}>
                        {/* Right Branch */}
                        <path d={`M 100 ${110 - (sizePct * 12)} Q 120 98 130 ${96 - (sizePct * 5)}`} fill="none" stroke="#58c114" strokeWidth="4" strokeLinecap="round" />
                        {/* Right Leaf Structure */}
                        <path d={`M 130 ${96 - (sizePct * 5)} Q 145 80 140 ${101 - (sizePct * 5)} Z`} fill="#3ba80a" />
                      </g>
                    )}

                    {/* Head Fan leaves resembling virtual cannabis shape */}
                    <g 
                      transform={`translate(100, ${90 - (sizePct * 35)}) scale(${0.5 + sizePct * 0.7})`} 
                      className="cyber-glitch-leaf"
                      style={{ transformOrigin: "center center", animationDelay: "0.5s" }}
                    >
                      <path d="M 0 0 Q -25 -25 -5 -40 Q 5 -40 0 0 Z" fill="#9eff4f" /> {/* Center */}
                      <path d="M 0 0 Q -38 -8 -30 -25 Q -15 -28 0 0 Z" fill="#76e828" /> {/* Diagonal left */}
                      <path d="M 0 0 Q 38 -8 30 -25 Q 15 -28 0 0 Z" fill="#76e828" /> {/* Diagonal right */}
                      <path d="M 0 0 Q -40 10 -45 0 Q -25 -10 0 0 Z" fill="#58c114" /> {/* Horizontal left */}
                      <path d="M 0 0 Q 40 10 45 0 Q 25 -10 0 0 Z" fill="#58c114" /> {/* Horizontal right */}
                    </g>

                    {/* Face on the center stem */}
                    <g transform={`translate(100, ${112 - (sizePct * 15)})`}>
                      {isSleeping ? (
                        // Sleeping eyes
                        <>
                          <path d="M -8 -2 Q -5 1 -2 -2" fill="none" stroke="#cbd5e0" strokeWidth="2" strokeLinecap="round" />
                          <path d="M 2 -2 Q 5 1 8 -2" fill="none" stroke="#cbd5e0" strokeWidth="2" strokeLinecap="round" />
                          <path d="M -2 4 Q 0 6 2 4" fill="none" stroke="#f6ad55" strokeWidth="1.5" />
                        </>
                      ) : isSad ? (
                        // Unhappy stressed eyes
                        <>
                          <path d="M-8 -4 L-2 -1" stroke="#cbd5e0" strokeWidth="2" />
                          <path d="M8 -4 L2 -1" stroke="#cbd5e0" strokeWidth="2" />
                          <circle cx="-5" cy="0" r="2.5" fill="#fff" />
                          <circle cx="5" cy="0" r="2.5" fill="#fff" />
                          <circle cx="-5" cy="0" r="1" fill="#000" />
                          <circle cx="5" cy="0" r="1" fill="#000" />
                          <path d="M -4 6 Q 0 2 4 6" fill="none" stroke="#fc8181" strokeWidth="2" />
                        </>
                      ) : (
                        // Beautiful happy Tamagotchi eyes
                        <>
                          <circle cx="-7" cy="-2" r="3" fill="#cbd5e0" />
                          <circle cx="7" cy="-2" r="3" fill="#cbd5e0" />
                          <circle cx="-6.5" cy="-2.5" r="1.3" fill="#020202" />
                          <circle cx="7.5" cy="-2.5" r="1.3" fill="#020202" />
                          <circle cx="-7.8" cy="-3.5" r="0.8" fill="#fff" />
                          <circle cx="6.2" cy="-3.5" r="0.8" fill="#fff" />
                          <path d="M -3 3 Q 0 7 3 3" fill="none" stroke="#68d391" strokeWidth="2" strokeLinecap="round" />
                        </>
                      )}
                    </g>

                    {/* Low-Stress Training (LST) Tension visual wire tie down! */}
                    {plant.hasLST && (
                      <g>
                        {/* Interactive tension rope connecting branch to pot rim */}
                        <line x1="80" y1="110" x2="54" y2="142" stroke="#a855f7" strokeWidth="1.5" strokeDasharray="3,3" className="signal-link" />
                        <circle cx="80" cy="110" r="2.5" fill="#a855f7" />
                        <circle cx="54" cy="142" r="2.5" fill="#a855f7" />
                        <text x="44" y="132" fill="#d8b4fe" fontSize="5" fontWeight="bold" transform="rotate(-30 44 132)">LST +50%</text>
                      </g>
                    )}
                  </g>

                  {/* Laser Scan Line Sweep */}
                  <g className="cyber-laser-beam">
                    <line x1="20" y1="0" x2="180" y2="0" stroke="#22c55e" strokeWidth="1" opacity="0.5" />
                  </g>

                  {/* Target Crosshair marker */}
                  <circle cx="100" cy={`105`} r="48" stroke="#10b981" strokeWidth="0.5" strokeDasharray="2,8" opacity="0.25" />
                </svg>
              );
            case "flowering":
              return (
                <svg viewBox="0 0 200 200" className="w-full h-full max-h-[300px] relative z-10">
                  <defs>
                    <pattern id="cyber-grid-flower" width="16" height="16" patternUnits="userSpaceOnUse">
                      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#10b981" strokeWidth="0.5" opacity="0.12" />
                    </pattern>
                  </defs>
                  
                  {/* Cyber Grid pattern */}
                  <rect width="200" height="200" fill="url(#cyber-grid-flower)" pointerEvents="none" />

                  {/* Disco Ball hanging ceiling light */}
                  {hasDiscoBall && (
                    <g className="animate-pulse">
                      <line x1="100" y1="0" x2="100" y2="25" stroke="#718096" strokeWidth="1" />
                      <circle cx="100" cy="30" r="7" fill="url(#disco-grad)" stroke="#cbd5e0" strokeWidth="0.5" />
                      <line x1="91" y1="30" x2="85" y2="30" stroke="#f472b6" strokeWidth="0.5" opacity="0.6" />
                      <line x1="109" y1="30" x2="115" y2="30" stroke="#60a5fa" strokeWidth="0.5" opacity="0.6" />
                    </g>
                  )}
                  
                  {/* Pot */}
                  <path d="M 50 140 L 60 190 L 140 190 L 150 140 Z" fill={isGoldPot ? "url(#gold-glow-grad)" : "#2d3748"} stroke={isGoldPot ? "#fbbf24" : "#4a5568"} strokeWidth="3" />
                  <ellipse cx="100" cy="140" rx="50" ry="10" fill={isGoldPot ? "#1e1b4b" : "#1a202c"} />
                  <ellipse cx="100" cy="140" rx="46" ry="8" fill="#4a3728" />

                  {/* Animated groups */}
                  <g className="cyber-sway-animation">
                    {/* Rigid thick stems for flowering stage */}
                    <path d="M 100 140 Q 94 100 100 55" fill="none" stroke="#58c114" strokeWidth="7" strokeLinecap="round" />
                    {/* Large side branch left */}
                    <path d="M 100 110 Q 75 95 60 75" fill="none" stroke="#58c114" strokeWidth="4" strokeLinecap="round" />
                    <path d="M 60 75 Q 45 60 50 80 Z" fill="#3ba80a" />
                    
                    {/* Right side branch */}
                    <path d="M 100 95 Q 125 80 135 65" fill="none" stroke="#58c114" strokeWidth="4" strokeLinecap="round" />
                    <path d="M 135 65 Q 150 50 140 70 Z" fill="#3ba80a" />

                    {/* Glowing dense resinous Buds (Cannabis Flowers) with pulsing synthwave neon-aurora */}
                    {/* Main Bud on Top */}
                    <g transform="translate(100, 50)" className="bud-aurora">
                      <motion.ellipse 
                        cx="0" 
                        cy="0" 
                        rx="18" 
                        ry="22" 
                        fill="#48bb78" 
                        stroke="#68d391" 
                        strokeWidth="2"
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ repeat: Infinity, duration: 2.5 }}
                      />
                      {/* THC Crystals / Pistols (orange hairs) */}
                      <circle cx="-10" cy="-5" r="1.5" fill="#f6ad55" />
                      <circle cx="8" cy="-10" r="1.5" fill="#ed8936" />
                      <circle cx="-6" cy="12" r="2" fill="#ed64a6" />
                      <circle cx="10" cy="5" r="1.5" fill="#f6ad55" />

                      {/* Sparkling frosty crystal accents */}
                      <circle cx="0" cy="-14" r="2.2" fill="#fff" opacity="0.9" className="crystal-accent-one" /> 
                      <circle cx="-4" cy="5" r="1.5" fill="#fff" opacity="0.8" className="crystal-accent-two" />
                      <circle cx="5" cy="-2" r="1.8" fill="#fff" opacity="0.85" className="crystal-accent-three" />
                    </g>

                    {/* Bud Left Side */}
                    <g transform="translate(62, 77) scale(0.85)" className="bud-aurora">
                      <ellipse cx="0" cy="0" rx="14" ry="18" fill="#38a169" />
                      <circle cx="-5" cy="-4" r="1" fill="#f6ad55" />
                      <circle cx="5" cy="5" r="1.5" fill="#ed8936" />
                      <circle cx="0" cy="-10" r="1" fill="#fff" opacity="0.8" className="crystal-accent-two" />
                    </g>

                    {/* Bud Right Side */}
                    <g transform="translate(133, 67) scale(0.8)" className="bud-aurora">
                      <ellipse cx="0" cy="0" rx="14" ry="18" fill="#38a169" />
                      <circle cx="-3" cy="4" r="1" fill="#f6ad55" />
                      <circle cx="3" cy="-5" r="1.2" fill="#ed8936" />
                      <circle cx="-2" cy="-9" r="1" fill="#fff" opacity="0.8" className="crystal-accent-one" />
                    </g>

                    {/* Joyful flowering plant face */}
                    <g transform="translate(100, 85)">
                      <circle cx="-6" cy="-2" r="3" fill="#cbd5e0" />
                      <circle cx="6" cy="-2" r="3" fill="#cbd5e0" />
                      <circle cx="-5.5" cy="-2.5" r="1.2" fill="#000" />
                      <circle cx="6.5" cy="-2.5" r="1.2" fill="#000" />
                      {/* Cute blushing cheeks */}
                      <circle cx="-11" cy="2" r="3.5" fill="#f687b3" opacity="0.8" />
                      <circle cx="11" cy="2" r="3.5" fill="#f687b3" opacity="0.8" />
                      <path d="M -3 3 Q 0 8 3 3" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                    </g>

                    {/* Micro Steam Resin Vapor lines rising upwards */}
                    <g opacity="0.35">
                      <path d="M 98 24 Q 96 14 100 4" fill="none" stroke="#a855f7" strokeWidth="1" strokeLinecap="round" className="steam-line-1" />
                      <path d="M 128 40 Q 126 30 130 20" fill="none" stroke="#a855f7" strokeWidth="1" strokeLinecap="round" className="steam-line-2" />
                    </g>

                    {/* LST active support if applied */}
                    {plant.hasLST && (
                      <g>
                        <line x1="60" y1="75" x2="54" y2="142" stroke="#a855f7" strokeWidth="1.5" strokeDasharray="3,3" className="signal-link" />
                        <circle cx="60" cy="75" r="2.5" fill="#a855f7" />
                        <circle cx="54" cy="142" r="2.5" fill="#a855f7" />
                      </g>
                    )}
                  </g>

                  {/* Laser Scan line Sweep */}
                  <g className="cyber-laser-beam">
                    <line x1="20" y1="0" x2="180" y2="0" stroke="#a855f7" strokeWidth="1.5" opacity="0.5" />
                  </g>
                </svg>
              );
            case "harvested":
              return (
                <svg viewBox="0 0 200 200" className="w-full h-full max-h-[300px] relative z-10">
                  <defs>
                    <pattern id="cyber-grid-harvest" width="16" height="16" patternUnits="userSpaceOnUse">
                      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#10b981" strokeWidth="0.5" opacity="0.08" />
                    </pattern>
                  </defs>
                  
                  {/* Cyber Grid pattern */}
                  <rect width="200" height="200" fill="url(#cyber-grid-harvest)" pointerEvents="none" />

                  {/* Drying Line */}
                  <line x1="10" y1="50" x2="190" y2="50" stroke="#718096" strokeWidth="3" strokeDasharray="5,5" />
                  <line x1="15" y1="45" x2="15" y2="150" stroke="#4a5568" strokeWidth="3" />
                  <line x1="185" y1="45" x2="185" y2="150" stroke="#4a5568" strokeWidth="3" />

                  {/* Hanging dry branches upside down */}
                  <g transform="translate(60, 50)" className="cyber-glitch-leaf">
                    <line x1="0" y1="0" x2="0" y2="12" stroke="#718096" strokeWidth="2" />
                    <ellipse cx="0" cy="35" rx="14" ry="20" fill="#2d3748" stroke="#4a5568" strokeWidth="1.5" />
                    <text x="-12" y="70" fill="#a0aec0" fontSize="8" fontWeight="bold">Drying</text>
                  </g>

                  <g transform="translate(140, 50)" className="cyber-glitch-leaf" style={{ animationDelay: "1s" }}>
                    <line x1="0" y1="0" x2="0" y2="12" stroke="#718096" strokeWidth="2" />
                    <ellipse cx="0" cy="35" rx="12" ry="18" fill="#2d3748" stroke="#4a5568" strokeWidth="1.5" />
                    <text x="-10" y="70" fill="#a0aec0" fontSize="8" fontWeight="bold">Curing</text>
                  </g>

                  {/* Legendary cured glass jar at the bottom */}
                  <g transform="translate(100, 140) scale(1.1)" className="bud-aurora">
                    {/* Jar frame */}
                    <rect x="-18" y="-15" width="36" height="42" rx="4" fill="none" stroke="#cbd5e0" strokeWidth="2" />
                    <rect x="-14" y="-22" width="28" height="7" fill="#e2e8f0" stroke="#cbd5e0" strokeWidth="1.5" />
                    {/* Weed inside */}
                    <circle cx="-6" cy="5" r="8" fill="#48bb78" />
                    <circle cx="6" cy="12" r="7" fill="#38a169" />
                    <circle cx="0" cy="1" r="7.5" fill="#9eff4f" />
                    {/* Ganja Tag */}
                    <rect x="-10" y="-8" width="20" height="8" rx="1" fill="#fff" />
                    <text x="-7" y="-2" fill="#2d3748" fontSize="5" fontWeight="bold">Gotshi</text>
                  </g>
                </svg>
              );
            default:
              return null;
          }
        })()}
      </div>
    );
  };

  return (
    <div id="canna-gotshi-simulator" className="w-full max-w-4xl mx-auto bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden my-12">
      {/* Game Header Area */}
      <div className="bg-gray-950 p-6 flex flex-col sm:flex-row justify-between items-center border-b border-gray-800 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-lime-500/10 rounded-xl text-lime-400">
            <Sprout className="w-8 h-8 animate-pulse" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-1.5">
              canna°gotshi <span className="text-lime-400 font-black">PLAY</span>
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-xs text-gray-400 font-mono">Die Growroom-Simulation</p>
              {user && (
                <span className="inline-flex items-center gap-1.5 text-[9px] font-mono px-2 py-0.5 rounded bg-gray-900 border border-gray-800 text-gray-400">
                  {saveStatus === "saving" && (
                    <>
                      <div className="w-2 h-2 border border-lime-400 border-t-transparent rounded-full animate-spin animate-spin-slow" />
                      <span className="text-lime-400">Autosave...</span>
                    </>
                  )}
                  {saveStatus === "success" && (
                    <>
                      <Cloud className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400 font-bold">Cloud gesichert</span>
                    </>
                  )}
                  {saveStatus === "error" && (
                    <>
                      <Cloud className="w-3 h-3 text-red-400" />
                      <span className="text-red-400 font-bold">Sicherungsfehler</span>
                    </>
                  )}
                  {saveStatus === "idle" && (
                    <>
                      <Cloud className="w-3 h-3 text-lime-400/70" />
                      <span>Cloud-aktiv</span>
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Audio control + state toggle */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              const nextVal = !isAudioEnabled;
              setIsAudioEnabled(nextVal);
              if (user) {
                const userRef = doc(db, "users", user.id);
                setDoc(userRef, {
                  preferences: {
                    isAudioEnabled: nextVal
                  }
                }, { merge: true }).catch(err => {
                  console.error("Error saving sound preference:", err);
                });
              } else {
                localStorage.setItem("cannagotshi_guest_audio_enabled", String(nextVal));
              }
            }}
            className={`p-2.5 rounded-lg border transition-all ${isAudioEnabled ? 'bg-lime-500/20 text-lime-400 border-lime-500/30' : 'bg-gray-900 text-gray-500 border-gray-800'}`}
            title={isAudioEnabled ? "Sound stummschalten" : "Sound aktivieren"}
          >
            {isAudioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>

          {/* Ambient nature controller */}
          <button 
            onClick={() => {
              const nextVal = !isAmbientEnabled;
              setIsAmbientEnabled(nextVal);
              playSfx("ambient_toggle");
              if (user) {
                const userRef = doc(db, "users", user.id);
                setDoc(userRef, {
                  preferences: {
                    isAmbientEnabled: nextVal
                  }
                }, { merge: true }).catch(err => {
                  console.error("Error saving ambient preference:", err);
                });
              } else {
                localStorage.setItem("cannagotshi_guest_ambient_enabled", String(nextVal));
              }
            }}
            className={`p-2.5 rounded-lg border transition-all ${isAmbientEnabled && isAudioEnabled ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-gray-900 text-gray-500 border-gray-800'} ${!isAudioEnabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            title={isAmbientEnabled ? "Atmosphäre stummschalten" : "Atmosphäre aktivieren"}
            disabled={!isAudioEnabled}
          >
            {isAmbientEnabled && isAudioEnabled ? <Sparkles className="w-5 h-5 animate-pulse" /> : <Wind className="w-5 h-5" />}
          </button>
          
          <button 
            onClick={() => {
              playRetroSound("level");
              setTutorialStep(0);
              setGameState("lobby");
              const northernStrain = AVAILABLE_STRAINS.find(s => s.id === 'northern') || AVAILABLE_STRAINS[0];
              setSelectedStrain(northernStrain);
              setPlantName("Northern Legend");
            }}
            className={`px-3 py-2 border text-[11px] sm:text-xs rounded-lg transition-all flex items-center gap-1.5 font-bold cursor-pointer ${tutorialStep !== null ? 'bg-lime-500/20 border-lime-400 text-lime-400 animate-pulse' : 'bg-gray-900 hover:bg-gray-800 border-gray-805 text-gray-300 hover:text-white'}`}
            title="Samen keimen lassen, Giessen, Dimmen & Wachstumstutorial starten"
          >
            <GraduationCap className="w-4 h-4" /> {tutorialStep !== null ? 'Tutorial läuft...' : 'Tutorial 🎓'}
          </button>

          {/* Firebase Console trigger button */}
          <button 
            onClick={() => { playRetroSound("click"); setShowFirebaseConsole(true); }}
            className="p-2.5 rounded-lg border bg-amber-500/10 hover:bg-amber-600/20 text-amber-500 hover:text-amber-400 border-amber-500/30 transition-all flex items-center gap-1.5 font-black text-[11px] sm:text-xs cursor-pointer shrink-0"
            title="Schnittstellen und Firestore live in-app Console öffnen"
          >
            <Database className="w-4 h-4 text-[#f57c00] shrink-0" /> Firebase 🎛️
          </button>

          {plant && (
            <button 
              onClick={handleReset}
              className="px-4 py-2 bg-gray-900 hover:bg-gray-800 border border-gray-800 text-gray-300 rounded-lg text-sm transition-all flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* ----------------- LOBBY / SEED CHOICE STATE ----------------- */}
      {gameState === "lobby" && (
        <div className="p-8 max-w-2xl mx-auto text-center">
          
          {/* Saved Game Restoration Portal */}
          {savedInstance && savedInstance.plant && loadPromptOpen && (
            <div className="bg-gradient-to-r from-lime-950/20 via-gray-950 to-emerald-950/20 border border-lime-500/30 p-5 rounded-2xl mb-8 text-left space-y-4 shadow-xl">
              <div className="flex items-center gap-1.5 text-lime-400 font-mono text-[10px] font-extrabold uppercase tracking-wider">
                <Bookmark className="w-3.5 h-3.5 animate-bounce text-lime-400" /> Cloud-Speicherstand geladen!
              </div>
              <div className="flex items-start justify-between gap-4 flex-col sm:flex-row">
                <div>
                  <h5 className="text-white text-base font-black">"{savedInstance.plant.name}" reaktivieren?</h5>
                  <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                    Sorte: <strong className="text-gray-200">{AVAILABLE_STRAINS.find(s => s.id === savedInstance.plant?.strainId)?.name || "Kush Hybrid"}</strong> | Tag <b className="text-gray-100">{savedInstance.plant.ageDays}</b> | Lebensphase: <b className="text-lime-400 uppercase font-mono">{savedInstance.plant.stage}</b>
                  </p>
                </div>
                
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (savedInstance.plant) {
                        setPlant(savedInstance.plant);
                      }
                      if (savedInstance.achievements) {
                        setAchievements(savedInstance.achievements);
                      }
                      setGameState("growing");
                      setLoadPromptOpen(false);
                      playRetroSound("click");
                      setChatMessages([
                        {
                          id: "restore-msg",
                          role: "assistant",
                          content: `Yo! Dein Zelt wurde perfekt geladen! Deine schöne canna°gotshi Sorte namens **"${savedInstance.plant?.name}"** steht bereit. Aktuell befinden wir uns an Tag **${savedInstance.plant?.ageDays}**. Lass uns direkt weitermachen, Bro!`,
                          timestamp: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
                        }
                      ]);
                    }}
                    className="px-4 py-2 bg-lime-400 hover:bg-lime-300 text-black text-[11px] font-black rounded-lg transition-all cursor-pointer shadow-md shadow-lime-500/10"
                  >
                    Fortsetzen 🌱
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoadPromptOpen(false)}
                    className="px-3 py-2 bg-gray-900 hover:bg-gray-850 border border-gray-800 text-gray-400 text-[11px] font-bold rounded-lg transition-all cursor-pointer"
                  >
                    Ignorieren
                  </button>
                </div>
              </div>
            </div>
          )}

          <h4 className="text-2xl font-bold text-white mb-2">Pflanze deinen ersten Samen!</h4>
          <p className="text-gray-400 text-sm mb-6">
            Such dir eine legendäre Genetik aus, gib ihr einen liebevollen Kosenamen und starte den Lebenszyklus deiner canna°gotshi Legende.
          </p>

          <form onSubmit={handleStartGame} className="space-y-6 text-left">
            {/* Strain selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {AVAILABLE_STRAINS.map((st) => {
                const reqLevel = REQ_LEVELS[st.id] || 1;
                const isLvlLocked = getLevelFromXp(xp, streak) < reqLevel;
                const isUnlocked = unlockedStrains.includes(st.id);
                const isLocked = isLvlLocked && !isUnlocked;
                const canUnlockEarly = UNLOCK_COSTS[st.id] !== undefined;

                return (
                  <div 
                    key={st.id}
                    onClick={() => {
                      if (isLocked) return;
                      setSelectedStrain(st);
                    }}
                    className={`p-4 rounded-xl border relative transition-all ${
                      isLocked 
                        ? 'bg-gray-950/40 border-gray-900 opacity-70 cursor-default' 
                        : selectedStrain.id === st.id 
                          ? 'bg-lime-500/10 border-lime-400/80 shadow-lg shadow-lime-950/20 cursor-pointer' 
                          : 'bg-gray-950/60 border-gray-800 hover:border-gray-700 cursor-pointer'
                    } ${st.id === 'northern' && tutorialStep === 0 ? 'ring-4 ring-lime-400 animate-pulse bg-lime-950/30 font-black' : ''}`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-white font-bold text-sm block flex items-center gap-1.5">
                        {st.name} {isLocked && <span className="text-[10px] text-purple-400 font-mono font-bold bg-purple-500/10 px-1.5 py-0.5 rounded">🔒 Level {reqLevel}</span>}
                      </span>
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${st.type === 'Sativa' ? 'bg-amber-500/10 text-amber-400' : 'bg-indigo-500/10 text-indigo-400'}`}>
                        {st.type}
                      </span>
                    </div>
                    <p className="text-gray-450 text-xs line-clamp-2 mb-3 leading-relaxed">{st.description}</p>
                    
                    <div className="flex justify-between text-[10px] text-gray-500 font-mono">
                      <span>Schwierigkeit: <b className="text-gray-300">{st.difficulty}</b></span>
                      <span>Wuchsrate: <b className="text-lime-400">+{Math.round(st.growRateModifier * 100)}%</b></span>
                    </div>

                    {isLocked && (
                      <div className="pt-2.5 border-t border-purple-500/10 flex items-center justify-between gap-2 mt-2.5">
                        <span className="text-[10px] text-gray-500 font-mono">Sorte gesperrt</span>
                        {canUnlockEarly && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Möchtest du "${st.name}" vorzeitig freischalten? Kosten: ${UNLOCK_COSTS[st.id]} GC. Das gibt dir sofort +${UNLOCK_XP_REWARDS[st.id]} EP!`)) {
                                handleUnlockStrain(st.id, UNLOCK_COSTS[st.id], st.name);
                              }
                            }}
                            className="text-[9px] font-mono font-black uppercase py-1 px-2 bg-purple-500 hover:bg-purple-400 text-purple-950 rounded cursor-pointer transition-all border border-purple-400/20"
                          >
                            Freischalten für {UNLOCK_COSTS[st.id]} GC
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Input field name */}
            <div className={`bg-gray-950/60 p-4 rounded-xl border border-gray-800 transition-all ${tutorialStep === 1 ? 'ring-2 ring-lime-400 bg-lime-950/10' : ''}`}>
              <label className="block text-xs font-mono text-gray-400 uppercase mb-2">Plant-Nickname</label>
              <input 
                type="text"
                placeholder="z.B. Bob Marley Jr., Princess Ganja, Mary..."
                value={plantName}
                onChange={(e) => setPlantName(e.target.value)}
                maxLength={24}
                className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-lime-500 text-sm"
              />
            </div>

            {/* Launch button */}
            <div className="text-center">
              <button 
                type="submit"
                className={`btn w-full py-4 bg-lime-400 hover:bg-lime-300 text-black font-bold text-base cursor-pointer rounded-xl transition-all shadow-lg hover:shadow-lime-500/20 flex justify-center items-center gap-2 ${tutorialStep === 0 || tutorialStep === 1 ? 'ring-4 ring-lime-400 animate-pulse font-black' : ''}`}
              >
                Let's Grow! Samen keimen lassen <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ----------------- GROWING SIMULATION STATE ----------------- */}
      {gameState === "growing" && plant && (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          
          {/* LEFT PANEL: The virtual active Grow Room viewport (4 cols) */}
          <div className="lg:col-span-5 bg-gray-950/40 p-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-gray-800 min-h-[420px]">
            <div>
              {/* Plant info bar */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-[10px] font-mono uppercase bg-lime-500/10 text-lime-400 px-2.5 py-1 rounded-full font-bold">
                    {plant.stage === 'seed' ? 'Phase: Samen' : plant.stage === 'seedling' ? 'Phase: Keimling' : plant.stage === 'vegetative' ? 'Phase: Vegetativ' : 'Phase: Blüte'}
                  </span>
                  <h4 className="text-xl font-bold text-white mt-1.5">{plant.name}</h4>
                  <p className="text-xs text-gray-500 font-mono flex items-center gap-1">
                    <Dna className="w-3.5 h-3.5 text-lime-500" /> {AVAILABLE_STRAINS.find(s => s.id === plant.strainId)?.name} (Tag {plant.ageDays})
                  </p>
                </div>
                
                {/* Notification Bell & Alerts (Firestore backed) */}
                <div className="flex items-center gap-3">
                  {/* Micro Coins / XP HUD display */}
                  <div className="hidden xs:flex items-center gap-2 bg-gray-900/85 border border-amber-500/20 rounded-full px-3 py-1.5 text-[10px] font-mono font-bold text-amber-400 shadow-md">
                    <div className="flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-bounce" />
                      <span>{coins} GC</span>
                    </div>
                    <span className="text-gray-700">|</span>
                    <div className="flex items-center gap-1.5">
                      <span className="bg-purple-500 text-purple-950 px-1.5 py-0.5 rounded font-mono text-[9px] font-black uppercase">
                        Lvl {getLevelFromXp(xp)}
                      </span>
                      <span className="text-gray-300">{xp} EP</span>
                    </div>
                  </div>

                  <NotificationCenter user={user} onActiveBadgeCountChange={setUnreadNotifCount} />
                  
                  {/* Visual health metric */}
                  <div className="text-right">
                    <span className="text-[9px] uppercase font-mono text-gray-500 block">Vitalität</span>
                    <span className={`text-xl font-black ${plant.health > 70 ? 'text-emerald-400' : plant.health > 40 ? 'text-yellow-400' : 'text-rose-500'} font-mono`}>
                      {plant.health}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Central interactive visualizer */}
              <div className="my-2 bg-gray-900/60 rounded-2xl border border-gray-800 p-4 aspect-square flex items-center justify-center relative overflow-hidden backdrop-blur-sm">
                
                {/* LED Beam projection depending on LED state */}
                {plant.lightLevel > 0 && (
                  <div 
                    className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-yellow-300/10 to-transparent pointer-events-none transition-opacity"
                    style={{ opacity: plant.lightLevel / 100 }}
                  />
                )}

                {/* Simulated Music Waves rendering in background */}
                {plant.activeMusic !== "silent" && (
                  <div className="absolute inset-x-0 bottom-12 flex justify-around items-end h-12 px-6 pointer-events-none opacity-20">
                    <div className="w-1.5 h-6 bg-lime-400 animate-pulse rounded-full" />
                    <div className="w-1.5 h-10 bg-lime-400 animate-pulse rounded-full" style={{ animationDelay: '0.2s' }} />
                    <div className="w-1.5 h-5 bg-lime-400 animate-pulse rounded-full" style={{ animationDelay: '0.4s' }} />
                    <div className="w-1.5 h-8 bg-lime-400 animate-pulse rounded-full" style={{ animationDelay: '0.6s' }} />
                  </div>
                )}

                {/* Procedural dynamic plant leaf visualizer */}
                {renderPlantSVG()}

                {/* Floating metrics inside frame */}
                <span className="absolute bottom-3 right-4 text-[10px] font-mono text-gray-400 uppercase">
                  Care Actions: {plant.totalCareCount}
                </span>

                {plant.hasLST && (
                  <span className="absolute bottom-3 left-4 text-[9px] font-mono bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded uppercase font-bold">
                    LST gebunden
                  </span>
                )}
              </div>
            </div>

            {/* Growth bar and Tick controls */}
            <div className="mt-4 pt-4 border-t border-gray-800">
              <div className="flex justify-between items-center text-xs text-gray-400 font-mono mb-2">
                <span>Phase-Fortschritt</span>
                <span>{plant.growthPercentage}%</span>
              </div>
              <div className="w-full bg-gray-900 rounded-full h-2 overflow-hidden mb-5 border border-gray-800">
                <div 
                  className="bg-lime-400 h-full transition-all duration-300" 
                  style={{ width: `${plant.growthPercentage}%` }}
                />
              </div>

              {/* Time progression lever */}
              <button 
                onClick={handleTimeTick}
                className={`w-full py-3.5 bg-gradient-to-r from-lime-500 to-emerald-600 hover:from-lime-400 hover:to-emerald-500 text-black font-extrabold rounded-xl transition-all shadow-lg shadow-lime-950/10 cursor-pointer flex items-center justify-center gap-2 text-sm uppercase tracking-wider ${tutorialStep === 5 ? 'ring-4 ring-lime-400 animate-bounce scale-102 font-black z-20' : ''}`}
              >
                <Calendar className="w-4.5 h-4.5" /> Nächster Tag (Tag {plant.ageDays + 1})
              </button>
            </div>
          </div>


          {/* RIGHT PANEL: Care actions, AI chat, status widgets (7 cols) */}
          <div className="lg:col-span-7 flex flex-col bg-gray-950/20 min-h-[500px]">
            
            {/* Nav tabs for control panel */}
            <div className="grid grid-cols-3 sm:flex border-b border-gray-800 font-mono text-[10px] sm:text-xs">
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("status"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer ${activeTab === 'status' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'} ${tutorialStep === 6 ? 'ring-2 ring-lime-400 animate-pulse text-lime-400 font-extrabold' : ''}`}
              >
                Vitalwerte
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("feed"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer ${activeTab === 'feed' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'} ${tutorialStep === 2 ? 'ring-2 ring-lime-400 animate-pulse text-lime-400 font-extrabold' : ''}`}
              >
                Pflege
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("coach"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer ${activeTab === 'coach' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                💬 Coach
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("achievements"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer ${activeTab === 'achievements' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🏆 Belohnungen
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("forum"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer ${activeTab === 'forum' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🌱 Forum
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("notifications"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === 'notifications' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🔔 Alarme
                {unreadNotifCount > 0 && (
                  <span className="bg-lime-500 text-black text-[9px] px-1.5 py-0.5 rounded-full font-sans font-extrabold leading-none animate-pulse">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("arcade"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === 'arcade' ? 'text-lime-400 border-lime-400 bg-gray-900/30' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🕹️ Pest-War
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("shop"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === 'shop' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🛒 Grow-Shop
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("ranking"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === 'ranking' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🏆 Rangliste
              </button>
              <button 
                onClick={() => { playRetroSound("click"); setActiveTab("simulator"); }}
                className={`py-3 sm:py-4 text-center font-bold tracking-tight border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === 'simulator' ? 'text-lime-400 border-lime-400 bg-gray-900/30 font-black' : 'text-gray-400 border-transparent hover:text-gray-350 hover:bg-gray-900/10'}`}
              >
                🧪 Labor-Sim
              </button>
            </div>


            {/* ----------------- TAB content: VITALWERTE (gauges) ----------------- */}
            {activeTab === "status" && (
              <div className="p-6 space-y-6 flex-1 flex flex-col justify-between overflow-y-auto">
                <div className="space-y-5">
                  {/* Breeder Level Progression Dashboard */}
                  <div className="bg-gradient-to-br from-purple-950/20 via-gray-950 to-purple-950/10 p-5 rounded-xl border border-purple-500/20 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-3 opacity-25">
                      <Zap className="w-12 h-12 text-purple-400" />
                    </div>
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] uppercase font-mono font-extrabold tracking-wider text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                          Züchter-Rang & Fortschritt
                        </span>
                        <h4 className="text-base font-black text-white mt-1.5 flex items-center gap-2">
                          Stufe {getLevelFromXp(xp, streak)}: <span className="text-lime-400 text-xs font-semibold italic">{getTitleForLevel(getLevelFromXp(xp, streak))}</span>
                        </h4>
                      </div>
                    </div>

                    {/* Live XP Level Bar Wrapper */}
                    {(() => {
                      const { currentLevelXp, nextLevelXp, percentage } = getXpProgressForLevel(xp, streak);
                      return (
                        <div className="mt-3">
                          <div className="flex justify-between text-[9px] font-mono text-gray-400 mb-1">
                            <span>Level-Fortschritt</span>
                            <span className="text-lime-400 font-bold">{Math.round(currentLevelXp)} / {nextLevelXp} EP ({Math.round(percentage)}%)</span>
                          </div>
                          <div className="w-full bg-gray-900 border border-purple-500/10 h-2 rounded-full overflow-hidden">
                            <div 
                              className="bg-gradient-to-r from-purple-500 to-lime-400 h-full transition-all duration-300"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Passive Level Perks indicator matrix */}
                    <div className="mt-3.5 space-y-1.5 pt-3 border-t border-purple-500/10 text-[9px]">
                      <span className="text-gray-500 font-mono font-bold block">ZÜCHTER-BONI & FREISCHALTUNGEN:</span>
                      <div className="grid grid-cols-2 gap-2 text-gray-300 font-mono">
                        <span className="flex items-center gap-1 leading-none">
                          🌿 <span className="text-gray-400">Northern & Widow</span>
                        </span>
                        {getLevelFromXp(xp, streak) >= 2 ? (
                          <span className="flex items-center gap-1 leading-none text-purple-300">
                            ✨ <span className="text-gray-250 font-bold text-gray-300">Amnesia & Filter</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 leading-none text-gray-700">
                            🔒 <span>Amnesia Haze (Lv. 2)</span>
                          </span>
                        )}
                        {getLevelFromXp(xp, streak) >= 3 ? (
                          <span className="flex items-center gap-1 leading-none text-purple-300">
                            ❤️ <span className="text-gray-250 font-bold text-gray-300">Kush & +2 Vitalität</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 leading-none text-gray-700">
                            🔒 <span>Purple Kush (Lv. 3)</span>
                          </span>
                        )}
                        {getLevelFromXp(xp, streak) >= 4 ? (
                          <span className="flex items-center gap-1 leading-none text-purple-300">
                            🧪 <span className="text-gray-200 font-bold">Guru (+15% THC)</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 leading-none text-gray-700">
                            🔒 <span>Guru-Boost (Lv. 4)</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <h5 className="text-gray-400 uppercase text-xs font-mono font-bold tracking-wider">Erdsensoren & Dimmstufen</h5>
                  
                  {/* Moisture Monitor card */}
                  <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-lg">
                        <Droplet className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs text-gray-500 font-mono uppercase block">Bodenfeuchte</span>
                        <span className="text-white font-bold text-sm block mt-0.5">{plant.moisture}% rH</span>
                      </div>
                    </div>
                    {/* Visual status range slider preview */}
                    <div className="flex-1 max-w-xs items-center">
                      <div className="w-full bg-gray-900 rounded-full h-2 mb-1 border border-gray-850">
                        <div 
                          className={`h-full transition-all duration-300 ${plant.moisture >= 40 && plant.moisture <= 75 ? 'bg-blue-400' : 'bg-rose-500'}`}
                          style={{ width: `${plant.moisture}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-gray-500 block text-right mt-1">
                        {plant.moisture < 40 ? "⚠ Zu Trocken (gießen!)" : plant.moisture > 75 ? "⚠ Erde durchnässt!" : "Optimal (40-75%)"}
                      </span>
                    </div>
                  </div>

                  {/* Light LED Monitor card */}
                  <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-yellow-500/10 text-yellow-400 rounded-lg">
                        <Sun className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs text-gray-500 font-mono uppercase block">LED Lichtleistung</span>
                        <span className="text-white font-bold text-sm block mt-0.5">{plant.lightLevel}% Dimmer</span>
                      </div>
                    </div>
                    <div className="flex-1 max-w-xs text-right">
                      <span className="text-xs text-gray-300 font-mono">optimal: {AVAILABLE_STRAINS.find(s => s.id === plant.strainId)?.optimalLight}%</span>
                      <p className="text-[10px] text-gray-500 mt-1">
                        {Math.abs(plant.lightLevel - (AVAILABLE_STRAINS.find(s => s.id === plant.strainId)?.optimalLight || 75)) > 25 ? "⚠ Licht-Disbalance!" : "Gute Spektralabdeckung"}
                      </p>
                    </div>
                  </div>

                  {/* Soil NPK nutrients gauges */}
                  <div className="bg-gray-950 p-4 rounded-xl border border-gray-800">
                    <span className="text-xs text-gray-400 font-mono uppercase font-bold block mb-3">NPK Nährstoff-Gehalt</span>
                    <div className="grid grid-cols-3 gap-3">
                      {/* Nitrogen */}
                      <div className="bg-gray-900/50 p-3 rounded-lg text-center border border-gray-850">
                        <span className="text-[10px] uppercase font-mono text-amber-500 block">N (Stickstoff)</span>
                        <span className="text-white text-base font-bold font-mono mt-1 block">{plant.nutrients.nitrogen}%</span>
                        <div className="w-full bg-gray-950 h-1.5 rounded-full overflow-hidden mt-2">
                          <div className="h-full bg-amber-500" style={{ width: `${plant.nutrients.nitrogen}%` }} />
                        </div>
                      </div>
                      {/* Phosphorus */}
                      <div className="bg-gray-900/50 p-3 rounded-lg text-center border border-gray-850">
                        <span className="text-[10px] uppercase font-mono text-purple-500 block">P (Phosphat)</span>
                        <span className="text-white text-base font-bold font-mono mt-1 block">{plant.nutrients.phosphorus}%</span>
                        <div className="w-full bg-gray-950 h-1.5 rounded-full overflow-hidden mt-2">
                          <div className="h-full bg-purple-500" style={{ width: `${plant.nutrients.phosphorus}%` }} />
                        </div>
                      </div>
                      {/* Potassium */}
                      <div className="bg-gray-900/50 p-3 rounded-lg text-center border border-gray-850">
                        <span className="text-[10px] uppercase font-mono text-sky-400 block">K (Kalium)</span>
                        <span className="text-white text-base font-bold font-mono mt-1 block">{plant.nutrients.potassium}%</span>
                        <div className="w-full bg-gray-950 h-1.5 rounded-full overflow-hidden mt-2">
                          <div className="h-full bg-sky-450" style={{ width: `${plant.nutrients.potassium}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* History logs console display */}
                <div className="mt-4 border-t border-gray-800 pt-4">
                  <span className="text-[10px] uppercase font-mono font-bold text-gray-500 block mb-2">Gewächshaus-Protokoll</span>
                  <div className="bg-black/40 p-3 rounded-lg border border-gray-850 h-32 overflow-Y-auto font-mono text-[10px] text-gray-400 space-y-1 scrollbar-thin">
                    {plant.logs.length === 0 ? (
                      <span className="text-gray-600">Keine Vorfälle aufgezeichnet.</span>
                    ) : (
                      plant.logs.map((log, lIdx) => (
                        <div key={lIdx} className="border-b border-gray-950/40 pb-1 last:border-b-0">
                          {log}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}


            {/* ----------------- TAB content: GIEẞEN & FEEDER MENU ----------------- */}
            {activeTab === "feed" && (
              <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                <div className="space-y-4">
                  <h5 className="text-gray-400 uppercase text-xs font-mono font-bold tracking-wider">Ergreife Pflegemaßnahmen</h5>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Gießen (Water) */}
                    <button 
                      onClick={handleWater}
                      className={`p-4 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 rounded-xl hover:border-blue-400 transition-all text-left group ${tutorialStep === 3 ? 'ring-4 ring-blue-500 bg-blue-950/20 animate-pulse relative z-10 scale-[1.01]' : ''}`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-bold text-white group-hover:text-blue-300">Wässern (+30%)</span>
                        <Droplet className="w-5 h-5 text-blue-400" />
                      </div>
                      <p className="text-xs text-gray-400 leading-relaxed">Füllt die Erdfeuchte auf. Vermeide Austrocknung, aber meide Staunässe!</p>
                    </button>

                    {/* LST Bindung (Scissors) */}
                    <button 
                      onClick={handleLST}
                      disabled={plant.stage !== "vegetative" || plant.hasLST}
                      className={`p-4 rounded-xl text-left transition-all border ${plant.stage === 'vegetative' && !plant.hasLST ? 'bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/20 hover:border-purple-400 cursor-pointer' : 'bg-gray-900 border-gray-850 opacity-40 cursor-not-allowed'}`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-bold text-white">LST Training anwenden</span>
                        <Scissors className="w-5 h-5 text-purple-400" />
                      </div>
                      <p className="text-xs text-gray-400 leading-relaxed">
                        {plant.stage === 'vegetative' ? "Herunterbinden steigert den Endertrag um massive +50%!" : "Nur in der Vegetationsphase (Wachtum) aktivierbar."}
                      </p>
                    </button>
                  </div>

                  {/* Pest Attack Minispiel Link */}
                  <button 
                    onClick={() => { playRetroSound("click"); setActiveTab("arcade"); }}
                    className="w-full p-4 bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/20 rounded-xl hover:border-lime-450 transition-all text-left flex items-start gap-4 cursor-pointer group"
                  >
                    <div className="bg-lime-950/60 p-2.5 rounded-lg border border-lime-500/30 text-lime-400 shrink-0 mt-0.5 group-hover:scale-105 transition-all">
                      <Gamepad2 className="w-5 h-5 text-lime-400 animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white group-hover:text-lime-300 transition-all">🕹️ Starte das 'Pest Attack'-Minispiel</span>
                        <span className="bg-lime-500 text-black text-[9px] px-1.5 py-0.5 rounded font-black font-mono leading-none">NEW GAME</span>
                      </div>
                      <p className="text-xs text-gray-400 leading-relaxed">
                        Wehre Spinnmilben & Trauermücken ab, um deine Pflanze um <b>+20% HP (Vitalität)</b> zu flicken! Verdienstmöglichkeiten: Bis zu <b>50 GanjaCoins</b> & <b>100 XP</b> pro Spiel.
                      </p>
                    </div>
                  </button>

                  {/* LED dimmer selections */}
                  <div className="bg-gray-950 p-4 border border-gray-800 rounded-xl">
                    <span className="text-xs text-gray-400 font-mono uppercase font-bold block mb-3">LED-Beleuchtungsstärke</span>
                    <div className="grid grid-cols-5 gap-2 font-mono text-xs">
                      {[0, 25, 50, 75, 100].map((level) => (
                        <button
                          key={level}
                          onClick={() => handleLightChange(level)}
                          className={`py-2 rounded-lg border font-bold transition-all ${plant.lightLevel === level ? 'bg-yellow-500 text-black border-yellow-400' : 'bg-gray-900 hover:border-gray-750 text-gray-400 border-gray-850'} ${level === 50 && tutorialStep === 4 ? 'ring-4 ring-yellow-400 animate-pulse scale-105 z-10 font-black' : ''}`}
                        >
                          {level}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Feeding Fertilizers formulation */}
                  <div className="bg-gray-950 p-4 border border-gray-800 rounded-xl">
                    <span className="text-xs text-gray-400 font-mono uppercase font-bold block mb-3">Spezifischer Dünger-Mix</span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-left">
                      {/* Growth booster */}
                      <button 
                        onClick={() => handleFeed("veg")}
                        className="p-3 bg-gray-900 hover:bg-gray-850 rounded-lg border border-gray-800 hover:border-gray-700 text-left transition-all"
                      >
                        <span className="text-xs font-bold text-lime-400 block">Wachstum N-Boost</span>
                        <span className="text-[10px] text-gray-400 block mt-1">Nährstoffe für dichte, massive Verzweigung.</span>
                      </button>

                      {/* Bloom booster */}
                      <button 
                        onClick={() => handleFeed("bloom")}
                        className="p-3 bg-gray-900 hover:bg-gray-850 rounded-lg border border-gray-800 hover:border-gray-700 text-left transition-all"
                      >
                        <span className="text-xs font-bold text-purple-400 block">Blüten P-K Mix</span>
                        <span className="text-[10px] text-gray-400 block mt-1">Boostet die Blütenkelche und die Trichombildung.</span>
                      </button>

                      {/* Organic compost */}
                      <button 
                        onClick={() => handleFeed("organ")}
                        className="p-3 bg-gray-900 hover:bg-gray-850 rounded-lg border border-gray-800 hover:border-gray-700 text-left transition-all"
                      >
                        <span className="text-xs font-bold text-sky-400 block">Bio-Organik Algen</span>
                        <span className="text-[10px] text-gray-400 block mt-1">Ausgewogener, biologischer Naturkompost.</span>
                      </button>
                    </div>
                  </div>

                  {/* Sound generator background vibe player */}
                  <div className="bg-gray-950 p-4 border border-gray-800 rounded-xl">
                    <span className="text-xs text-gray-400 font-mono uppercase font-bold block mb-2 flex items-center gap-1">
                      <Music className="w-4 h-4 text-emerald-400" /> Growroom Soundsystem (Pflanzenakustik)
                    </span>
                    <p className="text-[10px] text-gray-500 mb-3 leading-relaxed">
                      Pflanzen lieben Schwingungen! Soundfrequenzen regen die Spaltöffnungen der Blätter an und erhöhen die Wuchsgeschwindigkeit um bis zu +25%.
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2 font-mono text-[10px]">
                      {[
                        { id: 'silent', label: 'MUTE OFF' },
                        { id: 'reggae', label: 'REGGAE 🏝' },
                        { id: 'classical', label: 'MOZART 🎻' },
                        { id: 'lofi', label: 'LOFI CHILL ☕' },
                        { id: 'metal', label: 'METAL 🎸' }
                      ].map((mus) => (
                        <button
                          key={mus.id}
                          onClick={() => handleMusicChange(mus.id as any)}
                          className={`py-2 rounded-lg border font-bold transition-all ${plant.activeMusic === mus.id ? 'bg-emerald-500 text-black border-emerald-400' : 'bg-gray-900 hover:border-gray-750 text-gray-400 border-gray-850'}`}
                        >
                          {mus.label}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>
              </div>
            )}


            {/* ----------------- TAB content: KI GROW COACH (Garry) ----------------- */}
            {activeTab === "coach" && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden">
                {/* Scrollable messages container */}
                <div className="p-4 space-y-4 overflow-y-auto flex-1 h-[270px] bg-gray-950/30 scrollbar-thin">
                  {chatMessages.map((msg) => (
                    <div 
                      key={msg.id}
                      className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                    >
                      <div className={`p-2 rounded-lg flex items-center justify-center shrink-0 w-8 h-8 ${msg.role === 'user' ? 'bg-lime-500 text-black' : 'bg-gray-800 text-lime-400'}`}>
                        {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                      </div>
                      
                      <div className={`p-3 rounded-xl border ${msg.role === 'user' ? 'bg-lime-950/30 border-lime-500/25 text-gray-200' : 'bg-gray-900 border-gray-800 text-gray-300'}`}>
                        <p className="text-xs leading-relaxed whitespace-pre-line">{msg.content}</p>
                        <span className="text-[8px] text-gray-500 block text-right mt-1.5 font-mono">{msg.timestamp}</span>
                      </div>
                    </div>
                  ))}

                  {isTyping && (
                    <div className="flex gap-3 max-w-[80%]">
                      <div className="p-2 rounded-lg bg-gray-800 text-lime-400 flex items-center justify-center shrink-0 w-8 h-8">
                        <Bot className="w-4 h-4 animate-bounce" />
                      </div>
                      <div className="p-3 bg-gray-900 border border-gray-800 rounded-xl text-gray-400 italic text-xs animate-pulse">
                        Garry checkt die Vitalwerte deiner canna°gotshi...
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Lower input entry bar */}
                <form onSubmit={handleSendChat} className="p-3 bg-gray-950 border-t border-gray-800 flex gap-2">
                  <input 
                    type="text" 
                    placeholder="Frag Garry nach Tipps (z.B. 'Brauchst du Wasser?', 'LED anpassen?')..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 bg-gray-900 border border-gray-800 focus:outline-none focus:border-lime-500 rounded-xl px-4 py-2.5 text-xs text-white"
                  />
                  <button 
                    type="submit"
                    className="p-2.5 bg-lime-400 hover:bg-lime-300 text-black rounded-xl font-bold transition-all shrink-0 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}


            {/* ----------------- TAB content: ERRUNGENSCHAFTEN (BELOHNUNGEN & EVENTS) ----------------- */}
            {activeTab === "achievements" && (
              <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                
                {/* 1. TÄGLICHER ANMELDEBONUS (LOYALTY SYSTEM) */}
                <div className="bg-gradient-to-br from-lime-950/20 via-gray-900/40 to-emerald-950/20 rounded-2xl border border-lime-500/10 p-5 space-y-4 text-left">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-lime-400/10 text-lime-400 rounded-xl relative shadow-inner shrink-0">
                        <Calendar className="w-6 h-6 animate-pulse" />
                        <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-lime-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-lime-500"></span>
                        </span>
                      </div>
                      <div>
                        <h5 className="text-white font-black text-sm tracking-tight uppercase flex items-center gap-1.5 leading-none">
                          📅 Täglicher Login-Bonus
                        </h5>
                        <p className="text-[10px] text-gray-400 mt-1">
                          Logge dich jeden Tag ein, um deinen GanjaCoin-Streak zu vervielfachen!
                        </p>
                      </div>
                    </div>
                    <div className="bg-gray-950 px-3 py-1.5 rounded-lg border border-gray-850 flex items-center gap-1 shrink-0">
                      <Flame className="w-4 h-4 text-orange-500 animate-pulse" />
                      <span className="text-xs font-mono font-black text-white">{streak} Tage</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 font-mono text-[10px]">
                    <div className="bg-gray-950/50 p-2.5 rounded-xl border border-gray-850 text-center">
                      <span className="text-gray-400 block mb-0.5">Basis-Bonus:</span>
                      <span className="text-white font-extrabold font-mono">+10 GVC / +15 EP</span>
                    </div>
                    <div className="bg-gray-950/50 p-2.5 rounded-xl border border-gray-850 text-center">
                      <span className="text-gray-400 block mb-0.5">Dein Streak-Bonus:</span>
                      <span className="text-lime-400 font-extrabold font-mono">+{10 * Math.max(1, Math.min(5, streak))} GVC</span>
                    </div>
                    <div className="sm:col-span-2 flex items-center">
                      <button
                        onClick={() => {
                          playRetroSound("click");
                          setIsDailyRewardOpen(true);
                        }}
                        className="w-full py-2.5 px-4 bg-gradient-to-r from-lime-400 to-emerald-500 hover:from-lime-300 hover:to-emerald-400 text-black font-black uppercase tracking-tight rounded-xl transition-all shadow-md active:scale-95 text-center cursor-pointer font-sans text-xs"
                      >
                        Kalender öffnen 🎁
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2. IN-APP-EVENTS & SYSTEM HERAUSFORDRUNGEN */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-white font-extrabold text-xs tracking-wider uppercase font-mono flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-yellow-400" /> Aktive In-App-Events
                    </h5>
                    <span className="text-[9px] bg-red-500/10 border border-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-mono uppercase font-black tracking-widest animate-pulse leading-none">
                      Live-Events
                    </span>
                  </div>

                  <div className="grid gap-3.5">
                    {/* Event 1: Der Hanf-Cup */}
                    {(() => {
                      const isCompleted = claimedEvents.includes("event_big_harvest");
                      const hasBigHarvestTracked = (plant && plant.harvestYieldGrams && plant.harvestYieldGrams >= 120) || 
                                                  (Number(localStorage.getItem("cannagotshi_guest_yield") || "0") >= 120) ||
                                                  (user && (user.totalYield || 0) >= 120);
                      const isEligible = hasBigHarvestTracked;
                      return (
                        <div className="p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all bg-gray-950/60 border-gray-850 hover:border-gray-800">
                          <div className="space-y-1 text-left flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] uppercase font-mono font-black px-1.5 py-0.5 rounded bg-yellow-500 text-black">Cup</span>
                              <h6 className="font-extrabold text-xs text-white">🏆 Der Goldene Hanf-Cup</h6>
                            </div>
                            <p className="text-[11px] text-gray-300 leading-normal">
                              Ernte eine Premium-Pflanze im Growlabor mit einem Ertrag von mindestens <span className="font-bold text-lime-400">120g</span> Spitzenqualität.
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px] text-gray-400">
                              <span className="font-mono">Prämie: <span className="text-yellow-400 font-extrabold">+200 GC</span> & <span className="text-emerald-400 font-extrabold">+300 EP</span></span>
                              <span className="font-mono text-gray-700">|</span>
                              <span className="font-mono">Dein Bestwert: <span className="text-white font-bold">{plant && plant.harvestYieldGrams ? plant.harvestYieldGrams : 0}g / 120g</span></span>
                            </div>
                          </div>
                          <div className="shrink-0">
                            {isCompleted ? (
                              <span className="text-[10px] font-mono font-bold text-gray-450 uppercase bg-gray-900 border border-gray-850 px-3 py-1.5 rounded-lg flex items-center gap-1 justify-center">
                                Eingefordert ✅
                              </span>
                            ) : isEligible ? (
                              <button
                                onClick={() => claimEventReward("event_big_harvest", 300, 200)}
                                className="w-full md:w-auto py-1.5 px-3 bg-gradient-to-r from-yellow-400 to-amber-500 text-black font-black uppercase text-[10px] tracking-tight rounded-lg hover:scale-105 active:scale-95 transition-all cursor-pointer ring-2 ring-yellow-400/50"
                              >
                                Prämie abholen 🎁
                              </button>
                            ) : (
                              <span className="text-[10px] font-mono text-gray-500 uppercase bg-gray-900 px-3 py-1.5 rounded-lg block text-center">
                                Inaktiv ⏳
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Event 2: Schädlingsabwehr */}
                    {(() => {
                      const isCompleted = claimedEvents.includes("event_pest_hunter");
                      const isEligible = pestHighScore >= 150;
                      return (
                        <div className="p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all bg-gray-950/60 border-gray-850 hover:border-gray-800">
                          <div className="space-y-1 text-left flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] uppercase font-mono font-black px-1.5 py-0.5 rounded bg-fuchsia-600 text-white">Arcade</span>
                              <h6 className="font-extrabold text-xs text-white">👾 Elite-Schädlingsabwehr</h6>
                            </div>
                            <p className="text-[11px] text-gray-300 leading-normal">
                              Beweise deine Reflexe im Arcade-Spiel und erreiche ein Rekordergebnis von mindestens <span className="font-bold text-fuchsia-400">150 Punkten</span>.
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px] text-gray-400">
                              <span className="font-mono">Prämie: <span className="text-yellow-400 font-extrabold">+150 GC</span> & <span className="text-emerald-400 font-extrabold">+250 EP</span></span>
                              <span className="font-mono text-gray-700">|</span>
                              <span className="font-mono">Bester Highscore: <span className="text-white font-bold">{pestHighScore} / 150 pt</span></span>
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center justify-stretch">
                            {isCompleted ? (
                              <span className="text-[10px] font-mono font-bold text-gray-450 uppercase bg-gray-900 border border-gray-850 px-3 py-1.5 rounded-lg flex items-center gap-1 justify-center w-full">
                                Eingefordert ✅
                              </span>
                            ) : isEligible ? (
                              <button
                                onClick={() => claimEventReward("event_pest_hunter", 250, 150)}
                                className="w-full md:w-auto py-1.5 px-3 bg-gradient-to-r from-yellow-400 to-amber-500 text-black font-black uppercase text-[10px] tracking-tight rounded-lg hover:scale-105 active:scale-95 transition-all cursor-pointer ring-2 ring-yellow-400/50 flex justify-center"
                              >
                                Prämie abholen 🎁
                              </button>
                            ) : (
                              <button
                                onClick={() => { playRetroSound("click"); setActiveTab("arcade"); }}
                                className="w-full md:w-auto py-1.5 px-3 bg-gray-900 hover:bg-gray-850 hover:text-white text-gray-300 font-mono text-[10px] rounded-lg border border-gray-800 transition-all cursor-pointer flex justify-center"
                              >
                                Jetzt Spielen 🎮
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Event 3: Genetics Master */}
                    {(() => {
                      const isCompleted = claimedEvents.includes("event_genetic_master");
                      const isEligible = unlockedStrains.length >= 4;
                      return (
                        <div className="p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all bg-gray-950/60 border-gray-850 hover:border-gray-800">
                          <div className="space-y-1 text-left flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] uppercase font-mono font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white">Labor</span>
                              <h6 className="font-extrabold text-xs text-white">🧬 Botanische Meisterschaft</h6>
                            </div>
                            <p className="text-[11px] text-gray-300 leading-normal">
                              Züchte alle Stämme! Schalte alle 4 Sorten (Northern Lights, White Widow, Amnesia und Purple Kush) frei.
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px] text-gray-400">
                              <span className="font-mono">Prämie: <span className="text-yellow-400 font-extrabold">+300 GC</span> & <span className="text-emerald-400 font-extrabold">+500 EP</span></span>
                              <span className="font-mono text-gray-700">|</span>
                              <span className="font-mono">Fortschritt: <span className="text-white font-bold">{unlockedStrains.length} / 4 Sorten</span></span>
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center justify-stretch">
                            {isCompleted ? (
                              <span className="text-[10px] font-mono font-bold text-gray-450 uppercase bg-gray-900 border border-gray-850 px-3 py-1.5 rounded-lg flex items-center gap-1 justify-center w-full">
                                Eingefordert ✅
                              </span>
                            ) : isEligible ? (
                              <button
                                onClick={() => claimEventReward("event_genetic_master", 500, 300)}
                                className="w-full md:w-auto py-1.5 px-3 bg-gradient-to-r from-yellow-400 to-amber-500 text-black font-black uppercase text-[10px] tracking-tight rounded-lg hover:scale-105 active:scale-95 transition-all cursor-pointer ring-2 ring-yellow-400/50 flex justify-center"
                              >
                                Prämie abholen 🎁
                              </button>
                            ) : (
                              <button
                                onClick={() => { playRetroSound("click"); setActiveTab("status"); }}
                                className="w-full md:w-auto py-1.5 px-3 bg-gray-900 hover:bg-gray-850 hover:text-white text-gray-300 font-mono text-[10px] rounded-lg border border-gray-800 transition-all cursor-pointer flex justify-center"
                              >
                                Zum Labor 🧪
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* 3. LIST OF ACHIEVEMENTS */}
                <div className="space-y-3">
                  <h5 className="text-gray-400 uppercase text-xs font-mono font-bold tracking-wider mb-2 text-left">
                    Grower-Errungenschaften & Meilensteine
                  </h5>
                  <div className="space-y-2.5">
                    {achievements.map((a) => (
                      <div 
                        key={a.id}
                        className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 transition-all ${a.unlocked ? 'bg-emerald-950/20 border-emerald-500/25 text-gray-200' : 'bg-gray-950/40 border-gray-850 opacity-40 text-gray-500'}`}
                      >
                        <div className="flex items-center gap-3 text-left">
                          <div className={`p-2.5 rounded-lg shrink-0 ${a.unlocked ? 'bg-emerald-500/10 text-emerald-400' : 'bg-gray-900 text-gray-600'}`}>
                            {a.icon === "Sprout" && <Sprout className="w-5 h-5" />}
                            {a.icon === "Scissors" && <Scissors className="w-5 h-5" />}
                            {a.icon === "Music" && <Music className="w-5 h-5" />}
                            {a.icon === "Flame" && <Flame className="w-5 h-5" />}
                            {a.icon === "Award" && <Award className="w-5 h-5" />}
                            {a.icon === "Dna" && <Dna className="w-5 h-5" />}
                            {a.icon === "Trophy" && <Trophy className="w-5 h-5" />}
                          </div>
                          <div>
                            <h6 className="font-bold text-xs">{a.title}</h6>
                            <p className="text-[10px] text-gray-400 mt-0.5">{a.description}</p>
                          </div>
                        </div>
                        
                        <div>
                          {a.unlocked ? (
                            <span className="text-[9px] uppercase font-mono font-extrabold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 shrink-0">Freigeschaltet</span>
                          ) : (
                            <span className="text-[9px] uppercase font-mono text-gray-600 shrink-0">Gesperrt</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* ----------------- TAB content: DISCUSSION FORUM ----------------- */}
            {activeTab === "forum" && (
              <CommunityForum user={user} onAddNotification={addDbNotification} />
            )}

            {/* ----------------- TAB content: NOTIFICATION FEED ----------------- */}
            {activeTab === "notifications" && (
              <NotificationCenter user={user} renderInline={true} />
            )}

            {/* ----------------- TAB content: PEST ATTACK MINIGAME ----------------- */}
            {activeTab === "arcade" && (
              <PestAttackGame 
                user={user}
                token={token}
                isAudioEnabled={isAudioEnabled}
                plant={plant}
                onUpdateUser={(updatedUser) => {
                  if (onUpdateUser) {
                    onUpdateUser(updatedUser);
                  } else {
                    setCoins(updatedUser.coins || 0);
                    setXp(updatedUser.xp || 0);
                  }
                }}
                onUpdatePlant={(updatedPlant) => {
                  setPlant(updatedPlant);
                }}
                onAddNotification={addDbNotification}
              />
            )}

            {/* ----------------- TAB content: GROW-SHOP (EQUIPMENT) ----------------- */}
            {activeTab === "shop" && (
              <div className="p-6 space-y-6 flex-1 flex flex-col overflow-y-auto max-h-[600px]">
                {/* Hero / Balance banner */}
                <div className="bg-gradient-to-r from-lime-950/40 to-emerald-950/20 border border-lime-500/30 rounded-xl p-5 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 z-10">
                    <h4 className="text-lime-400 font-mono font-black text-sm sm:text-base flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5 animate-pulse" /> PROFI GROWBOX AUSRÜSTUNG
                    </h4>
                    <p className="text-gray-300 text-xs max-w-sm sm:max-w-md">
                      Verwende deine GanjaCoins (GC), um deine Ausrüstung zu tunen, die Vitalität deiner Zucht zu sichern und Rekorderträge zu erzielen!
                    </p>
                  </div>
                  <div className="bg-gray-950/80 border border-lime-400/40 px-4 py-2.5 rounded-xl flex items-center gap-3 self-start sm:self-center shadow-lg shadow-lime-500/10 z-10">
                    <Coins className="w-6 h-6 text-lime-400 animate-bounce" />
                    <div>
                      <div className="text-[10px] text-gray-400 uppercase font-mono font-bold leading-none">Dein Guthaben</div>
                      <div className="text-xl font-black text-lime-400 leading-none mt-1">{coins} <span className="text-xs font-mono text-lime-500">GC</span></div>
                    </div>
                  </div>
                  {/* Absolute visual ambient glow helper */}
                  <div className="absolute right-0 top-0 w-36 h-36 bg-lime-500/5 blur-3xl pointer-events-none rounded-full" />
                </div>

                {/* Equipment items list container */}
                <div className="space-y-4">
                  <h5 className="text-gray-400 uppercase text-xs font-mono font-bold tracking-wider">Verfügbare Upgrades und Addons</h5>
                  
                  {[
                    {
                      id: "led_pro",
                      name: "CyberGrow LED-3000 Eco-Panel",
                      cost: 250,
                      icon: Sun,
                      color: "text-amber-400 bg-amber-400/10 border-amber-400/20",
                      description: "Dimmbares Spektral-LED-Panel der Spitzenklasse. Verringert die Vitalitätsschäden bei suboptimaler Beleuchtung um 50%, und beschleunigt das tägliche Wachstum permanent um +20%!"
                    },
                    {
                      id: "drip_irrigation",
                      name: "AeroDrip-Pro Auto-Drip System",
                      cost: 180,
                      icon: Droplet,
                      color: "text-sky-400 bg-sky-400/10 border-sky-400/20",
                      description: "Feuchtigkeitssensor-Gesteuerte Bewässerungsanlage. Versorgt deine Pflanze automatisch mit nährendem Wasser und setzt die Bodenfeuchtigkeit auf 60%, sobald sie unter 45% sinkt."
                    },
                    {
                      id: "carbon_scrubber",
                      name: "AirFlow Carbon X Aktivkohlefilter & CO2-Verstärker",
                      cost: 150,
                      icon: Zap,
                      color: "text-green-400 bg-green-400/10 border-green-400/20",
                      description: "Bedarfsgerechte Lüfterkopplung mit reguliertem CO2-Spiegel. Erhöht die Fotosyntheseleistung und verleiht der Pflanze zusätzliche +15% Wachstumsrate an jedem Tag!"
                    },
                    {
                      id: "soil_boost",
                      name: "TerraMax Mykorrhiza Boden-Aktivator",
                      cost: 100,
                      icon: Sprout,
                      color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
                      description: "Organischer Bodenhilfsstoff mit lebenden Mykorrhiza-Symbiosepilzen. Erhöht die natürliche Krankheitsresistenz und heilt deine Canna°gotshi täglich um zusätzliche +4% Gesundheit, und verlangsamt die Nährstoffzehrung um 30%!"
                    },
                    {
                      id: "uv_booster",
                      name: "MaryJane Trichom UV-B Harzbooster",
                      cost: 220,
                      icon: Sparkles,
                      color: "text-purple-400 bg-purple-400/10 border-purple-400/20",
                      description: "Ultraviolettes UV-B Ergänzungsmodul für die Blütephase. Regt die Drüsenhaare zur massiven Harz- und Terpenproduktion an. Erhöht den finalen THC-/Wirkstoffgehalt deiner geernteten Buds um fette +25%!"
                    },
                    {
                      id: "ph_meter_pro",
                      name: "CannaPH™ Digitales Steuergerät",
                      cost: 180,
                      icon: Flame,
                      color: "text-rose-400 bg-rose-400/10 border-rose-400/20",
                      description: "Präzisions-PH-Regler für vitale Wurzelchemie. Erhöht die Toleranz gegenüber Nährstoffbrand/Überdüngung um +40% und gewährt täglich +4% Bonusgesundheit!"
                    },
                    {
                      id: "disco_ball",
                      name: "Retro Ganja-Disco-Kugel",
                      cost: 120,
                      icon: Sparkles,
                      color: "text-pink-400 bg-pink-400/10 border-pink-400/20",
                      description: "Echte Discostimmung im Zelt! Erfreut deine Gotshi-Pflanze mit tanzenden Lichtkegeln. Steigert die tägliche Vitalität & Laune permanent um +3%!"
                    },
                    {
                      id: "gold_pot",
                      name: "24-Karat Blattgold-Kultivierungstopf",
                      cost: 300,
                      icon: Trophy,
                      color: "text-amber-300 bg-amber-400/10 border-amber-400/20",
                      description: "Luxuriöser, mundgefertigter Anzuchttopf überglänzt mit edlem 24k Echtgold. Verwandelt das Aussehen eures Götshis in ein edles Statussymbol des Cannabis-Großmeisters!"
                    }
                  ].map((item) => {
                    const hasItem = plant?.boughtEquipment?.includes(item.id);
                    
                    // Grandmaster discount calculation (-20% dynamically)
                    const isGrandMaster = getLevelFromXp(xp, streak) >= 5;
                    const finalItemCost = isGrandMaster ? Math.round(item.cost * 0.8) : item.cost;
                    
                    // Equipment Level requirements check
                    const EQUIP_REQ_LEVELS: Record<string, number> = {
                      led_pro: 2,
                      carbon_scrubber: 2,
                      drip_irrigation: 3,
                      uv_booster: 3,
                      ph_meter_pro: 4,
                      disco_ball: 4,
                      gold_pot: 5
                    };
                    const itemRequiredLevel = EQUIP_REQ_LEVELS[item.id] || 1;
                    const isLvlLocked = getLevelFromXp(xp, streak) < itemRequiredLevel;

                    const canAfford = coins >= finalItemCost;
                    const hasPlantActive = !!plant;
                    
                    const IconComp = item.icon;

                    return (
                      <div 
                        key={item.id} 
                        className={`p-4 rounded-xl border transition-all duration-300 ${
                          hasItem 
                            ? "bg-gray-900/15 border-lime-500/20 opacity-85" 
                            : isLvlLocked
                              ? "bg-gray-950/40 border-purple-950/20 opacity-60"
                              : "bg-gray-950 hover:bg-gray-900/20 border-gray-800 hover:border-gray-700"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                          <div className="flex items-start gap-3.5 flex-1 w-full">
                            {/* Icon block */}
                            <div className={`p-3 rounded-xl border flex-shrink-0 ${isLvlLocked ? 'text-purple-400 bg-purple-950/10 border-purple-500/10' : item.color}`}>
                              <IconComp className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
                            </div>
                            
                            {/* Info block */}
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h6 className={`text-xs sm:text-sm font-black tracking-tight ${isLvlLocked ? 'text-gray-400 border-b border-dashed border-purple-500/10' : 'text-white'}`}>
                                  {item.name}
                                </h6>
                                {hasItem && (
                                  <span className="text-[9px] font-mono font-bold uppercase py-0.5 px-2 bg-lime-500/10 text-lime-400 border border-lime-500/20 rounded">
                                    Installiert
                                  </span>
                                )}
                                {isLvlLocked && (
                                  <span className="text-[9px] font-mono font-bold uppercase py-0.5 px-2 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded">
                                    🔒 Benötigt Stufe {itemRequiredLevel}
                                  </span>
                                )}
                              </div>
                              <p className="text-gray-300 text-xs leading-relaxed">{item.description}</p>
                            </div>
                          </div>

                          {/* Purchase Actions block */}
                          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-900 gap-3">
                            <div className="text-right">
                              <span className="text-[10px] text-gray-500 uppercase font-mono font-bold block">Kosten</span>
                              {isGrandMaster ? (
                                <div className="flex flex-col items-end leading-tight">
                                  <span className="text-[10px] line-through text-gray-650 font-mono">{item.cost} GC</span>
                                  <span className="text-lime-400 font-mono font-extrabold text-xs sm:text-sm">{finalItemCost} GC 🔥</span>
                                </div>
                              ) : (
                                <span className="text-lime-400 font-mono font-extrabold text-xs sm:text-sm">{finalItemCost} GC</span>
                              )}
                            </div>
                            
                            {hasItem ? (
                              <button
                                disabled
                                className="w-full sm:w-32 py-2 px-2 rounded-lg border border-lime-500/30 bg-lime-500/10 text-lime-400 text-[11px] font-mono font-bold cursor-not-allowed flex items-center justify-center gap-1"
                              >
                                Aktiv 🟢
                              </button>
                            ) : isLvlLocked ? (
                              <button
                                disabled
                                className="w-full sm:w-32 py-2 px-2 rounded-lg border border-purple-500/10 bg-purple-550/5 text-purple-400/80 text-[11px] font-mono font-bold cursor-not-allowed flex items-center justify-center gap-1"
                              >
                                🔒 Gesperrt
                              </button>
                            ) : !hasPlantActive ? (
                              <button
                                disabled
                                className="w-full sm:w-32 py-2 px-2 rounded-lg border border-gray-800 bg-gray-900/40 text-gray-500 text-[11px] font-mono font-bold cursor-not-allowed flex items-center justify-center gap-1"
                              >
                                Keine Zucht 🔒
                              </button>
                            ) : !canAfford ? (
                              <button
                                disabled
                                className="w-full sm:w-32 py-2 px-2 rounded-lg border border-red-950 bg-red-500/5 text-red-400/80 text-[11px] font-mono font-bold cursor-not-allowed flex items-center justify-center"
                              >
                                {finalItemCost - coins} GC fehlen
                              </button>
                            ) : (
                              <button
                                onClick={() => handleBuyEquipment(item.id, finalItemCost, item.name)}
                                className="w-full sm:w-32 py-2 px-2 rounded-lg bg-lime-500 text-black text-[11px] font-mono font-extrabold hover:bg-lime-400 transition-colors cursor-pointer shadow-lg shadow-lime-500/10 hover:shadow-lime-500/20 flex items-center justify-center gap-1"
                              >
                                Installieren 🛠️
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ----------------- TAB content: RANGLISTE (LEADERBOARD) ----------------- */}
            {activeTab === "ranking" && (
              <div className="p-6 space-y-6 flex-1 flex flex-col overflow-y-auto max-h-[600px]">
                {/* Header card / Hero */}
                <div className="bg-gradient-to-r from-emerald-950/40 to-lime-950/20 border border-lime-500/30 rounded-xl p-5 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 z-10">
                    <h4 className="text-lime-400 font-mono font-black text-sm sm:text-base flex items-center gap-2">
                      <Trophy className="w-5 h-5 animate-pulse text-amber-400" /> MEISTER-GROWER RANKING
                    </h4>
                    <p className="text-gray-300 text-xs max-w-sm sm:max-w-md">
                      Miss dich mit der weltweiten Community! Dies sind die legendärsten Erntemengen & Wirkstoffgehalte, live aus Firestore geladen.
                    </p>
                  </div>
                  
                  {/* Sorting filters */}
                  <div className="bg-gray-950/80 border border-gray-800 p-1 rounded-xl flex items-center gap-1 shrink-0 z-10 self-start sm:self-center">
                    <button
                      onClick={() => { playRetroSound("click"); setRankingFilter("yield"); }}
                      className={`px-3 py-1.5 text-[11px] font-mono font-bold rounded-lg transition-colors cursor-pointer ${rankingFilter === "yield" ? "bg-lime-500 text-black font-extrabold" : "text-gray-400 hover:text-white"}`}
                    >
                      ⚖️ Ertrag (g)
                    </button>
                    <button
                      onClick={() => { playRetroSound("click"); setRankingFilter("potency"); }}
                      className={`px-3 py-1.5 text-[11px] font-mono font-bold rounded-lg transition-colors cursor-pointer ${rankingFilter === "potency" ? "bg-lime-500 text-black font-extrabold" : "text-gray-400 hover:text-white"}`}
                    >
                      🧪 THC (%)
                    </button>
                  </div>
                  
                  {/* Dynamic background glow */}
                  <div className="absolute right-0 top-0 w-36 h-36 bg-emerald-500/5 blur-3xl pointer-events-none rounded-full" />
                </div>

                {/* Rankings body */}
                {rankings.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-950/40 border border-gray-850 rounded-2xl text-center space-y-3">
                    <div className="w-14 h-14 bg-gray-900 border border-gray-800 rounded-full flex items-center justify-center text-gray-500 text-xl animate-pulse">
                      🌱
                    </div>
                    <div>
                      <h6 className="text-white font-bold text-sm">Noch keine Meisterwerke eingetragen</h6>
                      <p className="text-gray-400 text-xs mt-1 max-w-xs mx-auto leading-relaxed">
                        Es wurden bisher keine erntereifen Canna°gotshis verzeichnet. Beende deinen Grow und feiere deine Ernte, um Geschichte zu schreiben!
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center text-[10px] text-gray-500 uppercase font-mono font-black border-b border-gray-900 pb-2 px-3">
                      <div className="w-12 text-center">Rang</div>
                      <div className="flex-1 pl-4">Züchter & Pflanze</div>
                      <div className="w-24 text-right">Potenz</div>
                      <div className="w-24 text-right">Ertrag</div>
                    </div>

                    <div className="space-y-2.5">
                      {rankings.map((record, index) => {
                        const isTop1 = index === 0;
                        const isTop2 = index === 1;
                        const isTop3 = index === 2;
                        
                        // Dynamically render avatars based on name seed
                        const avatarElement = getLeaderboardAvatarSvg(record.userName);

                        // Rank text or medal representation
                        const rankDisplay = isTop1 ? "🥇" : isTop2 ? "🥈" : isTop3 ? "🥉" : `#${index + 1}`;

                        return (
                          <div 
                            key={record.id}
                            className={`p-3 rounded-xl border flex items-center justify-between gap-4 transition-all duration-300 ${
                              isTop1 
                                ? "bg-gradient-to-r from-amber-500/10 to-transparent border-amber-500/30 shadow-md shadow-amber-500/5 hover:border-amber-400/40" 
                                : isTop2 
                                ? "bg-gradient-to-r from-gray-300/5 to-transparent border-gray-400/25 hover:border-gray-400/45" 
                                : isTop3 
                                ? "bg-gradient-to-r from-amber-700/5 to-transparent border-amber-700/20 hover:border-amber-700/35" 
                                : "bg-gray-950/60 border-gray-900 hover:border-gray-800"
                            }`}
                          >
                            {/* Rank Indicator */}
                            <div className="w-12 flex items-center justify-center font-mono font-extrabold text-sm text-gray-300 shrink-0">
                              <span className={isTop1 ? "text-lg scale-110" : isTop2 ? "text-base" : "text-xs text-gray-500"}>
                                {rankDisplay}
                              </span>
                            </div>

                            {/* User & Plant info row */}
                            <div className="flex-1 flex items-center gap-3 min-w-0">
                              <div className="shrink-0 flex items-center">
                                {avatarElement}
                              </div>
                              <div className="space-y-0.5 min-w-0">
                                <span className="font-extrabold text-white text-xs sm:text-sm block truncate flex items-center gap-1.5 leading-none">
                                  {record.userName}
                                  {isTop1 && (
                                    <span className="text-[8px] bg-amber-500/20 text-amber-300 px-1 py-0.5 rounded font-mono font-black uppercase">
                                      CHAMPION
                                    </span>
                                  )}
                                </span>
                                <span className="text-gray-400 text-[10px] block truncate font-mono pt-1">
                                  "{record.plantName}" &middot; <span className="text-gray-500">{record.strainName}</span>
                                </span>
                              </div>
                            </div>

                            {/* Potency metrics columns */}
                            <div className="w-24 text-right flex-shrink-0">
                              <span className="text-[9px] text-gray-500 block font-mono uppercase">Stärke</span>
                              <span className="text-xs sm:text-sm font-black text-purple-400 font-mono">
                                {record.potencyPct}% <span className="text-[9px] text-purple-500">THC</span>
                              </span>
                            </div>

                            {/* Yield metrics columns */}
                            <div className="w-24 text-right flex-shrink-0">
                              <span className="text-[9px] text-gray-500 block font-mono uppercase">Ertrag</span>
                              <span className="text-xs sm:text-sm font-black text-lime-400 font-mono">
                                {record.yieldGrams}g
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ----------------- TAB content: GROW-SIMULATOR (SANDBOX LABOR) ----------------- */}
            {activeTab === "simulator" && (
              <div className="p-6 space-y-6 flex-1 flex flex-col overflow-y-auto max-h-[600px] scrollbar-thin scrollbar-thumb-gray-800 scrollbar-track-transparent">
                <div className="bg-gradient-to-r from-purple-950/40 via-gray-950 to-emerald-950/20 border border-purple-500/30 rounded-2xl p-5 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 z-10">
                    <span className="text-[9px] uppercase font-mono tracking-widest text-purple-400 font-extrabold bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                      Zucht-Laboratorium & Prognose-Rechner 🧪
                    </span>
                    <h4 className="text-white font-black text-lg flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-purple-400 animate-pulse" /> CANNA°SIM LABOR-SANDBOX
                    </h4>
                    <p className="text-gray-300 text-xs max-w-xl leading-relaxed">
                      Experimentiere risikofrei im Labor! Simuliere den kompletten Lebenszyklus eines Canna°gotshis basierend auf Klima-Parametern, Düngemengen & Pflegerhythmen.
                    </p>
                  </div>
                  <div className="shrink-0 z-10 self-start md:self-center">
                    <span className="text-xs bg-purple-950/50 text-purple-300 border border-purple-500/20 px-3 py-1.5 rounded-xl font-mono flex items-center gap-1.5">
                      🔬 Sandbox-Modus (Keine Echtzeitkosten)
                    </span>
                  </div>
                  <div className="absolute right-0 top-0 w-44 h-44 bg-purple-500/5 blur-3xl pointer-events-none rounded-full" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Column: Input Parameter Controllers (5 cols) */}
                  <div className="lg:col-span-5 space-y-5 bg-gray-950/40 border border-gray-850 p-5 rounded-2xl">
                    <h5 className="text-sm font-black font-mono text-purple-300 border-b border-gray-900 pb-2 flex items-center gap-2">
                      🛠️ Simulations-Parameter
                    </h5>

                    {/* Sorte Selector */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-mono font-bold text-gray-400 block">Genetik / Sorte</label>
                      <select 
                        value={simStrainId}
                        onChange={(e) => { playRetroSound("click"); setSimStrainId(e.target.value); }}
                        className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 transition-colors cursor-pointer"
                      >
                        {AVAILABLE_STRAINS.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.type} - Opt. Licht: {s.optimalLight}%)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Temperature Slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono font-bold text-gray-400">
                        <span>Mittlere Temperatur</span>
                        <span className={`font-mono font-extrabold ${simTemp >= 21 && simTemp <= 27 ? 'text-lime-400' : 'text-amber-400'}`}>
                          {simTemp}°C {simTemp < 18 ? "❄️" : simTemp > 30 ? "🔥" : "💚"}
                        </span>
                      </div>
                      <input 
                        type="range"
                        min="15"
                        max="35"
                        value={simTemp}
                        onChange={(e) => setSimTemp(Number(e.target.value))}
                        className="w-full accent-purple-500 cursor-pointer h-1.5 bg-gray-900 rounded-lg appearance-none"
                      />
                      <p className="text-[9px] text-gray-500 italic">Optimal: 21°C - 27°C. Extreme Temperaturen hemmen das Wachstum.</p>
                    </div>

                    {/* Humidity Slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono font-bold text-gray-400">
                        <span>Luftfeuchtigkeit (RH)</span>
                        <span className="text-purple-400 font-mono font-extrabold">{simHumidity}%</span>
                      </div>
                      <input 
                        type="range"
                        min="30"
                        max="90"
                        value={simHumidity}
                        onChange={(e) => setSimHumidity(Number(e.target.value))}
                        className="w-full accent-purple-500 cursor-pointer h-1.5 bg-gray-900 rounded-lg appearance-none"
                      />
                      <p className="text-[9px] text-gray-500 italic">Zu trocken schadet Keimlingen. Zu feucht in Blüte begünstigt Schimmel (Budrot)!</p>
                    </div>

                    {/* Light Level Slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono font-bold text-gray-400">
                        <span>Lichtintensität (PPFD)</span>
                        <span className="text-purple-400 font-mono font-extrabold">{simLightLevel}%</span>
                      </div>
                      <input 
                        type="range"
                        min="10"
                        max="100"
                        value={simLightLevel}
                        onChange={(e) => setSimLightLevel(Number(e.target.value))}
                        className="w-full accent-purple-500 cursor-pointer h-1.5 bg-gray-900 rounded-lg appearance-none"
                      />
                      <p className="text-[9px] text-gray-500 italic">Sollte an die optimale Lichtaufnahme der Genetik angepasst werden.</p>
                    </div>

                    {/* Grid of Two parameters */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Photoperiod Select */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-mono font-bold text-gray-400 block">Beleuchtungszeit</label>
                        <select 
                          value={simLightHours}
                          onChange={(e) => { playRetroSound("click"); setSimLightHours(Number(e.target.value)); }}
                          className="w-full bg-gray-900 border border-gray-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500 cursor-pointer"
                        >
                          <option value="12">12/12 h (Blüte)</option>
                          <option value="18">18/6 h (Veg-Phase)</option>
                          <option value="24">24/0 h (Dauerlicht)</option>
                        </select>
                      </div>

                      {/* Water Interval Select */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-mono font-bold text-gray-400 block">Gieß-Intervall</label>
                        <select 
                          value={simWaterInterval}
                          onChange={(e) => { playRetroSound("click"); setSimWaterInterval(Number(e.target.value)); }}
                          className="w-full bg-gray-900 border border-gray-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500 cursor-pointer"
                        >
                          <option value="1">Täglich</option>
                          <option value="2">Alle 2 Tage</option>
                          <option value="3">Alle 3 Tage</option>
                          <option value="4">Alle 4 Tage</option>
                        </select>
                      </div>
                    </div>

                    {/* Nutrient Type Select */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-mono font-bold text-gray-400 block">Düngung & Nährstoffe</label>
                      <select 
                        value={simNutrientType}
                        onChange={(e) => { playRetroSound("click"); setSimNutrientType(e.target.value as any); }}
                        className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 cursor-pointer"
                      >
                        <option value="none">Kein Dünger (Mangelernährung)</option>
                        <option value="balanced">Ausgewogener Mischdünger</option>
                        <option value="aggressive">Aggressives Leistungsschema</option>
                        <option value="burning">Maximale Überdüngung (Burn)</option>
                      </select>
                    </div>

                    {/* Extras */}
                    <div className="space-y-2.5 pt-1">
                      <label className="text-[10px] uppercase font-mono font-bold text-gray-400 block">Zucht-Modifikatoren</label>
                      
                      <label className="flex items-center gap-2.5 cursor-pointer text-xs text-gray-300">
                        <input 
                          type="checkbox"
                          checked={simLST}
                          onChange={(e) => { playRetroSound("click"); setSimLST(e.target.checked); }}
                          className="rounded border-gray-800 text-purple-600 focus:ring-purple-500 accent-purple-500 w-4 h-4 cursor-pointer"
                        />
                        <div className="leading-tight">
                          <span className="font-extrabold text-white block">Low Stress Training (LST)</span>
                          <span className="text-[9px] text-gray-500">Pflanzen herunterbinden für massiven Mehrertrag.</span>
                        </div>
                      </label>

                      <label className="flex items-center gap-2.5 cursor-pointer text-xs text-gray-300">
                        <input 
                          type="checkbox"
                          checked={simCo2}
                          onChange={(e) => { playRetroSound("click"); setSimCo2(e.target.checked); }}
                          className="rounded border-gray-800 text-purple-600 focus:ring-purple-500 accent-purple-500 w-4 h-4 cursor-pointer"
                        />
                        <div className="leading-tight">
                          <span className="font-extrabold text-white block">CO2 Kohlendioxid-Booster</span>
                          <span className="text-[9px] text-gray-500">Beschleunigt Reifezeit & erhöht Blütenpotenz.</span>
                        </div>
                      </label>
                    </div>

                    {/* Action button */}
                    <button 
                      onClick={runGrowSimulation}
                      disabled={isSimulating}
                      className="w-full py-3 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all font-mono flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-purple-950/20"
                    >
                      {isSimulating ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" /> Simulation berechnen...
                        </>
                      ) : (
                        <>
                          <TrendingUp className="w-4 h-4" /> Laborsimulation starten ⚡
                        </>
                      )}
                    </button>
                  </div>

                  {/* Right Column: Outcomes, Charts & Logs (7 cols) */}
                  <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
                    {!simSummary ? (
                      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-950/20 border border-dashed border-purple-500/10 rounded-2xl text-center space-y-4 min-h-[400px]">
                        <div className="w-16 h-16 bg-purple-500/5 border border-purple-500/20 rounded-2xl flex items-center justify-center text-purple-400">
                          <Sliders className="w-8 h-8 animate-pulse" />
                        </div>
                        <div className="space-y-1.5">
                          <h6 className="text-white text-sm font-black tracking-tight uppercase">Bereit für den Versuchsaufbau</h6>
                          <p className="text-gray-400 text-xs max-w-sm mx-auto leading-relaxed">
                            Passe die Regler im Laborbereich links an und klicke auf "Laborsimulation starten", um den 90-Tage Prognosetest zu berechnen!
                          </p>
                        </div>
                        <div className="text-[10px] text-gray-500 font-mono bg-purple-950/10 border border-purple-500/10 px-3 py-1.5 rounded-lg">
                          🔍 Probiere verschiedene Beleuchtungsdauern der Blütewoche aus!
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-5 flex-1 flex flex-col">
                        
                        {/* Simulation KPI Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {/* Yield */}
                          <div className="bg-gray-950/60 border border-gray-900 p-3 rounded-xl">
                            <span className="text-[9px] text-gray-500 uppercase font-mono font-bold block">Ertrag (g)</span>
                            <span className="text-xl font-bold font-mono text-lime-400 block mt-0.5">{simSummary.finalYield}g</span>
                            <span className="text-[9px] text-gray-400 block mt-0.5 truncate">{simSummary.rating}</span>
                          </div>

                          {/* Potency */}
                          <div className="bg-gray-950/60 border border-gray-900 p-3 rounded-xl">
                            <span className="text-[9px] text-gray-500 uppercase font-mono font-bold block">Wirkstoff</span>
                            <span className="text-xl font-bold font-mono text-purple-400 block mt-0.5">
                              {simSummary.finalPotency}% <span className="text-[9px] text-purple-500">THC</span>
                            </span>
                            <span className="text-[9px] text-gray-400 block mt-0.5 truncate">Terpen-Anteil</span>
                          </div>

                          {/* Duration */}
                          <div className="bg-gray-950/60 border border-gray-900 p-3 rounded-xl">
                            <span className="text-[9px] text-gray-500 uppercase font-mono font-bold block">Zuchtzeit</span>
                            <span className="text-xl font-bold font-mono text-white block mt-0.5">{simSummary.days} Tage</span>
                            <span className="text-[9px] text-gray-400 block mt-0.5 truncate">Gesamter Zyklus</span>
                          </div>

                          {/* Avg Health */}
                          <div className="bg-gray-950/60 border border-gray-900 p-3 rounded-xl">
                            <span className="text-[9px] text-gray-500 uppercase font-mono font-bold block">Ø Vitalität</span>
                            <span className={`text-xl font-bold font-mono block mt-0.5 ${simSummary.avgHealth >= 80 ? 'text-lime-400' : simSummary.avgHealth >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                              {simSummary.avgHealth}%
                            </span>
                            <span className="text-[9px] text-gray-400 block mt-0.5 truncate">Stressfaktor-Mittel</span>
                          </div>
                        </div>

                        {/* Garry Laboratory opinion card */}
                        <div className="bg-purple-950/10 border border-purple-500/20 p-4 rounded-xl space-y-1">
                          <span className="text-[9px] font-mono font-extrabold uppercase text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded">Laborbericht</span>
                          <h6 className="text-xs font-black text-white pt-1">{simSummary.rating}</h6>
                          <p className="text-xs text-gray-300 leading-relaxed italic">"{simSummary.grade}"</p>
                        </div>

                        {/* Interactive Recharts Graph Display */}
                        {simChartData.length > 0 && (
                          <div className="bg-gray-950 p-4 rounded-xl border border-gray-900">
                            <h6 className="text-[10px] uppercase font-mono font-bold text-gray-400 mb-3 flex items-center justify-between">
                              <span>📈 Parameterkurve über Zeitkraft (Tage)</span>
                              <span className="text-purple-400">Verfolgung vitaler Kräfte</span>
                            </h6>
                            
                            <div className="w-full h-44 my-1">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={simChartData} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
                                  <CartesianGrid stroke="#111827" strokeDasharray="3 3" />
                                  <XAxis dataKey="day" stroke="#4b5563" fontSize={9} />
                                  <YAxis stroke="#4b5563" fontSize={9} domain={[0, 100]} />
                                  <Tooltip 
                                    contentStyle={{ backgroundColor: '#030712', borderColor: '#1f2937', borderRadius: '8px' }}
                                    labelStyle={{ color: '#9ca3af', fontFamily: 'monospace', fontSize: '10px' }}
                                    itemStyle={{ fontSize: '11px' }}
                                  />
                                  <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                                  <Line type="monotone" dataKey="Wachstum" stroke="#a3e635" strokeWidth={2} dot={false} name="Wachstum %" />
                                  <Line type="monotone" dataKey="Gesundheit" stroke="#22c55e" strokeWidth={2} dot={false} name="Vitalität" />
                                  <Line type="monotone" dataKey="Feuchtigkeit" stroke="#3b82f6" strokeWidth={1} strokeDasharray="3 3" dot={false} name="Befeuchtg." />
                                  <Line type="monotone" dataKey="Stickstoff" stroke="#a855f7" strokeWidth={1} dot={false} name="N Stickstoff" />
                                  <Line type="monotone" dataKey="Phosphor" stroke="#f43f5e" strokeWidth={1} dot={false} name="P Phosphor" />
                                  <Line type="monotone" dataKey="Kalium" stroke="#fbbf24" strokeWidth={1} dot={false} name="K Kalium" />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {/* Interactive monospaced telemetry terminal logs */}
                        <div className="bg-gray-950/80 border border-gray-900 rounded-xl overflow-hidden p-3 space-y-2 flex-1 flex flex-col justify-between">
                          <h6 className="text-[10px] uppercase font-mono font-bold text-gray-400 flex items-center justify-between border-b border-gray-900 pb-1.5 font-mono">
                            <span>📡 Simulator-Protokoll</span>
                            <span className="text-purple-400 font-mono animate-pulse">LIVE FEED</span>
                          </h6>
                          <div className="h-32 overflow-y-auto font-mono text-[10px] text-purple-400/90 leading-relaxed scrollbar-thin scrollbar-thumb-gray-800 space-y-1">
                            {simSummary.logs.map((logStr, i) => {
                              const isErr = logStr.includes("💀") || logStr.includes("⚠️");
                              const isSuccessLine = logStr.includes("🏆") || logStr.includes("🌱") || logStr.includes("🪴") || logStr.includes("🌸");
                              return (
                                <div 
                                  key={i} 
                                  className={`border-l pl-2 py-0.5 truncate font-mono ${
                                    isErr 
                                      ? 'border-red-500/50 text-red-400 bg-red-950/5' 
                                      : isSuccessLine
                                      ? 'border-lime-500/40 text-lime-400 bg-lime-950/5'
                                      : 'border-purple-500/20 text-purple-300'
                                  }`}
                                >
                                  {logStr}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* ----------------- REIFE / CONGRATULATIONS STATE ----------------- */}
      {gameState === "harvest" && plant && (
        <div className="p-8 max-w-xl mx-auto text-center space-y-6">
          <div className="w-24 h-24 bg-lime-500/10 border-2 border-lime-400 text-lime-400 rounded-full mx-auto flex items-center justify-center animate-bounce">
            <Award className="w-12 h-12" />
          </div>

          <div>
            <span className="text-xs uppercase font-mono text-gray-400">Glückwunsch, Meister-Grower!</span>
            <h4 className="text-3xl font-black text-lime-400 mt-1">Die Ernte ist vollendet!</h4>
            <p className="text-gray-400 text-sm mt-2">
              Du hast deine canna°gotshi namens <strong className="text-white">"{plant.name}"</strong> erfolgreich durch alle Phasen des Lebenszyklus gepflegt.
            </p>
          </div>

          {/* Stats Box */}
          <div className="bg-gray-950 p-6 rounded-2xl border border-gray-800 grid grid-cols-2 gap-4 divide-x divide-gray-800">
            <div>
              <span className="text-[10.5px] uppercase font-mono text-gray-500 block">Netto-Ertrag (Buds)</span>
              <span className="text-3xl font-black text-white block mt-1 font-mono">{plant.harvestYieldGrams}g</span>
              <span className="text-[10px] text-gray-400 block mt-1">Schnitt & Trockenbeutel</span>
            </div>
            <div>
              <span className="text-[10.5px] uppercase font-mono text-gray-500 block">Bud-Wirkstoffgehalt</span>
              <span className="text-3xl font-black text-lime-400 block mt-1 font-mono">{plant.harvestPotencyPct}%</span>
              <span className="text-[10px] text-gray-400 block mt-1">THC/Terpen-Reinheit</span>
            </div>
          </div>

          <p className="text-xs text-gray-500 italic">
            "Erlesene Genetik! Das Ergebnis bester Pflege, N-P-K Mischungen und harmonischem Musik-Vibes." - Grow Ganja Garry.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row gap-3">
            <button 
              onClick={handleReset}
              className="flex-1 py-3 bg-lime-400 hover:bg-lime-300 text-black font-bold rounded-xl cursor-pointer transition-all"
            >
              Starte einen neuen Grow!
            </button>
            <a 
              href="#earlyaccess"
              className="flex-1 py-3 bg-gray-900 hover:bg-gray-800 border border-gray-800 text-white font-bold rounded-xl transition-all"
            >
              Early Access sichern
            </a>
          </div>
        </div>
      )}

      {/* Dynamic Animated Level-Up Celebration Modal Box */}
      {levelUpBanner && levelUpBanner.show && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-gradient-to-br from-purple-950 via-gray-950 to-emerald-950 p-6 rounded-3xl border border-purple-500/30 text-center max-w-sm w-full relative shadow-2xl overflow-hidden">
            {/* Ambient pulsed rays */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.15),transparent_60%)] animate-pulse pointer-events-none" />
            
            <div className="w-16 h-16 bg-purple-500/10 border border-purple-400 text-purple-400 rounded-2xl mx-auto flex items-center justify-center mb-5">
              <Zap className="w-8 h-8 animate-bounce" />
            </div>

            <span className="text-[9px] uppercase font-mono tracking-widest text-purple-400 font-extrabold bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
              Stufenaufstieg!
            </span>

            <h3 className="text-2xl font-black text-white mt-3.5 tracking-tight">STUFE {levelUpBanner.level}</h3>
            <p className="text-lime-400 font-mono font-bold text-xs mt-1">
              "{getTitleForLevel(levelUpBanner.level)}"
            </p>

            <div className="text-gray-300 text-xs mt-4 leading-relaxed bg-gray-900/60 p-4 rounded-xl border border-gray-800 text-left space-y-2">
              <strong className="text-purple-300 block mb-1">🔓 Neue Freischaltungen:</strong>
              {levelUpBanner.level === 2 && (
                <>
                  <div className="text-[11px]">✨ <b>Amnesia Haze</b> Sorte im Growroom!</div>
                  <div className="text-[11px]">🌬️ <b>AirFlow X</b> Kohlefilter freigeschaltet!</div>
                </>
              )}
              {levelUpBanner.level === 3 && (
                <>
                  <div className="text-[11px]">💜 <b>Purple Kush</b> Sorte freigeschaltet!</div>
                  <div className="text-[11px]">💧 <b>AeroDrip-Pro</b> Tropfsystem verfügbar!</div>
                  <div className="text-[11px]">❤️ <b>Pflanzenheilung:</b> +2 Vitalität täglich regenerieren!</div>
                </>
              )}
              {levelUpBanner.level === 4 && (
                <>
                  <div className="text-[11px]">🍋 <b>Super Lemon Haze</b> Sorte freigeschaltet!</div>
                  <div className="text-[11px]">🧪 <b>CannaPH™ Digital-Regler</b> im Shop verfügbar!</div>
                  <div className="text-[11px]">🪩 <b>Ganja-Discokugel</b> im Shop freigeschaltet!</div>
                  <div className="text-[11px]">🎁 <b>Zuchtförderung:</b> +300 Coin Bonus erhalten!</div>
                </>
              )}
              {levelUpBanner.level === 5 && (
                <>
                  <div className="text-[11px]">🦍 <b>Gorilla Glue #4</b> Sorte freigeschaltet!</div>
                  <div className="text-[11px]">🏆 <b>24-Karat Blattgold-Topf</b> Kosmetik verfügbar!</div>
                  <div className="text-[11px]">🔥 <b>Großmeister-Rabatt:</b> Permanent -20% im Shop!</div>
                </>
              )}
              {levelUpBanner.level > 5 && (
                <>
                  <div className="text-[11px]">⭐ Champion-Wachtumskraft weiter verstärkt!</div>
                </>
              )}
            </div>

            <button
              onClick={() => {
                setLevelUpBanner(null);
                playRetroSound("click");
              }}
              className="mt-5 w-full py-2.5 bg-purple-500 hover:bg-purple-400 active:bg-purple-700 text-white text-[11px] uppercase font-mono font-black rounded-xl transition-all shadow-lg hover:scale-[1.01] cursor-pointer"
            >
              Absolut Legendär!
            </button>
          </div>
        </div>
      )}

      {/* ----------------- INTERACTIVE TUTORIAL / WORKSHOP PANEL ----------------- */}
      {tutorialStep !== null && (
        <div className="border-t border-lime-500/30 bg-gray-950 p-6 flex flex-col md:flex-row items-center justify-between gap-6 transition-all relative">
          <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-lime-500 via-emerald-400 to-lime-500 animate-pulse pointer-events-none" />
          
          <div className="flex items-start gap-4 flex-1">
            <div className="w-14 h-14 bg-lime-500/10 border-2 border-lime-400 rounded-xl flex items-center justify-center text-3xl font-bold p-1 animate-pulse shrink-0">
              🌿
            </div>
            
            <div className="space-y-1.5 text-left">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono bg-lime-500 text-black px-1.5 py-0.5 rounded font-black">
                  Coach Garry
                </span>
                <span className="text-gray-400 text-xs font-mono font-bold">
                  Schritt {tutorialStep + 1} von 7
                </span>
              </div>
              
              <h4 className="text-white font-bold text-base tracking-tight">
                {(() => {
                  switch(tutorialStep) {
                    case 0: return "Willkommen im Labor! 🎓";
                    case 1: return "Samen aussäen 🌱";
                    case 2: return "Die Vitalwerte verstehen ❤️";
                    case 3: return "Perfekte Hydration 💧";
                    case 4: return "Lichtspektrum drosseln 💡";
                    case 5: return "Die Zeit vorspulen (Simulations-Tick) ⏳";
                    case 6: return "Du bist bereit! 🏆";
                    default: return "Akademie-Guide";
                  }
                })()}
              </h4>
              
              <p className="text-gray-300 text-sm leading-relaxed font-sans max-w-2xl font-medium">
                {(() => {
                  switch(tutorialStep) {
                    case 0: return "Yo Grower! Ich bin Garry, dein canna°gotshi© Coach. Ich lerne dir die absolute Gärtner-Kunst! Lass uns gemeinsam deinen allerersten Samen aussäen und züchten. Bereit für dein grünes Abenteuer?";
                    case 1: return "Wähle am besten Northern Lights (Indica) – sie ist extrem robust und fehlerverzeihend! Verpasse deiner kleinen Pflanze einen einzigartigen Kosenamen und drücke dann auf 'Let's Grow!', um sie keimen zu lassen.";
                    case 2: return "Perfekt ausgesät! 🥳 Der Samen liegt nun im angenehmen Humus auf Tag 1. Oben am Bedienpanel siehst du die Tabs deiner Growbox. Wechsel jetzt oben auf den Reiter 'Pflege'!";
                    case 3: return "Unter diesem Reiter findest du deine Ausrüstung! Hanf liebt einen feuchten Boden. Lass uns die Erde für den künftigen Keimling bewässern – klicke auf die blaue Schaltfläche 'Wässern (+30%)'!";
                    case 4: return "Ausgezeichnet! Die Erde hat nun Feuchtigkeit. Nun müssen wir das LED-Sonne-Wachstumslicht drosseln. Für unsere Sorte in der Keimungsphase sind exakt 50% ideal. Drücke auf '50%' Lichtleistung.";
                    case 5: return "Licht und Feuchtigkeit eingestellt! Aber Cannabis wächst über Tage hinweg. Um den nächsten Tag zu simulieren, drücke links auf den prominenten Hebel: 'Nächster Tag'!";
                    case 6: return "Hut ab, Grower! Der Samen ist erfolgreich gekeimt – Tag 2 hat begonnen! Du hast gelernt, wie man Pflanzen säht, füttert, drosselt und Zeit vergehen lässt. Du bist bereit für die weite Ganja-Welt!";
                    default: return "";
                  }
                })()}
              </p>
              
              <div className="flex items-center gap-1.5 text-xs text-lime-400 font-mono pt-1">
                <span className="animate-ping font-extrabold font-mono">👉</span> 
                <span className="font-bold">
                  {(() => {
                    switch(tutorialStep) {
                      case 0: return "Klicke unten rechts auf 'LOS GEHT'S!', um das Tutorial zu beginnen.";
                      case 1: return "Wähle 'Northern Lights' aus, gib ihr einen Wunschnamen und klicke auf 'Let's Grow!'";
                      case 2: return "Klicke im rechten Bedienbereich auf das Tab 'Pflege' (Care).";
                      case 3: return "Drücke auf die blaue Schaltfläche 'Wässern (+30%)'!";
                      case 4: return "Wähle bei LED-Beleuchtungsstärke genau '50%' aus!";
                      case 5: return "Drücke links auf das farbige Bedienfeld: 'Nächster Tag'!";
                      case 6: return "Klicke rechts auf 'Tutorial abschließen 🎉' um 50 GVC & 100 EP Prämie zu sichern!";
                      default: return "";
                    }
                  })()}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex md:flex-col items-stretch gap-2 w-full md:w-auto shrink-0">
            {tutorialStep === 0 && (
              <button 
                onClick={() => {
                  playRetroSound("click");
                  setTutorialStep(1);
                }}
                className="py-3 px-5 bg-lime-400 hover:bg-lime-300 active:bg-lime-600 text-black font-black uppercase text-xs font-mono rounded-xl transition-all shadow-md hover:scale-[1.02] cursor-pointer"
              >
                LOS GEHT'S! 👉
              </button>
            )}
            
            {tutorialStep === 6 && (
              <button 
                onClick={async () => {
                  playRetroSound("level");
                  // Award reward
                  await addRewards(100, 50, "Abschluss der canna°gotshi© Akademie");
                  setTutorialStep(null);
                }}
                className="py-3 px-5 bg-gradient-to-r from-lime-500 to-emerald-600 hover:from-lime-400 hover:to-emerald-500 text-black font-black uppercase text-xs font-mono rounded-xl transition-all shadow-md hover:scale-[1.02] cursor-pointer animate-pulse"
              >
                Tutorial beenden 🎉
              </button>
            )}
            
            {tutorialStep > 0 && tutorialStep < 6 && (
              <button 
                onClick={() => {
                  playRetroSound("click");
                  setTutorialStep(prev => prev !== null ? prev + 1 : null);
                }}
                className="py-3 px-4 bg-gray-900 hover:bg-gray-800 text-gray-300 font-mono text-[10px] sm:text-xs rounded-xl border border-gray-800 transition-all cursor-pointer"
              >
                Schritt überspringen ⏭️
              </button>
            )}

            <button 
              onClick={() => {
                playRetroSound("click");
                setTutorialStep(null);
              }}
              className="py-2.5 px-4 bg-red-950/20 hover:bg-red-900/20 text-red-400 font-mono text-[10px] sm:text-xs rounded-xl border border-red-500/10 hover:border-red-500/20 transition-all cursor-pointer"
            >
              Abbrechen ❌
            </button>
          </div>
        </div>
      )}

      {/* Daily Reward Modal Integration */}
      <DailyRewardModal
        user={user}
        token={token}
        onUpdateProfile={(updatedUser) => {
          if (onUpdateUser) onUpdateUser(updatedUser);
        }}
        isOpen={isDailyRewardOpen}
        onClose={() => setIsDailyRewardOpen(false)}
        onAddNotification={addDbNotification}
      />

      {/* Firebase Console Modal Integration */}
      {showFirebaseConsole && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="w-full max-w-5xl my-8">
            <FirebaseConsole onClose={() => setShowFirebaseConsole(false)} />
          </div>
        </div>
      )}

    </div>
  );
}
