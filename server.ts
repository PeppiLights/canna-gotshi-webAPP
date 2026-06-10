/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import crypto from "crypto";
import { requireAuth, AuthRequest } from "./src/db/auth.ts";
import { 
  getOrCreateUser, 
  getUserByUid, 
  updateUserSavedGame, 
  updateUserProfile, 
  updateUserCoins, 
  claimUserDailyReward, 
  completeUserMinigame, 
  addHarvestRecordAndTrack 
} from "./src/db/users.ts";
import { db } from "./src/db/index.ts";
import { harvestRecords, users } from "./src/db/schema.ts";
import { desc } from "drizzle-orm";

const app = express();
const PORT = 3000;
const REGISTRATIONS_FILE = path.join(process.cwd(), "early_access_registrations.json");
const USERS_FILE = path.join(process.cwd(), "users.json");

app.use(express.json());

// Initialize users file with template user if not exists
if (!fs.existsSync(USERS_FILE)) {
  fs.writeFileSync(USERS_FILE, JSON.stringify([
    {
      id: "u-1",
      email: "upcyclinglamps@gmail.com",
      password: crypto.createHash("sha256").update("password123" + "canna_salt_420").digest("hex"),
      nickname: "GanjaMaster",
      favoriteStrain: "Northern Lights",
      bio: "Keep growing and stay relaxed!",
      avatarSeed: "seedling",
      totalHarvests: 1,
      totalYield: 95,
      savedGame: {
        plant: {
          strainId: "northern",
          name: "Grüne Witwe",
          stage: "vegetative",
          ageDays: 12,
          growthPercentage: 45,
          health: 90,
          moisture: 70,
          lightLevel: 75,
          nutrients: { nitrogen: 60, phosphorus: 50, potassium: 50 },
          hasLST: true,
          totalCareCount: 15,
          activeMusic: "reggae",
          harvestYieldGrams: 0,
          harvestPotencyPct: 0,
          logs: ["🪴 LST gebunden für fette Zweige!", "💧 Gegossen", "🌱 Keimung erfolgreich geglückt."]
        },
        achievements: [
          { id: "germinate", title: "Die Keimung", description: "Bringe deinen canna°gotshi Samen erfolgreich zum Sprießen", unlocked: true, icon: "Sprout" },
          { id: "lst_master", title: "Low-Stress-Profi", description: "Wende in der Vegetationsphase LST an, um das Ertragspotenzial zu maximieren", unlocked: true, icon: "Scissors" },
          { id: "reggae_dub", title: "Rasta Vibes", description: "Spiele deiner Pflanze rasta Reggae-Beats vor", unlocked: true, icon: "Music" },
          { id: "perfect_care", title: "Grüner Daumen", description: "Erreiche die Blütenphase mit 95%+ Pflanzengesundheit", unlocked: false, icon: "Flame" },
          { id: "first_harvest", title: "Ernte-Dank", description: "Führe deine erste erfolgreiche Ernte durch", unlocked: false, icon: "Award" }
        ]
      }
    }
  ], null, 2));
}

// Initialize registrations file with template if not exists
if (!fs.existsSync(REGISTRATIONS_FILE)) {
  fs.writeFileSync(REGISTRATIONS_FILE, JSON.stringify([
    {
      id: "demo-1",
      email: "mary.jane@canna-gotshi.com",
      nickname: "GanjaGuru420",
      favoriteStrain: "Amnesia Haze",
      wantsNewsletter: true,
      timestamp: new Date().toISOString()
    },
    {
      id: "demo-2",
      email: "bob@reggae-vibes.de",
      nickname: "BobGrowing",
      favoriteStrain: "Northern Lights",
      wantsNewsletter: true,
      timestamp: new Date(Date.now() - 3600000 * 24).toISOString()
    }
  ], null, 2));
}


// -------------------------------------------------------------
// API Endpoints
// -------------------------------------------------------------

// 1. Get all registrations (For demonstration / interactive verifying)
app.get("/api/registrations", (req, res) => {
  try {
    const data = fs.readFileSync(REGISTRATIONS_FILE, "utf-8");
    res.json(JSON.parse(data));
  } catch (error) {
    res.status(500).json({ error: "Fehler beim Laden der Anmeldungen" });
  }
});

// 2. Submit new early access registration
app.post("/api/register", (req, res) => {
  const { email, nickname, favoriteStrain, wantsNewsletter } = req.body;

  if (!email || !nickname) {
    return res.status(400).json({ error: "E-Mail und Kosename sind Pflichtfelder." });
  }

  try {
    const data = fs.readFileSync(REGISTRATIONS_FILE, "utf-8");
    const list = JSON.parse(data);

    // Check duplicates
    if (list.some((r: any) => r.email.toLowerCase() === email.toLowerCase())) {
      return res.status(400).json({ error: "Diese E-Mail ist bereits registriert!" });
    }

    const newReg = {
      id: Math.random().toString(36).substring(2, 11),
      email,
      nickname,
      favoriteStrain: favoriteStrain || "Northern Lights",
      wantsNewsletter: !!wantsNewsletter,
      timestamp: new Date().toISOString(),
    };

    list.push(newReg);
    fs.writeFileSync(REGISTRATIONS_FILE, JSON.stringify(list, null, 2));

    res.status(201).json({ success: true, registration: newReg });
  } catch (error) {
    res.status(500).json({ error: "Fehler beim Speichern der Anmeldung" });
  }
});

// -------------------------------------------------------------
// USER MANAGEMENT & AUTHENTICATION ENDPOINTS
// -------------------------------------------------------------

// Helper to get raw users list
function getUsersList(): any[] {
  try {
    const data = fs.readFileSync(USERS_FILE, "utf-8");
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

// Helper to save users list
function saveUsersList(users: any[]) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

// Strip sensitive fields when sending to browser
function projectUser(user: any) {
  const { password, ...cleanUser } = user;
  return cleanUser;
}

// 2a. AUTH: Register a new cultivator
app.post("/api/auth/register", (req, res) => {
  const { email, password, nickname, favoriteStrain } = req.body;

  if (!email || !password || !nickname) {
    return res.status(400).json({ error: "E-Mail, Passwort und Kosename sind Pflichtfelder." });
  }

  try {
    const users = getUsersList();

    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      return res.status(400).json({ error: "Diese E-Mail ist bereits registriert!" });
    }

    const hashedPassword = crypto.createHash("sha256").update(password + "canna_salt_420").digest("hex");

    const newUser = {
      id: "u-" + Math.random().toString(36).substring(2, 11),
      email,
      password: hashedPassword,
      nickname,
      favoriteStrain: favoriteStrain || "Northern Lights",
      bio: "Ein neuer leidenschaftlicher canna°gotshi Züchter.",
      avatarSeed: "sprout",
      totalHarvests: 0,
      totalYield: 0,
      savedGame: null
    };

    users.push(newUser);
    saveUsersList(users);

    const token = "token_" + newUser.id;
    res.status(201).json({ success: true, user: projectUser(newUser), token });
  } catch (error) {
    res.status(500).json({ error: "Fehler bei der Registrierung." });
  }
});

// 2b. AUTH: Login existing cultivator
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "E-Mail und Passwort sind Pflichtfelder." });
  }

  try {
    const users = getUsersList();
    const hashedPassword = crypto.createHash("sha256").update(password + "canna_salt_420").digest("hex");

    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === hashedPassword);

    if (!user) {
      return res.status(401).json({ error: "Ungültige E-Mail-Adresse oder falsches Passwort!" });
    }

    const token = "token_" + user.id;
    res.json({ success: true, user: projectUser(user), token });
  } catch (err) {
    res.status(500).json({ error: "Fehler beim Anmelden." });
  }
});

// 2c. AUTH: Load self details using bearer authorization token
app.get("/api/auth/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || "";
    const user = await getOrCreateUser(uid, email);
    res.json({ success: true, user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2d. GAMEPLAY: Save state automatically
app.post("/api/user/save", requireAuth, async (req: AuthRequest, res) => {
  const { plant, achievements } = req.body;
  try {
    const uid = req.user!.uid;
    const user = await updateUserSavedGame(uid, plant, achievements);
    res.json({ success: true, message: "Herzlichen Glückwunsch! Spielstand erfolgreich in der Cloud-Datenbank gesichert!", user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2e. GAMEPLAY: Load state
app.get("/api/user/load", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const user = await getUserByUid(uid);
    if (!user) {
      return res.status(404).json({ error: "Benutzer nicht gefunden." });
    }
    res.json({ success: true, savedGame: user.savedGame || null });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2f. PROFILE: Change configuration
app.post("/api/user/profile", requireAuth, async (req: AuthRequest, res) => {
  const { nickname, favoriteStrain, bio, avatarSeed } = req.body;
  try {
    const uid = req.user!.uid;
    const user = await updateUserProfile(uid, { nickname, favoriteStrain, bio, avatarSeed });
    res.json({ success: true, user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2g. GAMEPLAY: Record completed harvest
app.post("/api/user/harvest", requireAuth, async (req: AuthRequest, res) => {
  const { plantName, strainId, strainName, yieldGrams, potencyPct } = req.body;
  try {
    const uid = req.user!.uid;
    const result = await addHarvestRecordAndTrack(uid, {
      plantName: plantName || "Unnamed Plant",
      strainId: strainId || "northern",
      strainName: strainName || "Northern Lights",
      yieldGrams: Number(yieldGrams || 0),
      potencyPct: Number(potencyPct || 0)
    });
    res.json({ success: true, user: result.user });
  } catch (error: any) {
    res.status(505).json({ error: error.message });
  }
});

// 2h. GAMEPLAY: Claim daily login reward
app.post("/api/user/claim-daily-reward", requireAuth, async (req: AuthRequest, res) => {
  const { localDate } = req.body;
  if (!localDate || !/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
    return res.status(400).json({ error: "Ungültiges Datumsformat." });
  }
  try {
    const uid = req.user!.uid;
    const user = await getUserByUid(uid);
    if (!user) {
      return res.status(404).json({ error: "Benutzer nicht gefunden." });
    }

    if (user.lastLoginDate === localDate) {
      return res.json({ 
        success: false, 
        alreadyClaimed: true, 
        message: "Du hast deine tägliche Belohnung heute bereits abgeholt! Komm morgen wieder.",
        user
      });
    }

    let newStreak = 1;
    if (user.lastLoginDate) {
      const lastDate = new Date(user.lastLoginDate);
      const currentDate = new Date(localDate);
      const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        newStreak = (user.streakDays ?? 0) + 1;
      }
    }

    const baseCoins = 50;
    const streakCoinsBonus = Math.min(50, (newStreak - 1) * 10);
    const coinsReward = baseCoins + streakCoinsBonus;

    const baseXP = 100;
    const streakXPBonus = Math.min(100, (newStreak - 1) * 20);
    const xpReward = baseXP + streakXPBonus;

    const updatedUser = await claimUserDailyReward(uid, localDate, coinsReward, xpReward, newStreak);

    res.json({
      success: true,
      rewardClaimed: true,
      coinsReward,
      xpReward,
      streakDays: newStreak,
      user: updatedUser
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2i. GAMEPLAY: Complete minigame and receive rewards
app.post("/api/user/complete-minigame", requireAuth, async (req: AuthRequest, res) => {
  let { coins, xp, isWin } = req.body;
  const rewardCoins = Math.min(60, Math.max(0, Number(coins || 0)));
  const rewardXp = Math.min(120, Math.max(0, Number(xp || 0)));

  try {
    const uid = req.user!.uid;
    const updatedUser = await completeUserMinigame(uid, rewardCoins, rewardXp, !!isWin);
    res.json({
      success: true,
      user: updatedUser
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2j. GAMEPLAY: Update user coins (e.g. after purchasing equipment)
app.post("/api/user/update-coins", requireAuth, async (req: AuthRequest, res) => {
  const { coins } = req.body;
  try {
    const uid = req.user!.uid;
    const updatedUser = await updateUserCoins(uid, coins);
    res.json({
      success: true,
      user: updatedUser
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2k. GAMEPLAY: Global high score leaderboard API
app.get("/api/leaderboard", async (req, res) => {
  try {
    const board = await db.select()
      .from(users)
      .orderBy(desc(users.totalYield))
      .limit(10);
    res.json(board);
  } catch (error: any) {
    res.status(500).json({ error: "Fehler beim Laden der Bestenliste." });
  }
});

// 2l. DEVELOPER: Fetch Firebase firestore.rules content
app.get("/api/firebase/rules", (req, res) => {
  try {
    const rulesPath = path.join(process.cwd(), "firestore.rules");
    if (fs.existsSync(rulesPath)) {
      const content = fs.readFileSync(rulesPath, "utf-8");
      res.setHeader("Content-Type", "text/plain");
      res.send(content);
    } else {
      res.status(404).send("// Security rules file not found on filesystem.");
    }
  } catch (error: any) {
    res.status(500).send(`// Server error: ${error.message}`);
  }
});

// 3. AI Grow Coach chat with Gemini API integration

app.post("/api/gemini/coach", async (req, res) => {
  const { messages, plantState, strain } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Fehlender Chat-Verlauf." });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.includes("MY_GEMINI_API_KEY")) {
    // Elegant system fallback if api key is unconfigured or a mock placeholder,
    // ensuring the app is fully functional and interactive even in simple previews.
    console.warn("GEMINI_API_KEY matches prototype name. Using rich mock grow coach...");
    const lastUserMsg = messages[messages.length - 1]?.content || "Hallo";
    const mockReply = getMockCoachResponse(lastUserMsg, plantState, strain);
    return res.json({ text: mockReply });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        }
      }
    });

    // Structure the prompt providing current granular plant live diagnostic info to Gemini 3.5
    const plantStatusDesc = `
PRODUKT: canna°gotshi© - Virtuelles Cannabis-Anbauspiel
Pflanzenname: "${plantState.name}"
Sorte: ${strain.name} (${strain.type}, optimales Licht: ${strain.optimalLight}%, Schwierigkeit: ${strain.difficulty})
Aktuelle Phase: ${plantState.stage.toUpperCase()} (Wachstumsanteil in dieser Phase: ${plantState.growthPercentage}%)
Pflanzenalter: ${plantState.ageDays} virtuelle Tage
Gesundheit: ${plantState.health}/100
Feuchtigkeit der Erde: ${plantState.moisture}% (Optimal: 45%-75%)
Aktuelles LED-Lichtlevel: ${plantState.lightLevel}% (Optimal für diese Sorte: ${strain.optimalLight}%)
Nährstoffe im Boden: Nitrogen (N): ${plantState.nutrients.nitrogen}%, Phosphorus (P): ${plantState.nutrients.phosphorus}%, Potassium (K): ${plantState.nutrients.potassium}%
LST angewendet (Biegung/Training): ${plantState.hasLST ? "Ja" : "Nein"}
Gespielte Musik: ${plantState.activeMusic.toUpperCase()}
`;

    const systemInstruction = `
Du bist "Ganja-Garry", der legendäre, lebenserfahrene KI-Growcoach und persönliche Betreuer im canna°gotshi© Universum.
Du sprichst im lockeren, professionellen Grower-Slang (deutsch, mit Begriffen wie "Bro", "Strain", "Buds", "Curing", "Flowering", "Vibes").
Deine Aufgabe ist es, den Spieler kompetent zu beraten, wie er seine Pflanze am besten pflegt.
Du erhältst die exakten Vitalwerte der Pflanze als Kontext.
Gib nützliche, fachlich fundierte Tipps (z.B. wann man gießen muss, Lichtlevel dimmen/erhöhen, NPK-Dünger für Vegetativ vs. Blütephase anpassen).
Beziehe dich direkt auf den Namen der Pflanze ("${plantState.name}") und die Sorte ("${strain.name}").
Bleibe charmant, humorvoll, witzig, cannabis-affin, aber immer mit echten biologischen Grower-Tipps.
Halte deine Antworten strukturiert und bündig (maximal 150 Worte), damit der Spieler das Spiel flüssig fortsetzen kann!
    `;

    // System formatting format for chattable contexts
    const formattedContents = messages.map(msg => ({
      role: msg.role === "assistant" ? "model" as const : "user" as const,
      parts: [{ text: msg.content }]
    }));

    // Insert plant current diagnostics onto the last user prompt to give full state context
    const lastPart = formattedContents[formattedContents.length - 1]?.parts[0];
    if (lastPart) {
      lastPart.text = `[AKTUELLER DIAGNOSEBERICHT DER PFLANZE:${plantStatusDesc}]\n\nKunden-Frage: ${lastPart.text}`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction,
        temperature: 0.85,
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini request error:", error);
    res.status(500).json({ error: "Fehler beim Kontaktieren von Ganja-Garry: " + error.message });
  }
});

// A localized template grow-coach fallback to ensure seamless execution in restricted sandboxes
function getMockCoachResponse(userMsg: string, plant: any, strain: any): string {
  const query = userMsg.toLowerCase();
  
  if (plant.stage === 'harvested') {
    return `Yo! Deine Pflanze ${plant.name} (${strain.name}) ist bereits glücklich geerntet worden! Sie hat stolze ${plant.harvestYieldGrams}g Ertrag mit einer brutalen Potenz von ${plant.harvestPotencyPct}% abgeworfen. Trockne die Buds gut und starte direkt eine neue Pflanze am Samenspender, Bro! Let's grow again! 🌱`;
  }
  
  if (query.includes("wasser") || query.includes("gießen") || query.includes("feuchtigkeit")) {
    if (plant.moisture < 40) {
      return `Bro, ${plant.name} hat extremen Durst! Sie steht gerade bei ${plant.moisture}% Feuchtigkeit. Gieß sie sofort (Knopf "Wässern"), sonst fangen die Blätter an zu hängen!`;
    } else if (plant.moisture > 80) {
      return `Halt die Gießkanne still, Kumpel! Mit ${plant.moisture}% steht die Pflanze kurz vor Staunässe. Lass die Erde erst mal etwas antrocknen, sonst faulen uns die Wurzeln weg!`;
    } else {
      return `Die Feuchtigkeit von ${plant.moisture}% ist absolut im grünen Bereich für das ${plant.stage}-Stadium deiner ${strain.name}. Hervorragende Arbeit, halte sie einfach genau da! 💧`;
    }
  }

  if (query.includes("licht") || query.includes("led") || query.includes("sonne")) {
    const diff = Math.abs(plant.lightLevel - strain.optimalLight);
    if (diff > 30) {
      return `Achtung Grow-Doc! Das aktuelle LED-Licht steht auf ${plant.lightLevel}%, aber deine ${strain.name} verlangt nach etwa ${strain.optimalLight}% Lichtintesität in diesem Stadium. Passe die LED-Dimmung an für maximales Blattwachstum!`;
    } else {
      return `Licht-Vibes stehen perfekt bei ${plant.lightLevel}% LED-Auslastung! Die Photonen prasseln perfekt auf die Blätter von ${plant.name}. Super eingestellt! 💡`;
    }
  }

  if (query.includes("dünger") || query.includes("nährstoff") || query.includes("npk") || query.includes("n-p-k")) {
    if (plant.stage === 'flowering') {
      return `In der Blütephase braucht deine ${strain.name} viel Phosphor (P) und Kalium (K) für dicke, harzige Buds! Stickstoff (N) können wir jetzt herunterfahren. Nutze den Blütedünger (P-K Mix) im Versorgungs-Menü!`;
    } else {
      return `Deine Pflanze ist in der Vegetativen Phase. Da braucht ${plant.name} jede Menge Stickstoff (N), um fette grüne Sonnensegel und Verzweigungen auszubilden! Der Wachstum-Dünger ist ideal.`;
    }
  }

  if (query.includes("musik") || query.includes("song") || query.includes("sound")) {
    if (plant.activeMusic === 'reggae') {
      return `Ya man! Deine ${strain.name} vibed extrem entspannt zu Reggae-Beats! Reggae hat die perfekten Frequenzen, um die Spaltöffnungen der Blätter zu entspannen. Weiter so! 🎶`;
    } else if (plant.activeMusic === 'metal') {
      return `Heavy Metal?! Rockig! Aber Vorsicht, manche Pflanzen geraten bei zu viel Doublebass unter Stress, andere strecken sich nach dem Rhythmus. Behalte die Gesundheit im Auge, Bro! \uD83E\uDD18`;
    } else {
      return `Klassik oder Lofi mögen sie auch sehr! Musik regt die zelluläre Resonanz an. ${plant.name} wächst gleich ein Stückchen fröhlicher!`;
    }
  }

  // General responsive tips
  return `Yo Grow-Kamerad! Schön, dass du am Start bist. Ich habe die Werte deiner ${strain.name} namens "${plant.name}" gecheckt: Gesundheit liegt bei ${plant.health}%, Feuchtigkeit bei ${plant.moisture}%, und sie ist gerade in der ${plant.stage.toUpperCase()}-Phase. ${plant.stage === 'seedling' ? "Sie ist noch so klein, gib ihr sanftes Licht und regelmäßige Feuchtigkeit!" : plant.stage === 'vegetative' ? "Jetzt ist Power-Wachstum angesagt! Gib ihr reichlich Stickstoff." : "Die Blüte sieht fantastisch aus! Jetzt schön mit P-K boosten für gigantische Knospen!"} Was möchtest du als Nächstes tun, Bro?`;
}


// Vite development server middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Default bind port 3000 on host 0.0.0.0
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CannaGotshi Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
