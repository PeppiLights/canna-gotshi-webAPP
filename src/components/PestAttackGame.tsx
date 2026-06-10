/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Play, RotateCcw, AlertTriangle, ShieldAlert, Sparkles, Zap, Bug, Skull, Trophy, Coins, Star } from "lucide-react";
import { User, PlantState } from "../types";
import { db } from "../firebase";
import { doc, setDoc } from "firebase/firestore";

interface Pest {
  id: string;
  type: "mite" | "gnat" | "aphid" | "boss";
  name: string;
  emoji: string;
  x: number; // Percent 0 - 100
  y: number; // Percent 0 - 100
  speed: number;
  health: number;
  maxHealth: number;
  size: number; // px size
}

interface Particle {
  id: string;
  x: number;
  y: number;
  color: string;
  char: string;
  vx: number;
  vy: number;
  life: number; // 0 to 1
}

interface PestAttackGameProps {
  user: User | null;
  token: string | null;
  isAudioEnabled: boolean;
  plant: PlantState | null;
  onUpdateUser?: (user: User) => void;
  onUpdatePlant?: (plant: PlantState) => void;
  onAddNotification?: (title: string, message: string, type: "progress" | "task" | "reward") => void;
}

export default function PestAttackGame({
  user,
  token,
  isAudioEnabled,
  plant,
  onUpdateUser,
  onUpdatePlant,
  onAddNotification
}: PestAttackGameProps) {
  // Game Play States
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [gameProgress, setGameProgress] = useState(0); // 0 to 100 timer progress (seconds elapsed)
  
  // Game parameters
  const [plantHealth, setPlantHealth] = useState(100);
  const [pests, setPests] = useState<Pest[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [sprayCharge, setSprayCharge] = useState(0); // 0 to 100 super weapon
  const [isSprayActive, setIsSprayActive] = useState(false);

  // Rewards tracking
  const [claimedRewards, setClaimedRewards] = useState(false);
  const [coinsReward, setCoinsReward] = useState(0);
  const [xpReward, setXpReward] = useState(0);

  // References for game loop
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeGameRef = useRef<boolean>(false);

  const GAME_DURATION_SEC = 30; // Survive for 30s as a fast exciting mini-game!

  // --- AUDIO SYNTHESIS ENGINE ---
  const playSynthSound = (type: "squash" | "damaged" | "spray" | "shoot" | "victory" | "fail") => {
    if (!isAudioEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const now = audioCtx.currentTime;

      if (type === "shoot") {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.1);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === "squash") {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === "damaged") {
        // Exploding retro low noise
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.setValueAtTime(60, now + 0.05);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === "spray") {
        // Continuous whoosh frequency sweep
        const duration = 0.6;
        for (let i = 0; i < 4; i++) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(1200 - i * 200, now + i * 0.08);
          osc.frequency.exponentialRampToValueAtTime(200, now + i * 0.08 + 0.2);
          gain.gain.setValueAtTime(0.07, now + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.08 + 0.2);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.2);
        }
      } else if (type === "victory") {
        // Joyful 8-bit scale
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "square";
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          gain.connect(audioCtx.destination);
          osc.connect(gain);
          gain.gain.setValueAtTime(0.1, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.08 + 0.2);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.08 + 0.12);
        });
      } else if (type === "fail") {
        // Disappointing retro falling pitch
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(60, now + 0.5);
        gain.connect(audioCtx.destination);
        osc.connect(gain);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.52);
        osc.start(now);
        osc.stop(now + 0.52);
      }
    } catch (e) {
      console.warn("Minigame audio synthesis failed:", e);
    }
  };

  // --- START GAME MATCH ---
  const startNewGame = () => {
    setIsPlaying(true);
    setGameOver(false);
    setGameWon(false);
    setScore(0);
    setWave(1);
    setGameProgress(0);
    setPlantHealth(100);
    setPests([]);
    setParticles([]);
    setSprayCharge(10);
    setClaimedRewards(false);
    lastTimeRef.current = performance.now();
    activeGameRef.current = true;
    
    // Spawn initial wave
    spawnInitialPests();
    
    playSynthSound("shoot");
  };

  const spawnInitialPests = () => {
    const list: Pest[] = [];
    for (let i = 0; i < 3; i++) {
      list.push(generateRandomPest(0.1 + i * 0.25));
    }
    setPests(list);
  };

  const generateRandomPest = (offsetMultiplier = Math.random()): Pest => {
    // Choose side of screen to spawn: 0=top, 1=right, 2=bottom, 3=left
    const side = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    
    if (side === 0) {
      x = Math.round(Math.random() * 100);
      y = -5;
    } else if (side === 1) {
      x = 105;
      y = Math.round(Math.random() * 100);
    } else if (side === 2) {
      x = Math.round(Math.random() * 100);
      y = 105;
    } else {
      x = -5;
      y = Math.round(Math.random() * 100);
    }

    const roll = Math.random();
    let type: "mite" | "gnat" | "aphid" | "boss" = "mite";
    let name = "Spinnmilbe";
    let emoji = "👾";
    let speed = 0.04 + offsetMultiplier * 0.02;
    let health = 1;
    let size = 22;

    if (roll > 0.85) {
      type = "boss";
      name = "Giga-Mutation";
      emoji = "🛸";
      speed = 0.015;
      health = 5;
      size = 38;
    } else if (roll > 0.60) {
      type = "aphid";
      name = "Schildlaus";
      emoji = "🐛";
      speed = 0.025;
      health = 3;
      size = 28;
    } else if (roll > 0.35) {
      type = "gnat";
      name = "Trauermücke";
      emoji = "🦟";
      speed = 0.055;
      health = 1;
      size = 20;
    }

    return {
      id: "pest_" + Math.random().toString(36).substr(2, 9),
      type,
      name,
      emoji,
      x,
      y,
      speed,
      health,
      maxHealth: health,
      size
    };
  };

  const triggerSplatEffect = (x: number, y: number, color: string) => {
    const chars = ["💥", "🥬", "🧪", "*", "•", "✨"];
    const np: Particle[] = [];
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const power = 0.2 + Math.random() * 0.5;
      np.push({
        id: "p_" + Math.random().toString(36).substr(2, 9),
        x,
        y,
        color,
        char: chars[Math.floor(Math.random() * chars.length)],
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: 1
      });
    }
    setParticles(prev => [...prev, ...np]);
  };

  // --- MANUAL SQUASH TAPPING ---
  const handlePestClick = (pestId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isPlaying || gameOver || gameWon) return;

    playSynthSound("shoot");

    setPests(prev => {
      let hitPest: Pest | null = null;
      const nextList = prev.map(p => {
        if (p.id === pestId) {
          hitPest = p;
          const nextHealth = p.health - 1;
          return { ...p, health: nextHealth };
        }
        return p;
      }).filter(p => {
        if (p.id === pestId && p.health <= 0) {
          triggerSplatEffect(p.x, p.y, p.type === "boss" ? "#fb7185" : "#a3e635");
          setScore(s => s + (p.type === "boss" ? 150 : p.type === "aphid" ? 80 : 40));
          setSprayCharge(c => Math.min(100, c + (p.type === "boss" ? 30 : 15)));
          playSynthSound("squash");
          return false;
        }
        return true;
      });

      return nextList;
    });
  };

  // --- ACTIVATE SUPER WEAPON: BIO-SPRAY ---
  const handleBioSpray = () => {
    if (!isPlaying || gameOver || gameWon || sprayCharge < 100) return;

    playSynthSound("spray");
    setIsSprayActive(true);
    setSprayCharge(0);

    setTimeout(() => {
      setIsSprayActive(false);
    }, 450);

    // Blast all active pests!
    setPests(prev => {
      prev.forEach(p => {
        triggerSplatEffect(p.x, p.y, "#22c55e");
        setScore(s => s + 30);
      });
      return [];
    });
  };

  // --- CORE GAME LOOP ---
  useEffect(() => {
    if (!isPlaying || gameOver || gameWon) return;

    const gameLoop = (time: number) => {
      const delta = (time - lastTimeRef.current) / 1000; // secs since last frame
      lastTimeRef.current = time;

      // 1. Advance Game Time Clocks
      setGameProgress(prev => {
        const nextTime = prev + (delta / GAME_DURATION_SEC) * 100;
        if (nextTime >= 100) {
          activeGameRef.current = false;
          handleGameComplete(true);
          return 100;
        }
        return nextTime;
      });

      // 2. Slow passive charge of spray
      setSprayCharge(prev => Math.min(100, prev + delta * 2.5));

      // 3. Move Pests toward plant in center (x: 50%, y: 50%)
      const center_x = 50;
      const center_y = 52;
      let damageAccumulated = 0;

      setPests(prev => {
        let reachedDest = false;
        const list = prev.map(p => {
          const dx = center_x - p.x;
          const dy = center_y - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          // If too close, damage player's plant and spawn splats
          if (dist < 4) {
            reachedDest = true;
            damageAccumulated += p.type === "boss" ? 12 : p.type === "aphid" ? 8 : 4;
            triggerSplatEffect(p.x, p.y, "#ec4899");
            return null; // Cull pest once it bites
          }

          // Otherwise crawl toward center
          const vx = dx / dist;
          const vy = dy / dist;
          
          // Introduce a miniature wave offset pattern inside Trauermücken
          const waveFactorX = p.type === "gnat" ? Math.sin(time / 100) * 0.8 : 0;
          const waveFactorY = p.type === "gnat" ? Math.cos(time / 100) * 0.8 : 0;

          return {
            ...p,
            x: p.x + vx * p.speed * 120 * delta + waveFactorX,
            y: p.y + vy * p.speed * 120 * delta + waveFactorY
          };
        }).filter(Boolean) as Pest[];

        return list;
      });

      // Spawn new pests dynamically
      if (Math.random() < 0.015 + (wave * 0.005)) {
        setPests(prev => {
          if (prev.length < 8) {
            return [...prev, generateRandomPest()];
          }
          return prev;
        });
      }

      // 4. Update Plant Damage
      if (damageAccumulated > 0) {
        playSynthSound("damaged");
        setPlantHealth(prev => {
          const nextHealth = Math.max(0, prev - damageAccumulated);
          if (nextHealth <= 0) {
            activeGameRef.current = false;
            handleGameComplete(false);
          }
          return nextHealth;
        });
      }

      // 5. Update Particles
      setParticles(prev => {
        return prev.map(p => {
          return {
            ...p,
            x: p.x + p.vx * delta * 50,
            y: p.y + p.vy * delta * 50 + (delta * 12), // fall naturally down
            life: p.life - delta * 2.2
          };
        }).filter(p => p.life > 0);
      });

      // Advance waves
      if (Math.floor(time / 6000) % 3 === 0) {
        setWave(w => Math.min(5, Math.ceil(w + 0.05)));
      }

      if (activeGameRef.current) {
        requestRef.current = requestAnimationFrame(gameLoop);
      }
    };

    requestRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isPlaying, gameOver, gameWon, wave]);

  // --- GAME COMPLETED TRIGGERS ---
  const handleGameComplete = (isWin: boolean) => {
    // Dispatch custom browser event to integrate with the Rewards and event tracker
    try {
      window.dispatchEvent(new CustomEvent("pest_game_completed", {
        detail: { score: score, gameWon: isWin }
      }));
    } catch (e) {
      console.warn("Could not dispatch pest_game_completed event:", e);
    }

    if (isWin) {
      setGameWon(true);
      playSynthSound("victory");
      // Calculate earnings base
      const finalCoins = Math.min(50, 20 + Math.round(score / 40));
      const finalXp = Math.min(100, 40 + Math.round(score / 20));
      setCoinsReward(finalCoins);
      setXpReward(finalXp);
    } else {
      setGameOver(true);
      playSynthSound("fail");
      setCoinsReward(5); // consolation
      setXpReward(15);
    }
  };

  // --- SAVE REWARDS IN PROFILE ---
  const claimAndCloseRewards = async () => {
    if (claimedRewards) return;
    setClaimedRewards(true);

    if (user) {
      // Logged in cloud rewarding
      try {
        const userRef = doc(db, "users", user.id);
        const nextCoins = (user.coins || 0) + coinsReward;
        const nextXp = (user.xp || 0) + xpReward;

        const updatedFields = {
          coins: nextCoins,
          xp: nextXp
        };

        await setDoc(userRef, updatedFields, { merge: true });

        if (onUpdateUser) {
          onUpdateUser({
            ...user,
            ...updatedFields
          });
        }
        
        // Optionally restore plant health in database & main game
        if (gameWon && plant && onUpdatePlant) {
          const healedHealth = Math.min(100, plant.health + 20);
          const updatedPlantObj: PlantState = {
            ...plant,
            health: healedHealth,
            logs: ["👾 Schädlinge erfolgreich abgewehrt! (+20% Vitalität)", ...plant.logs]
          };
          onUpdatePlant(updatedPlantObj);
          
          if (onAddNotification) {
            onAddNotification(
              "🛡️ Schädlingsabwehr erfolgreich!",
              `Du hast das Weite gesäubert! +${coinsReward} GanjaCoins, +${xpReward} XP und deine Pflanze "${plant.name}" erholt sich um 20% Vitalität.`,
              "reward"
            );
          }
        } else {
          if (onAddNotification) {
            onAddNotification(
              "🕹️ Minispiel Belohnung verbucht",
              `Du hast +${coinsReward} GanjaCoins und +${xpReward} XP erhalten!`,
              "reward"
            );
          }
        }
      } catch (err) {
        console.error("Failed to save minigame rewards to Firestore:", err);
      }
    } else {
      // Guest local storage rewarding
      try {
        const currentCoins = Number(localStorage.getItem("cannagotshi_guest_coins") || "0");
        const currentXp = Number(localStorage.getItem("cannagotshi_guest_xp") || "0");
        
        localStorage.setItem("cannagotshi_guest_coins", String(currentCoins + coinsReward));
        localStorage.setItem("cannagotshi_guest_xp", String(currentXp + xpReward));
        
        // Update local plant is state if it's growing
        if (gameWon && plant && onUpdatePlant) {
          const healedHealth = Math.min(100, plant.health + 20);
          const updatedPlantObj: PlantState = {
            ...plant,
            health: healedHealth,
            logs: ["👾 Schädlinge erfolgreich abgewehrt! (+20% Vitalität)", ...plant.logs]
          };
          onUpdatePlant(updatedPlantObj);
          
          if (onAddNotification) {
            onAddNotification(
              "🛡️ Schädlingsabwehr erfolgreich! (Gast)",
              `Insekten erfolgreich zerquetscht! +${coinsReward} GC, +${xpReward} XP und +20% Pflanzengesundheit!`,
              "reward"
            );
          }
        } else {
          if (onAddNotification) {
            onAddNotification(
              "🕹️ Minispiel abgeschlossen (Gast)",
              `Deine Auswertung: +${coinsReward} GC und +${xpReward} XP wurden verbucht!`,
              "reward"
            );
          }
        }
        
        // dispatch event to sync up UI trackers
        window.dispatchEvent(new Event("cannagotshi_guest_stats_changed"));
      } catch (err) {
        console.warn("Guest storage save failed:", err);
      }
    }

    // Reset loop & end views
    setIsPlaying(false);
    setGameOver(false);
    setGameWon(false);
  };

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 justify-between select-none font-mono">
      
      {/* Visual LCD Screen frame representing a 90s cyber console */}
      <div className="relative w-full aspect-video min-h-[340px] bg-[#0c1a0e] rounded-2xl border-4 border border-[#2d5f2f] flex flex-col p-4 shadow-[inset_0_4px_16px_rgba(0,0,0,0.9)] overflow-hidden">
        
        {/* Retro glass scanlines overlay */}
        <div className="absolute inset-0 bg-linear-to-b from-transparent via-black/[0.04] to-transparent bg-[length:100%_4px] pointer-events-none z-10" />

        {/* Ethereal green ambient shadow inside of screen */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none shadow-[inset_0_0_100px_rgba(34,197,94,0.15)] z-0" />

        {/* TOP STATUS HUD */}
        <div className="flex items-center justify-between border-b border-[#2d5f2f]/60 pb-1.5 text-[10px] uppercase font-bold tracking-wider text-[#4ade80] z-20">
          <div className="flex items-center gap-2">
            <span className="animate-pulse">● PLAY_P_ATTACK</span>
            <span>Welle: <b className="text-white font-extrabold">{wave}</b></span>
          </div>

          <div className="flex items-center gap-2">
            <span>Score: <b className="text-white font-extrabold">{score}</b></span>
          </div>

          <div className="flex items-center gap-2.5">
            <span>Zeit: <b>{GAME_DURATION_SEC - Math.round((gameProgress / 100) * GAME_DURATION_SEC)}s</b></span>
          </div>
        </div>

        {/* SCREEN CENTRAL VIEWPORTS */}
        <div 
          ref={containerRef}
          className="flex-1 relative flex items-center justify-center mt-2 overflow-hidden bg-[#070f07] rounded-lg border border-[#2d5f2f]/30"
          style={{ cursor: isPlaying && !gameOver && !gameWon ? "crosshair" : "default" }}
        >
          <AnimatePresence>
            {/* 1. LOBBY SCREEN (Not playing yet) */}
            {!isPlaying && !gameOver && !gameWon && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 z-25 text-[#4ade80]"
              >
                <div className="relative mb-2">
                  <Bug className="w-10 h-10 text-lime-400 animate-bounce" />
                  <Skull className="w-4 h-4 text-rose-500 absolute -bottom-1 -right-1 animate-pulse" />
                </div>
                
                <h4 className="text-sm font-black tracking-widest text-[#a3e635] uppercase mb-1">
                  👾 P_ATTACK // SCHÄDLINGE
                </h4>
                <p className="text-[10px] text-[#4ade80]/80 leading-normal max-w-xs mb-3 font-mono">
                  Schädlinge fallen über dein Canna-Zelt her! Zerquetsche sie mit Klicks, bevor sie die Pflanzvitalität zerstören. Nutze dein geladenes BIO-SPRAY im Notfall!
                </p>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={startNewGame}
                  className="px-5 py-2 bg-[#22c55e] text-black font-extrabold text-xs uppercase tracking-wider rounded-md border-2 border-lime-400 cursor-pointer hover:bg-lime-400 transition-all flex items-center gap-1.5 shadow-md shadow-[#22c55e]/20"
                >
                  <Play className="w-3.5 h-3.5 fill-black" /> Spiel Starten
                </motion.button>

                <div className="text-[8px] text-[#4ade80]/50 mt-3 uppercase tracking-widest">
                  Erhöht die Vitalität deiner Pflanze um +20%
                </div>
              </motion.div>
            )}

            {/* 2. THE PLAYING GAMEFIELD SCENE */}
            {isPlaying && !gameOver && !gameWon && (
              <div className="absolute inset-0 z-20">
                
                {/* Central Target: Cultivated Plant Stage */}
                <div 
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center z-10 p-2 pointer-events-none"
                >
                  <div className="relative">
                    {/* Plant Graphic visual */}
                    <div className="text-3xl filter drop-shadow-[0_0_12px_rgba(74,222,128,0.4)] animate-pulse">
                      {plant?.stage === "flowering" ? "🌺" : "🌿"}
                    </div>
                    {/* Ripple shield loop */}
                    <span className="absolute inset-0 border-2 border-[#22c55e]/30 rounded-full animate-ping pointer-events-none" />
                  </div>
                  
                  {/* Health gauge of plant */}
                  <div className="mt-2 w-16 bg-gray-950/80 border border-[#2d5f2f] rounded-full p-0.5 overflow-hidden">
                    <div 
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        plantHealth > 60 ? "bg-[#22c55e]" : plantHealth > 30 ? "bg-amber-400" : "bg-rose-500 animate-pulse"
                      }`}
                      style={{ width: `${plantHealth}%` }}
                    />
                  </div>
                  <span className="text-[7px] text-[#4ade80] font-black uppercase mt-0.5 leading-none">
                    PFLANZE: {plantHealth}%
                  </span>
                </div>

                {/* Draw Active Spawning pests */}
                {pests.map((pest) => (
                  <motion.button
                    key={pest.id}
                    onClick={(e) => handlePestClick(pest.id, e)}
                    className="absolute z-25 flex items-center justify-center select-none cursor-pointer focus:outline-none focus:ring-0 active:scale-95"
                    style={{
                      left: `${pest.x}%`,
                      top: `${pest.y}%`,
                      width: pest.size,
                      height: pest.size,
                      transform: "translate(-50%, -50%)"
                    }}
                    whileHover={{ scale: 1.15 }}
                    initial={{ opacity: 0, scale: 0.1 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    {/* Splat hit bar for larger pests */}
                    {pest.maxHealth > 1 && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 bg-black/60 border border-gray-600 rounded-sm p-0.5 pointer-events-none">
                        <div 
                          className="h-1 bg-amber-400 rounded-xs" 
                          style={{ width: `${(pest.health / pest.maxHealth) * 100}%` }}
                        />
                      </div>
                    )}
                    
                    {/* 8-bit visual character representation */}
                    <span 
                      className="text-xl inline-block filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)] select-none"
                      style={{
                        animation: pest.type === "gnat" ? "gnatWave 0.8s infinite ease-in-out" : "miteWobble 0.6s infinite"
                      }}
                    >
                      {pest.emoji}
                    </span>
                  </motion.button>
                ))}

                {/* Splatters animation particles */}
                {particles.map((p) => (
                  <div
                    key={p.id}
                    className="absolute text-[11px] font-mono select-none pointer-events-none z-30 font-black"
                    style={{
                      left: `${p.x}%`,
                      top: `${p.y}%`,
                      color: p.color,
                      opacity: p.life,
                      transform: `translate(-50%, -50%) scale(${0.5 + p.life})`
                    }}
                  >
                    {p.char}
                  </div>
                ))}

                {/* Bio spray screen clearing visual flash */}
                {isSprayActive && (
                  <motion.div 
                    initial={{ opacity: 0.8 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                    className="absolute inset-0 bg-gradient-to-r from-emerald-500/20 via-[#4ade80]/40 to-emerald-500/20 pointer-events-none z-35 flex items-center justify-center border-4 border-emerald-400"
                  >
                    <div className="text-lime-200 font-black text-xs uppercase animate-ping">
                      💨 BIO-SPRAY AKTIVIERT!
                    </div>
                  </motion.div>
                )}

              </div>
            )}

            {/* 3. GAME SURVIVED/WON - REWARDS OVERLAY */}
            {gameWon && (
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="absolute inset-0 bg-black/90 backdrop-blur-xs flex flex-col items-center justify-center p-4 z-40 text-center text-[#4ade80]"
              >
                <div className="relative mb-2">
                  <Trophy className="w-11 h-11 text-amber-400 animate-bounce scale-110" />
                  <Sparkles className="w-5 h-5 text-white absolute -top-1 -right-1 animate-pulse" />
                </div>

                <h4 className="text-xs font-black tracking-widest text-amber-400 uppercase mb-0.5">
                  🛡️ SWARM ÜBERLEBT!
                </h4>
                <p className="text-[10px] text-gray-400 uppercase tracking-tight mb-2">
                  Alle Schädlinge erfolgreich abgewehrt!
                </p>

                <div className="bg-[#0c1a0e] border border-[#2d5f2f] rounded-lg p-3 max-w-xs w-full space-y-1.5 mb-3 text-left font-mono">
                  <p className="text-[11px] font-bold text-[#4ade80] flex justify-between">
                    <span>👾 Score erzielt:</span>
                    <span className="text-white font-mono">{score} pts</span>
                  </p>
                  
                  <div className="border-t border-[#2d5f2f]/30 pt-1 text-[10px] space-y-1">
                    <p className="flex justify-between items-center text-amber-400">
                      <span className="flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5 fill-amber-500/10 text-amber-400" /> GC Gewonnen:
                      </span>
                      <span className="font-extrabold text-[#4ade80]">+{coinsReward} GC</span>
                    </p>
                    <p className="flex justify-between items-center text-blue-400">
                      <span className="flex items-center gap-1 text-sky-400">
                        <Star className="w-3.5 h-3.5 text-sky-400" /> XP Gewonnen:
                      </span>
                      <span className="font-extrabold text-[#4ade80]">+{xpReward} XP</span>
                    </p>
                    <p className="flex justify-between items-center text-[#4ade80] border-t border-[#2d5f2f]/30 pt-1">
                      <span className="flex items-center gap-1">
                        🥬 Vitalität Heilen:
                      </span>
                      <span className="font-extrabold text-white">+20% HP</span>
                    </p>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  onClick={claimAndCloseRewards}
                  className="px-5 py-2 bg-[#22c55e] text-black font-extrabold text-xs uppercase tracking-wider rounded border-2 border-lime-400 hover:bg-lime-450 transition-all cursor-pointer"
                >
                  Belohnung Verbuche
                </motion.button>
              </motion.div>
            )}

            {/* 4. GAME OVER/LOSS OVERLAY */}
            {gameOver && (
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center p-4 z-40 text-center text-rose-500"
              >
                <div className="relative mb-2">
                  <Skull className="w-10 h-10 text-rose-600 animate-pulse" />
                  <AlertTriangle className="w-4 h-4 text-amber-500 absolute -bottom-1 -right-1" />
                </div>

                <h4 className="text-xs font-black tracking-widest text-rose-500 uppercase mb-0.5">
                  💀 PFLANZE BESCHÄDIGT!
                </h4>
                <p className="text-[9px] text-[#4ade80]/60 max-w-xs mb-3">
                  Die Insekten haben deine Pflanze überrannt! Du hast versucht dein Bestes zu geben, Ganja-Garry tröstet dich mit einem Trostpreis.
                </p>

                <div className="bg-[#1a0c0c] border border-rose-950 rounded p-2.5 max-w-xs w-full mb-3 text-left font-mono text-[9px] space-y-0.5">
                  <p className="flex justify-between text-gray-400">
                    <span>Trost-Belohnung:</span>
                  </p>
                  <p className="flex justify-between text-amber-400">
                    <span>💰 GanjaCoins:</span>
                    <span>+5 GC</span>
                  </p>
                  <p className="flex justify-between text-sky-400">
                    <span>⭐ Züchter-XP:</span>
                    <span>+15 XP</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={startNewGame}
                    className="px-3.5 py-1.5 bg-[#0c1a0e] text-[#4ade80] font-black text-[10px] uppercase rounded border border-[#2d5f2f] hover:bg-[#22c55e]/10 transition-all cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Replay
                  </button>

                  <button
                    onClick={claimAndCloseRewards}
                    className="px-3.5 py-1.5 bg-rose-600 text-black font-extrabold text-[10px] uppercase rounded border border-rose-400 hover:bg-rose-500 transition-all cursor-pointer"
                  >
                    Trostpreis holen
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* BOTTOM HUD / PROGRESS / CHARGES */}
        <div className="mt-3 flex items-center justify-between z-20 font-mono text-[9.5px]">
          
          {/* Wave duration loading bar */}
          <div className="flex-1 mr-4 space-y-0.5">
            <div className="flex justify-between font-bold text-gray-400">
              <span className="uppercase text-[8px]">Fortschritt:</span>
              <span className="text-[8px]">{Math.round(gameProgress)}%</span>
            </div>
            <div className="w-full bg-gray-950 border border-[#2d5f2f]/30 rounded-full h-1.5 overflow-hidden">
              <div 
                className="bg-[#22c55e] h-full transition-all duration-100" 
                style={{ width: `${gameProgress}%` }}
              />
            </div>
          </div>

          {/* Bio Spray Mega weapon launcher button */}
          <div className="shrink-0 flex items-center gap-2">
            <div className="text-right space-y-0.5">
              <span className="block font-black text-[#4ade80] uppercase leading-none text-[8px]">
                SPRAY CHARGE:
              </span>
              <span className="block text-[8px] text-gray-500 uppercase leading-none">
                {Math.round(sprayCharge)}% / 100%
              </span>
            </div>
            
            <motion.button
              whileHover={sprayCharge >= 100 ? { scale: 1.05 } : {}}
              whileTap={sprayCharge >= 100 ? { scale: 0.95 } : {}}
              onClick={handleBioSpray}
              disabled={sprayCharge < 100}
              className={`px-3 py-1.5 border rounded-md font-sans text-[10px] uppercase font-black transition-all cursor-pointer flex items-center gap-1 ${
                sprayCharge >= 100 
                  ? "bg-amber-400 text-black border-amber-300 animate-bounce shadow-md shadow-amber-400/20" 
                  : "bg-gray-950 text-gray-600 border-gray-800 cursor-not-allowed"
              }`}
            >
              <Zap className={`w-3 h-3 ${sprayCharge >= 100 ? "text-amber-900 fill-amber-900 animate-pulse" : "text-gray-700"}`} /> BIO-SPRAY!
            </motion.button>
          </div>

        </div>

      </div>

      {/* Manual styling keys */}
      <style>{`
        @keyframes gnatWave {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-3px) scale(0.9); }
        }
        @keyframes miteWobble {
          0%, 100% { transform: scale(1) rotate(-3deg); }
          50% { transform: scale(1.08) rotate(3deg); }
        }
      `}</style>

    </div>
  );
}
