import { db } from './index.ts';
import { users, harvestRecords } from './schema.ts';
import { eq } from 'drizzle-orm';

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db.insert(users)
      .values({
        uid,
        email,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database query (getOrCreateUser) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const result = await db.select().from(users).where(eq(users.uid, uid));
    if (result.length === 0) return null;
    return result[0];
  } catch (error) {
    console.error("Database query (getUserByUid) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateUserSavedGame(uid: string, plant: any, achievements: any) {
  try {
    const result = await db.update(users)
      .set({
        savedGame: { plant, achievements } as any
      })
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database query (updateUserSavedGame) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateUserProfile(
  uid: string, 
  data: { nickname?: string, favoriteStrain?: string, bio?: string, avatarSeed?: string }
) {
  try {
    const updateData: any = {};
    if (data.nickname !== undefined) updateData.nickname = data.nickname;
    if (data.favoriteStrain !== undefined) updateData.favoriteStrain = data.favoriteStrain;
    if (data.bio !== undefined) updateData.bio = data.bio;
    if (data.avatarSeed !== undefined) updateData.avatarSeed = data.avatarSeed;

    const result = await db.update(users)
      .set(updateData)
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database query (updateUserProfile) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateUserCoins(uid: string, coins: number) {
  try {
    const result = await db.update(users)
      .set({
        coins: Math.max(0, coins)
      })
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database query (updateUserCoins) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function claimUserDailyReward(
  uid: string, 
  localDate: string, 
  coinsReward: number, 
  xpReward: number, 
  newStreak: number
) {
  try {
    const user = await getUserByUid(uid);
    if (!user) throw new Error("User not found");

    const currentCoins = user.coins ?? 100;
    const currentXp = user.xp ?? 0;

    const result = await db.update(users)
      .set({
        coins: currentCoins + coinsReward,
        xp: currentXp + xpReward,
        streakDays: newStreak,
        lastLoginDate: localDate
      })
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database query (claimUserDailyReward) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function completeUserMinigame(
  uid: string, 
  rewardCoins: number, 
  rewardXp: number, 
  healActivePlant: boolean
) {
  try {
    const user = await getUserByUid(uid);
    if (!user) throw new Error("User not found");

    const currentCoins = user.coins ?? 100;
    const currentXp = user.xp ?? 0;

    let savedGame = user.savedGame as any;
    if (healActivePlant && savedGame && savedGame.plant) {
      const prevHealth = savedGame.plant.health || 0;
      savedGame.plant.health = Math.min(100, prevHealth + 20);
      savedGame.plant.logs = [
        "👾 Schädlinge erfolgreich abgewehrt! (+20% Vitalität)",
        ...(savedGame.plant.logs || [])
      ];
    }

    const result = await db.update(users)
      .set({
        coins: currentCoins + rewardCoins,
        xp: currentXp + rewardXp,
        savedGame: savedGame ?? null
      })
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database query (completeUserMinigame) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function addHarvestRecordAndTrack(
  uid: string, 
  data: { plantName: string, strainId: string, strainName: string, yieldGrams: number, potencyPct: number }
) {
  try {
    const user = await getUserByUid(uid);
    if (!user) throw new Error("User not found");

    const nextHarvests = (user.totalHarvests ?? 0) + 1;
    const nextYield = (user.totalYield ?? 0) + Math.round(data.yieldGrams);
    let savedGame = user.savedGame as any;
    if (savedGame) {
      savedGame.plant = null;
    }

    const updatedUser = await db.update(users)
      .set({
        totalHarvests: nextHarvests,
        totalYield: nextYield,
        savedGame: savedGame ?? null
      })
      .where(eq(users.uid, uid))
      .returning();

    const result = await db.insert(harvestRecords)
      .values({
        userId: user.id,
        userName: user.nickname || "Cultivator",
        plantName: data.plantName,
        strainId: data.strainId,
        strainName: data.strainName,
        yieldGrams: data.yieldGrams,
        potencyPct: data.potencyPct,
      })
      .returning();

    return { user: updatedUser[0], record: result[0] };
  } catch (error) {
    console.error("Database transaction (addHarvestRecordAndTrack) failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
