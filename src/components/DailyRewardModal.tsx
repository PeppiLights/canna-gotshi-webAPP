/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Coins, Flame, Star, X, Sparkles, Smile, Trophy } from "lucide-react";
import { User } from "../types";
import { db } from "../firebase";
import { doc, setDoc } from "firebase/firestore";

interface DailyRewardModalProps {
  user: User | null;
  token: string | null;
  onUpdateProfile: (user: User) => void;
  isOpen: boolean;
  onClose: () => void;
  onAddNotification?: (title: string, message: string, type: "progress" | "task" | "reward") => void;
}

export default function DailyRewardModal({
  user,
  token,
  onUpdateProfile,
  isOpen,
  onClose,
  onAddNotification
}: DailyRewardModalProps) {
  const [claimState, setClaimState] = useState<"ready" | "claiming" | "claimed" | "already-claimed" | "error">("ready");
  const [errorMessage, setErrorMessage] = useState("");
  const [streak, setStreak] = useState(1);
  const [coinsReward, setCoinsReward] = useState(50);
  const [xpReward, setXpReward] = useState(100);
  const [showConfetti, setShowConfetti] = useState(false);

  // Core formatting helper for local dates in YYYY-MM-DD
  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // 90s retro chiptune sounds player
  const playRetroChiptune = (type: "beep" | "success" | "click") => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const now = audioCtx.currentTime;

      if (type === "beep") {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(800, now);
        gain.connect(audioCtx.destination);
        osc.connect(gain);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === "click") {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, now);
        gain.connect(audioCtx.destination);
        osc.connect(gain);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.04);
        osc.start(now);
        osc.stop(now + 0.04);
      } else if (type === "success") {
        // Joyful 8-bit chiptune sound: C5 -> E5 -> G5 -> C6
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          
          osc.type = "square";
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          
          gain.connect(audioCtx.destination);
          osc.connect(gain);
          
          gain.gain.setValueAtTime(0.12, now + idx * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.09 + 0.14);
          
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.14);
        });
      }
    } catch (e) {
      console.warn("Chiptune sound failed:", e);
    }
  };

  // Evaluate the rewards and login streaks
  useEffect(() => {
    if (!isOpen) return;

    const todayStr = getTodayStr();

    if (user) {
      // LOGGED IN USER CHECK
      if (user.lastLoginDate === todayStr) {
        setClaimState("already-claimed");
        setStreak(user.streakDays || 1);
        calculateRewards(user.streakDays || 1);
      } else {
        setClaimState("ready");
        // Calculate expected streak (speculative based on last date)
        let specStreak = 1;
        if (user.lastLoginDate) {
          const lastDate = new Date(user.lastLoginDate);
          const currentDate = new Date(todayStr);
          const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          if (diffDays === 1) {
            specStreak = (user.streakDays || 0) + 1;
          }
        }
        setStreak(specStreak);
        calculateRewards(specStreak);
      }
    } else {
      // GUEST USER LOCAL STORAGE CHECK
      const lastLogin = localStorage.getItem("cannagotshi_guest_last_login") || "";
      const currentCoins = Number(localStorage.getItem("cannagotshi_guest_coins") || "0");
      const currentXp = Number(localStorage.getItem("cannagotshi_guest_xp") || "0");
      const currentStreak = Number(localStorage.getItem("cannagotshi_guest_streak") || "0");

      if (lastLogin === todayStr) {
        setClaimState("already-claimed");
        setStreak(currentStreak || 1);
        calculateRewards(currentStreak || 1);
      } else {
        setClaimState("ready");
        let newStreak = 1;
        if (lastLogin) {
          const lastDate = new Date(lastLogin);
          const currentDate = new Date(todayStr);
          const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          if (diffDays === 1) {
            newStreak = currentStreak + 1;
          }
        }
        setStreak(newStreak);
        calculateRewards(newStreak);
      }
    }
  }, [isOpen, user]);

  const calculateRewards = (streakVal: number) => {
    const baseCoins = 50;
    const coinsBonus = Math.min(50, (streakVal - 1) * 10);
    setCoinsReward(baseCoins + coinsBonus);

    const baseXP = 100;
    const xpBonus = Math.min(100, (streakVal - 1) * 20);
    setXpReward(baseXP + xpBonus);
  };

  // Perform claim action
  const handleClaim = async () => {
    playRetroChiptune("click");
    setClaimState("claiming");
    const todayStr = getTodayStr();

    if (user) {
      // Logged in cloud claiming
      try {
        const userRef = doc(db, "users", user.id);
        const nextCoins = (user.coins || 0) + coinsReward;
        const nextXp = (user.xp || 0) + xpReward;

        const updatedFields = {
          coins: nextCoins,
          xp: nextXp,
          streakDays: streak,
          lastLoginDate: todayStr
        };

        await setDoc(userRef, updatedFields, { merge: true });

        setClaimState("claimed");
        setShowConfetti(true);
        playRetroChiptune("success");
        onUpdateProfile({
          ...user,
          ...updatedFields
        });

        if (onAddNotification) {
          onAddNotification(
            "🪙 Täglicher Login-Bonus!",
            `Du hast dir deinen täglichen Bonus abgeholt: +${coinsReward} Münzen und +${xpReward} XP!`,
            "reward"
          );
        }
      } catch (err: any) {
        console.error("Error claim reward in Firestore:", err);
        setClaimState("error");
        setErrorMessage("Fehler beim Abholen deines Bonus auf Firestore.");
      }
    } else {
      // Guest local storage claiming
      setTimeout(() => {
        try {
          const currentCoins = Number(localStorage.getItem("cannagotshi_guest_coins") || "0");
          const currentXp = Number(localStorage.getItem("cannagotshi_guest_xp") || "0");
          
          const nextCoins = currentCoins + coinsReward;
          const nextXp = currentXp + xpReward;

          localStorage.setItem("cannagotshi_guest_coins", String(nextCoins));
          localStorage.setItem("cannagotshi_guest_xp", String(nextXp));
          localStorage.setItem("cannagotshi_guest_streak", String(streak));
          localStorage.setItem("cannagotshi_guest_last_login", todayStr);

          // Dispatch event to update UI in CannaGotshiGame or anywhere
          window.dispatchEvent(new Event("cannagotshi_guest_stats_changed"));

          setClaimState("claimed");
          setShowConfetti(true);
          playRetroChiptune("success");

          if (onAddNotification) {
            onAddNotification(
              "🪙 Täglicher Login-Bonus (Gast)!",
              `Du hast dir deinen täglichen Bonus abgeholt: +${coinsReward} Münzen und +${xpReward} XP!`,
              "reward"
            );
          }
        } catch (e) {
          setClaimState("error");
          setErrorMessage("Speicherfehler auf deinem Browser.");
        }
      }, 700);
    }
  };

  const handleClose = () => {
    playRetroChiptune("beep");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-hidden">
          {/* Confetti sparkle overlays on claim success */}
          {showConfetti && (
            <div className="absolute inset-0 pointer-events-none z-55 flex items-center justify-center">
              <div className="relative w-full h-full max-w-sm">
                {[...Array(24)].map((_, i) => {
                  const angle = (i * 15 * Math.PI) / 180;
                  const distance = 80 + Math.random() * 120;
                  const x = Math.cos(angle) * distance;
                  const y = Math.sin(angle) * distance;
                  const color = i % 3 === 0 ? "#a3e635" : i % 3 === 1 ? "#facc15" : "#60a5fa";
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 1, scale: 0, x: 0, y: 0 }}
                      animate={{
                        opacity: [1, 1, 0],
                        scale: [0.5, 1.5, 0.2],
                        x: x,
                        y: y,
                        rotate: [0, 360]
                      }}
                      transition={{ duration: 1.2, ease: "easeOut" }}
                      className="absolute left-1/2 top-1/2 w-4 h-4 flex items-center justify-center font-mono font-bold leading-none select-none z-60"
                      style={{ color }}
                    >
                      {i % 2 === 0 ? "✨" : i % 3 === 0 ? "🪙" : "🌿"}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EGG-SHAPED 90S TAMAGOTCHI CONTAINER KEYCHAIN FRAME */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 20 }}
            className="relative w-full max-w-[400px] aspect-[9/13] bg-gradient-to-tr from-lime-600 via-lime-500 to-lime-300 rounded-[5rem] border-[12px] border-lime-700 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),inset_0_4px_12px_rgba(255,255,255,0.4)] flex flex-col justify-between p-8 text-black"
          >
            {/* Hanging Keychain Loop Hole */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-lime-800 border-4 border-lime-900 shadow-inner flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-black/60" />
            </div>

            {/* Tiny retro logo on casing */}
            <div className="text-center mt-3 mb-1">
              <span className="font-mono text-[9px] uppercase tracking-widest font-black text-lime-950/70 select-none bg-lime-950/10 px-2 py-0.5 rounded">
                CANNA°GOTCHI © 1997
              </span>
            </div>

            {/* MONOCHROME GREEN-SCREEN LCD HOUSING */}
            <div className="flex-1 rounded-2xl bg-gray-900 border-4 border-lime-900 p-2 shadow-[inset_0_6px_0_rgba(0,0,0,0.4)] flex flex-col overflow-hidden">
              
              {/* LCD DISPLAY PANEL */}
              <div className="flex-1 rounded-xl bg-[#8da275] border-2 border-black p-3 font-mono text-black shadow-inner flex flex-col justify-between select-none overflow-hidden relative">
                
                {/* Horizontal scan line overlay effect */}
                <div className="absolute inset-0 bg-linear-to-b from-transparent via-black/[0.03] to-transparent bg-[length:100%_4px] pointer-events-none" />

                {/* Header bar */}
                <div className="text-center border-b border-black/60 pb-1 flex justify-between items-center text-[10px] uppercase font-black tracking-tight text-[#1a2c10]">
                  <span>❖ BONUS ❖</span>
                  <div className="flex items-center gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <span 
                        key={i} 
                        className={`text-[9px] ${streak > i ? 'text-black font-extrabold animate-pulse' : 'text-black/20'}`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                </div>

                {/* Content switching depending on login rewards states */}
                {claimState === "ready" && (
                  <div className="flex-1 flex flex-col justify-between py-2 text-center text-[#1c2e12]">
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-black bg-[#7f9468] py-0.5 rounded px-1 animate-pulse">
                        ⌛ TÄGLICHE BELOHNUNG!
                      </p>
                      
                      <div className="flex items-center justify-center gap-1.5 mt-2 bg-black/5 py-1 px-2 rounded-md">
                        <Flame className="w-4 h-4 text-black animate-bounce" />
                        <span className="text-xs font-bold leading-none">
                          STREAK: <b className="text-sm font-black">{streak} Tag{streak > 1 ? "e" : ""}</b>
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#788d61] p-1.5 rounded-lg border border-black/20 my-1 font-bold space-y-1 text-left text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1"><Coins className="w-3.5 h-3.5" /> + Coins:</span>
                        <span className="font-black text-black">+{coinsReward} GC</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-black/10 pt-0.5">
                        <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5" /> + XP:</span>
                        <span className="font-black text-black">+{xpReward} XP</span>
                      </div>
                    </div>

                    <div className="text-[9px] leading-tight font-bold blinking-text uppercase">
                      [ Klicke Knopf B zum Ernten! ]
                    </div>
                  </div>
                )}

                {claimState === "claiming" && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2 text-[#1c2e12]">
                    <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs font-bold uppercase tracking-tight">Verbuche Bonus...</p>
                    <p className="text-[9px] italic">Warte auf LED-Bestätigung</p>
                  </div>
                )}

                {claimState === "claimed" && (
                  <div className="flex-1 flex flex-col justify-between py-2 text-center text-[#1c2e12]">
                    <div className="space-y-0.5">
                      <div className="w-8 h-8 mx-auto bg-black rounded-full flex items-center justify-center text-[#8da275]">
                        <Trophy className="w-5 h-5 animate-bounce" />
                      </div>
                      <p className="text-xs font-black uppercase text-black mt-1">ERFOLGREICH GEEINPRÄGT!</p>
                      <p className="text-[10px] font-bold">Deine Belohnung ist sicher:</p>
                    </div>

                    <div className="bg-black/5 p-2 rounded border border-black/15 text-left text-xs font-bold">
                      <p className="flex justify-between">
                        <span>💰 GanjaCoins:</span>
                        <span className="font-black text-black">+{coinsReward} GC</span>
                      </p>
                      <p className="flex justify-between border-t border-black/5 mt-0.5 pt-0.5">
                        <span>⭐ Züchter-XP:</span>
                        <span className="font-black text-black">+{xpReward} XP</span>
                      </p>
                    </div>

                    <div className="text-[9px] uppercase leading-none font-black text-black">
                      * Viel Spaß beim Züchten! *
                    </div>
                  </div>
                )}

                {claimState === "already-claimed" && (
                  <div className="flex-1 flex flex-col justify-between py-2 text-center text-[#1c2e12]">
                    <div className="space-y-1">
                      <div className="w-8 h-8 mx-auto bg-black/10 rounded-full flex items-center justify-center text-black">
                        <Smile className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-black uppercase text-black">ALLES GEERNTET!</p>
                      <p className="text-[10px] leading-tight px-1 font-bold">
                        Du hast deine Belohnung heute bereits verbucht!
                      </p>
                    </div>

                    <div className="bg-[#788d61]/60 py-1.5 px-2 rounded text-left text-[10px] font-bold space-y-0.5">
                      <p className="flex justify-between">
                        <span>Aktueller Streak:</span>
                        <span>🔥 {streak} {streak === 1 ? 'Tag' : 'Tage'}</span>
                      </p>
                      <p className="text-[9px] leading-tight text-center border-t border-black/10 pt-1 mt-1 font-black">
                        MÖCHTEST DU DEINE LEISTUNG EINSEHEN?
                      </p>
                    </div>

                    <div className="text-[9px] font-black uppercase tracking-tight">
                      Komm morgen wieder! 🌿
                    </div>
                  </div>
                )}

                {claimState === "error" && (
                  <div className="flex-1 flex flex-col justify-between py-2 text-center text-[#1c2e12]">
                    <p className="text-xs font-black uppercase text-rose-850">⚠️ STÖRUNG</p>
                    <p className="text-[10px] font-black leading-snug px-1 border border-black/20 py-1 bg-black/5 rounded">
                      {errorMessage || "Signalverbindung abgebrochen."}
                    </p>
                    <p className="text-[9px] uppercase tracking-wide">
                      Bitte versuche es erneut!
                    </p>
                  </div>
                )}

                {/* Bottom interactive guide panel */}
                <div className="text-center font-mono text-[8px] border-t border-black/20 pt-1 text-black/60 select-none">
                  A: ABBRECHEN  •  B: AUSFÜHREN  •  C: MENÜ
                </div>
              </div>
            </div>

            {/* THREE PHYSICAL PLASTIC BUTTONS AT THE BOTTOM OF THE TOY */}
            <div className="flex justify-around items-center px-4 py-3 bg-lime-950/20 rounded-3xl mt-4 border border-lime-850">
              
              {/* Button A (Left) */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-10 h-10 rounded-full bg-red-500 border-4 border-red-700 active:bg-red-600 active:translate-y-0.5 active:border-red-800 shadow-[0_4px_0_#991b1b,0_6px_12px_rgba(0,0,0,0.4)] cursor-pointer transition-all"
                  title="Abbrechen (Button A)"
                />
                <span className="text-[9px] font-black mt-2 tracking-wide text-lime-950">A: CANCEL</span>
              </div>

              {/* Button B (Middle - Primary action!) */}
              <div className="flex flex-col items-center -translate-y-2">
                <button
                  type="button"
                  disabled={claimState === "claiming"}
                  onClick={() => {
                    if (claimState === "ready") {
                      handleClaim();
                    } else {
                      handleClose();
                    }
                  }}
                  className={`w-12 h-12 rounded-full border-4 ${
                    claimState === "ready" 
                      ? "bg-amber-400 border-amber-600 animate-pulse shadow-[0_5px_0_#b45309,0_8px_16px_rgba(0,0,0,0.5)]" 
                      : "bg-amber-500 border-amber-700 shadow-[0_4px_0_#92400e,0_6px_10px_rgba(0,0,0,0.4)]"
                  } active:scale-95 active:translate-y-0.5 cursor-pointer transition-all`}
                  title="Bestätigen / Ernten (Button B)"
                />
                <span className="text-[10px] font-black mt-2 tracking-wide text-lime-950 uppercase animate-bounce">
                  {claimState === "ready" ? "B: HARVEST!" : "B: OK"}
                </span>
              </div>

              {/* Button C (Right) */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-10 h-10 rounded-full bg-blue-500 border-4 border-blue-700 active:bg-blue-600 active:translate-y-0.5 active:border-blue-800 shadow-[0_4px_0_#1e40af,0_6px_12px_rgba(0,0,0,0.4)] cursor-pointer transition-all"
                  title="Menü (Button C)"
                />
                <span className="text-[9px] font-black mt-2 tracking-wide text-lime-950">C: MENU</span>
              </div>

            </div>

            {/* Aesthetic Keychain Chain Links */}
            <div className="absolute top-[-40px] left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none opacity-40">
              <div className="w-5 h-8 rounded-full border-4 border-gray-400 -mb-2" />
              <div className="w-5 h-8 rounded-full border-4 border-gray-400 rotate-90" />
            </div>

            {/* Custom blink styling injection inside the file */}
            <style>{`
              .blinking-text {
                animation: pixelBlink 1.4s infinite steps(2, start);
              }
              @keyframes pixelBlink {
                to { visibility: hidden; }
              }
            `}</style>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
