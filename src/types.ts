/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GrowStage = 'seed' | 'seedling' | 'vegetative' | 'flowering' | 'harvested';

export interface Strain {
  id: string;
  name: string;
  type: 'Sativa' | 'Indica' | 'Hybrid';
  difficulty: 'Einfach' | 'Mittel' | 'Pro';
  growRateModifier: number;
  optimalLight: number; // e.g. 80 meaning 80% light
  description: string;
  flavorProfile: string;
  personality: string;
}

export interface PlantState {
  strainId: string;
  name: string;
  stage: GrowStage;
  ageDays: number;
  growthPercentage: number; // 0 to 100 per stage
  health: number; // 0 to 100
  moisture: number; // 0 to 100 (optimal: 40-75)
  lightLevel: number; // 0, 25, 50, 75, 100 (optimal matches strain)
  nutrients: {
    nitrogen: number; // N: 0-100
    phosphorus: number; // P: 0-100
    potassium: number; // K: 0-100
  };
  hasLST: boolean; // Low-stress training applied
  totalCareCount: number;
  activeMusic: 'silent' | 'reggae' | 'lofi' | 'classical' | 'metal';
  harvestYieldGrams: number; // calculated at the end
  harvestPotencyPct: number; // calculated based on perfect care
  logs: string[];
  boughtEquipment?: string[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  icon: string;
}

export interface EarlyAccessRegistration {
  id: string;
  email: string;
  nickname: string;
  favoriteStrain: string;
  wantsNewsletter: boolean;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface UserPreferences {
  isAudioEnabled: boolean;
  preferredMusicTheme: string;
  isAmbientEnabled?: boolean;
}

export interface User {
  id: string;
  email: string;
  nickname: string;
  favoriteStrain: string;
  bio: string;
  avatarSeed: string; // seed value for custom generated inline SVG avatar
  totalHarvests: number;
  totalYield: number;
  unlockedStrains?: string[];
  coins?: number;
  xp?: number;
  streakDays?: number;
  lastLoginDate?: string;
  savedGame?: SavedGameState | null;
  preferences?: UserPreferences;
}

export interface SavedGameState {
  plant: PlantState | null;
  achievements: Achievement[];
}

export interface HarvestRecord {
  id: string;
  userId: string;
  userName: string;
  plantName: string;
  strainId: string;
  strainName: string;
  yieldGrams: number;
  potencyPct: number;
  harvestedAt: any;
}

