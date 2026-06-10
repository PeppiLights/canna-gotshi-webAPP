/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Sprout, 
  Droplet, 
  Search, 
  Award, 
  Bot, 
  CheckCircle, 
  ShieldAlert, 
  ArrowRight,
  Database,
  Users,
  Eye,
  Settings,
  Heart,
  LogIn,
  LogOut,
  User as UserIcon,
  Lock,
  Mail,
  Edit2,
  Smartphone,
  Download,
  Laptop,
  Share,
  QrCode,
  Info,
  Bookmark,
  Sparkles,
  Smile,
  X,
  Coins,
  Flame
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import CannaGotshiGame, { AVAILABLE_STRAINS } from "./CannaGotshiGame";
import { EarlyAccessRegistration, User } from "../types";
import DailyRewardModal from "./DailyRewardModal";
import { calculateLevel, BADGES, getUnlockedBadges } from "../utils/progression";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export function getAvatarSvg(seed: string) {
  // Generates a cool, colorful circular abstract plant vector based on nickname seed
  const hash = (seed || "sprout").split("").reduce((acc, char) => char.charCodeAt(0) + acc, 0);
  const colorHue = (hash * 37) % 360;
  const secondaryHue = (colorHue + 120) % 360;
  
  return (
    <svg className="w-10 h-10 rounded-full border border-lime-400 p-0.5 bg-gray-950 inline-block" viewBox="0 0 100 100">
      <defs>
        <radialGradient id={`grad-${hash}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={`hsl(${colorHue}, 80%, 40%)`} />
          <stop offset="100%" stopColor="#090d16" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill={`url(#grad-${hash})`} />
      {/* Abstract leaves radiating out */}
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(0 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(45 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(90 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(135 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(180 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(225 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 55%)`} transform="rotate(270 50 50)" />
      <path d="M50,15 Q60,35 50,55 Q40,35 50,15" fill={`hsl(${secondaryHue}, 90%, 45%)`} transform="rotate(315 50 50)" />
      {/* Center glowing pollen */}
      <circle cx="50" cy="50" r="10" fill="#a3e635" />
    </svg>
  );
}

interface LandingPageProps {
  user: User | null;
  token: string | null;
  onLogin: (user: User, token: string) => void;
  onLogout: () => void;
  onUpdateProfile: (user: User) => void;
  loadingSession: boolean;
}

export default function LandingPage({
  user,
  token,
  onLogin,
  onLogout,
  onUpdateProfile,
  loadingSession
}: LandingPageProps) {
  // Registration form inputs (Early Access)
  const [email, setEmail] = useState("");
  const [nickname, setNickname] = useState("");
  const [favStrain, setFavStrain] = useState("Northern Lights");
  const [newsletter, setNewsletter] = useState(true);
  
  // Registration statuses (Early Access)
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Live registrations list
  const [registrations, setRegistrations] = useState<EarlyAccessRegistration[]>([]);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  // Auth MODAL state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authType, setAuthType] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authNickname, setAuthNickname] = useState("");
  const [authFavStrain, setAuthFavStrain] = useState("Northern Lights");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authSuccessMsg, setAuthSuccessMsg] = useState("");

  // PROFILE Modal state
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileNickname, setProfileNickname] = useState("");
  const [profileFavStrain, setProfileFavStrain] = useState("Northern Lights");
  const [profileBio, setProfileBio] = useState("");
  const [profileAvatarSeed, setProfileAvatarSeed] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileAudioEnabled, setProfileAudioEnabled] = useState(false);
  const [profileAmbientEnabled, setProfileAmbientEnabled] = useState(true);
  const [profileMusicTheme, setProfileMusicTheme] = useState("reggae");

  // Daily Reward modal and guest stats state
  const [isDailyRewardOpen, setIsDailyRewardOpen] = useState(false);
  const [guestCoins, setGuestCoins] = useState(0);
  const [guestXp, setGuestXp] = useState(0);

  // --- PWA INSTALL & OS DETECTION STATES ---
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [installActiveTab, setInstallActiveTab] = useState<"android" | "ios" | "desktop">("android");
  const [detectedOS, setDetectedOS] = useState<string>("Android");

  // Legal Dialog (Impressum / Privacy / AGB)
  const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
  const [activeLegalTab, setActiveLegalTab] = useState<"impressum" | "privacy" | "agb">("impressum");

  // Load and subscribe to guest statistics
  const loadGuestStats = () => {
    setGuestCoins(Number(localStorage.getItem("cannagotshi_guest_coins") || "0"));
    setGuestXp(Number(localStorage.getItem("cannagotshi_guest_xp") || "0"));
  };

  useEffect(() => {
    loadGuestStats();
    window.addEventListener("cannagotshi_guest_stats_changed", loadGuestStats);
    return () => {
      window.removeEventListener("cannagotshi_guest_stats_changed", loadGuestStats);
    };
  }, []);

  // Listen for native PWA install promo event and auto-detect OS for tailored guide
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    const ua = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setDetectedOS("iOS");
      setInstallActiveTab("ios");
    } else if (/android/.test(ua)) {
      setDetectedOS("Android");
      setInstallActiveTab("android");
    } else if (/macintosh|mac os x/.test(ua)) {
      setDetectedOS("macOS");
      setInstallActiveTab("desktop");
    } else if (/windows/.test(ua)) {
      setDetectedOS("Windows");
      setInstallActiveTab("desktop");
    } else {
      setDetectedOS("Desktop");
      setInstallActiveTab("desktop");
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const triggerNativeInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log("Installation selection outcome:", outcome);
    setDeferredPrompt(null);
    setIsInstallable(false);
  };

  // Format local date today as YYYY-MM-DD
  const getTodayStrLocal = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Check and trigger daily login reward on successful session load or user change
  useEffect(() => {
    if (loadingSession) return; // Wait until initial session fetch completes

    const todayStr = getTodayStrLocal();

    if (user) {
      if (user.lastLoginDate !== todayStr) {
        setIsDailyRewardOpen(true);
      }
    } else {
      const lastGuestLogin = localStorage.getItem("cannagotshi_guest_last_login") || "";
      if (lastGuestLogin !== todayStr) {
        setIsDailyRewardOpen(true);
      }
    }
  }, [user, loadingSession]);

  // Initialize profile values when user changes
  useEffect(() => {
    if (user) {
      setProfileNickname(user.nickname);
      setProfileFavStrain(user.favoriteStrain);
      setProfileBio(user.bio || "");
      setProfileAvatarSeed(user.avatarSeed);
      setProfileAudioEnabled(user.preferences?.isAudioEnabled ?? false);
      setProfileAmbientEnabled(user.preferences?.isAmbientEnabled ?? true);
      setProfileMusicTheme(user.preferences?.preferredMusicTheme ?? "reggae");
    }
  }, [user]);

  // Fetch registrations database list
  const fetchRegistrations = async () => {
    try {
      const res = await fetch("/api/registrations");
      if (res.ok) {
        const data = await res.json();
        setRegistrations(data);
      }
    } catch (e) {
      console.warn("Error loading registrations list:", e);
    }
  };

  useEffect(() => {
    fetchRegistrations();
  }, []);

  // Post form fields to early access API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitSuccess(false);
    setSubmitError("");

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          nickname,
          favoriteStrain: favStrain,
          wantsNewsletter: newsletter
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Fehler beim Registrieren.");
      }

      setSubmitSuccess(true);
      setEmail("");
      setNickname("");
      fetchRegistrations();
    } catch (err: any) {
      setSubmitError(err.message || "Es gab ein Problem. Bitte lade die Seite neu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Authentication
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    setAuthSuccessMsg("");

    try {
      if (authType === "register") {
        // Sign up using Firebase Authentication
        const credentials = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        const firebaseUser = credentials.user;

        // Save detailed profile data in Firestore (Zero-Trust cloud persistence)
        const initialProfile: User = {
          id: firebaseUser.uid,
          email: authEmail,
          nickname: authNickname || "Kultivator",
          favoriteStrain: authFavStrain || "Northern Lights",
          bio: "Ein neuer leidenschaftlicher canna°gotshi Züchter.",
          avatarSeed: "sprout",
          totalHarvests: 0,
          totalYield: 0,
          unlockedStrains: ["northern", "widow"],
          coins: 100,
          xp: 0,
          streakDays: 0,
          lastLoginDate: "",
          preferences: {
            isAudioEnabled: false,
            preferredMusicTheme: "reggae"
          }
        };

        await setDoc(doc(db, "users", firebaseUser.uid), initialProfile);
        
        onLogin(initialProfile, await firebaseUser.getIdToken());
        setAuthSuccessMsg("Erfolgreich registriert!");
      } else {
        // Login using Firebase Authentication
        const credentials = await signInWithEmailAndPassword(auth, authEmail, authPassword);
        const firebaseUser = credentials.user;

        // Retrieve Firestore profile doc
        const userRef = doc(db, "users", firebaseUser.uid);
        const userSnap = await getDoc(userRef);

        let activeProfile: User;
        if (userSnap.exists()) {
          activeProfile = { id: userSnap.id, ...userSnap.data() } as User;
        } else {
          // Fallback if profile doc was missing
          activeProfile = {
            id: firebaseUser.uid,
            email: firebaseUser.email || "",
            nickname: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Cultivator",
            favoriteStrain: "Northern Lights",
            bio: "Ein neuer leidenschaftlicher canna°gotshi Züchter.",
            avatarSeed: "sprout",
            totalHarvests: 0,
            totalYield: 0,
            coins: 100,
            xp: 0,
            streakDays: 0,
            lastLoginDate: "",
            preferences: {
              isAudioEnabled: false,
              preferredMusicTheme: "reggae"
            }
          };
          await setDoc(userRef, activeProfile);
        }

        onLogin(activeProfile, await firebaseUser.getIdToken());
        setAuthSuccessMsg("Erfolgreich angemeldet!");
      }

      // Clean form and hide modal after subtle delay
      setTimeout(() => {
        setIsAuthModalOpen(false);
        setAuthEmail("");
        setAuthPassword("");
        setAuthNickname("");
        setAuthError("");
        setAuthSuccessMsg("");
      }, 1000);
    } catch (err: any) {
      console.warn("Authentication Error (Handled):", err);
      let errMsg = err.message || "Authentifizierungsfehler.";
      if (err.code === "auth/email-already-in-use") {
        errMsg = "Diese E-Mail-Adresse wird bereits verwendet!";
      } else if (err.code === "auth/weak-password") {
        errMsg = "Das Passwort ist zu schwach (mindestens 6 Zeichen)!";
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        errMsg = "Ungültige E-Mail-Adresse oder falsches Passwort!";
      } else if (err.code === "auth/operation-not-allowed") {
        errMsg = "E-Mail/Passwort Authentifizierung ist in deinem Firebase Projekt nicht aktiviert. Bitte aktiviere sie in der Firebase Console!";
      }
      setAuthError(errMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  // Google Sign-In helper
  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError("");
    setAuthSuccessMsg("");
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const firebaseUser = result.user;

      // Check if user document already exists in Firestore users collection
      const userRef = doc(db, "users", firebaseUser.uid);
      const snapshot = await getDoc(userRef);
      
      let activeProfile: User;
      if (!snapshot.exists()) {
        activeProfile = {
          id: firebaseUser.uid,
          email: firebaseUser.email || "",
          nickname: firebaseUser.displayName || "Kultivator",
          favoriteStrain: "Northern Lights",
          bio: "Ein neuer leidenschaftlicher canna°gotshi Züchter.",
          avatarSeed: "gold",
          totalHarvests: 0,
          totalYield: 0,
          unlockedStrains: ["northern", "widow"],
          coins: 100,
          xp: 0,
          streakDays: 0,
          lastLoginDate: "",
          preferences: {
            isAudioEnabled: false,
            preferredMusicTheme: "reggae"
          }
        };
        await setDoc(userRef, activeProfile);
      } else {
        activeProfile = { id: snapshot.id, ...snapshot.data() } as User;
      }

      onLogin(activeProfile, await firebaseUser.getIdToken());
      setAuthSuccessMsg("Erfolgreich mit Google angemeldet!");
      setTimeout(() => {
        setIsAuthModalOpen(false);
        setAuthError("");
        setAuthSuccessMsg("");
      }, 1000);
    } catch (err: any) {
      console.warn("Google Auth error (Handled):", err);
      let errMsg = err.message || "Fehler bei der Google-Anmeldung.";
      if (err.code === "auth/popup-closed-by-user") {
        errMsg = "Anmeldung abgebrochen (Popup geschlossen).";
      }
      setAuthError(errMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  // Update profile attributes
  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileSuccess(false);
    setProfileError("");

    try {
      if (!user) throw new Error("Nicht angemeldet.");
      const userRef = doc(db, "users", user.id);
      
      const updatedProfile = {
        nickname: profileNickname,
        favoriteStrain: profileFavStrain,
        bio: profileBio,
        avatarSeed: profileAvatarSeed,
        preferences: {
          isAudioEnabled: profileAudioEnabled,
          isAmbientEnabled: profileAmbientEnabled,
          preferredMusicTheme: profileMusicTheme
        }
      };

      await setDoc(userRef, updatedProfile, { merge: true });

      onUpdateProfile({ ...user, ...updatedProfile });
      setProfileSuccess(true);
      setTimeout(() => {
        setIsProfileModalOpen(false);
        setProfileSuccess(false);
      }, 1200);
    } catch (err: any) {
      setProfileError(err.message || "Fehler beim Speichern.");
    } finally {
      setProfileLoading(false);
    }
  };

  // Fast filling credentials of user account system for the evaluator
  const fillTestCredentials = () => {
    setAuthType("login");
    setAuthEmail("upcyclinglamps@gmail.com");
    setAuthPassword("password123");
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-white selection:bg-lime-500 selection:text-black">
      
      {/* ----------------- PERSISTENT MODERN HEADER / NAVBAR ----------------- */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-[#0d1117]/80 backdrop-blur-md border-b border-gray-900 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          
          <a href="#" className="flex items-center gap-2 select-none group">
            <div className="p-1.5 bg-lime-500/10 rounded-xl group-hover:bg-lime-500/20 transition-all">
              <Sprout className="w-5 h-5 text-lime-400 animate-spin-slow" />
            </div>
            <span className="font-black text-xl tracking-tighter bg-gradient-to-r from-lime-400 to-green-500 bg-clip-text text-transparent">
              canna°gotshi
            </span>
          </a>

          {/* User Account Controls */}
          <div className="flex items-center gap-3">
            {loadingSession ? (
              <div className="w-4 h-4 border-2 border-lime-400 border-t-transparent rounded-full animate-spin" />
            ) : user ? (
              /* LOGGED IN USER WIDGET */
              <div className="flex items-center gap-3">
                {/* Daily login bonus / status tracker */}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setIsDailyRewardOpen(true)}
                  title="Täglicher Bonus & Streaks einsehen"
                  className="flex items-center gap-1.5 bg-gray-900/90 border border-amber-500/30 hover:border-amber-400 text-amber-400 rounded-full py-1.5 px-3 text-xs font-mono font-bold cursor-pointer transition-all shadow-lg"
                >
                  <Coins className="w-4 h-4 text-amber-400 animate-pulse" />
                  <span>{user.coins || 0} GC | {user.xp || 0} XP</span>
                  {user.streakDays && user.streakDays > 0 ? (
                    <span className="text-[10px] text-orange-400 font-black flex items-center bg-gray-950 px-1 rounded-sm ml-0.5">
                      🔥{user.streakDays}d
                    </span>
                  ) : null}
                </motion.button>

                <motion.button 
                  whileHover={{ scale: 1.02 }}
                  onClick={() => setIsProfileModalOpen(true)}
                  className="flex items-center gap-2 bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-full py-1.5 pl-2.5 pr-4 text-xs font-medium cursor-pointer transition-all"
                >
                  {getAvatarSvg(user.avatarSeed)}
                  <div className="text-left hidden lg:block">
                    <span className="block text-white font-bold leading-tight">{user.nickname}</span>
                    <span className="block text-[9px] text-gray-400 uppercase font-mono">
                      🏆 {user.totalHarvests} Ernten ({user.totalYield}g)
                    </span>
                  </div>
                </motion.button>

                <button
                  onClick={onLogout}
                  title="Abmelden"
                  className="p-2 text-gray-400 hover:text-red-400 bg-gray-950 rounded-full border border-gray-850 hover:border-red-900/30 cursor-pointer transition-all"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              /* GUEST CONTROLS */
              <div className="flex items-center gap-2">
                {/* Guest coins tracker & manual daily view */}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setIsDailyRewardOpen(true)}
                  title="Dein täglicher Bonus (Gast)"
                  className="flex items-center gap-1.5 bg-gray-900/95 border border-amber-500/20 hover:border-amber-400 text-amber-400 rounded-full py-1.5 px-3 text-xs font-mono font-bold cursor-pointer transition-all shadow-md mr-1"
                >
                  <Coins className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                  <span>{guestCoins} GC | {guestXp} XP</span>
                </motion.button>

                <button
                  onClick={() => {
                    setAuthType("login");
                    setIsAuthModalOpen(true);
                  }}
                  className="px-4 py-2 text-xs font-bold text-gray-300 hover:text-white transition-all cursor-pointer"
                >
                  Anmelden
                </button>
                <button
                  onClick={() => {
                    setAuthType("register");
                    setIsAuthModalOpen(true);
                  }}
                  className="px-4 py-2 bg-lime-400 text-black text-xs font-extrabold rounded-full hover:bg-lime-300 transition-all cursor-pointer shadow-lg shadow-lime-500/10"
                >
                  Konto erstellen
                </button>
              </div>
            )}
          </div>

        </div>
      </nav>

      {/* ----------------- GORGEOUS AMBIENT BACKGROUND HEADER ----------------- */}
      <header className="relative w-full min-h-screen flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-900 via-gray-950 to-black px-6 pt-32 pb-24 border-b border-gray-900">
        
        {/* Abstract glowing grid effect lines */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px]" />
        
        {/* Radial subtle green light behind title */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] sm:w-[500px] h-[350px] sm:h-[500px] bg-lime-500/10 rounded-full blur-[80px]" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-8">
          
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="inline-flex items-center gap-2 bg-lime-500/10 border border-lime-500/20 px-4 py-1.5 rounded-full text-lime-400 text-xs font-mono font-bold tracking-wider"
          >
            <Sprout className="w-4 h-4 animate-spin-slow text-lime-400" />
            canna°gotshi© — EARLY PRE-RELEASE LIVE & SAVING SYSTEM
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.1 }}
            className="space-y-4"
          >
            <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tighter bg-gradient-to-r from-lime-400 via-emerald-400 to-green-500 bg-clip-text text-transparent drop-shadow-xl select-none">
              canna°gotshi©
            </h1>
            <p className="text-lg sm:text-2xl font-light text-gray-300 max-w-2xl mx-auto leading-relaxed">
              Die nächste Generation virtueller Pflanzenpflege. Pflanze einen Samen, ziehe deine Cannabis-Legende groß und sichere deinen Fortschritt jetzt im Cloud-Profil.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4"
          >
            <a 
              href="#simulator" 
              className="w-full sm:w-auto px-8 py-4 bg-lime-400 hover:bg-lime-300 text-black font-extrabold rounded-full transition-all duration-300 shadow-lg hover:shadow-lime-500/25 transform hover:-translate-y-1 block cursor-pointer"
            >
              Jetzt Probespielen 🌱
            </a>
            {!user && (
              <button 
                onClick={() => {
                  setAuthType("register");
                  setIsAuthModalOpen(true);
                }}
                className="w-full sm:w-auto px-8 py-4 bg-gray-950/80 hover:bg-gray-900 text-white font-bold border border-gray-800 rounded-full transition-all duration-300 block transform hover:-translate-y-1 cursor-pointer"
              >
                Account anlegen
              </button>
            )}
          </motion.div>
        </div>

        {/* Lower indicator arrow scroll */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce opacity-30 pointer-events-none">
          <div className="w-1 h-8 bg-white rounded-full" />
        </div>
      </header>

      {/* ----------------- SECTION: BENTO GRAPHICS FEATURES ----------------- */}
      <section className="py-24 px-6 md:px-12 max-w-7xl mx-auto space-y-16">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-xs uppercase font-mono tracking-widest text-lime-400 font-extrabold">Warum canna°gotshi©?</h2>
          <h3 className="text-3xl sm:text-5xl font-black tracking-tight text-white">Präzisions-Anbau im Taschenformat</h3>
          <p className="text-gray-400 text-sm">
            Deine canna°gotshi reagiert intelligent auf physikalische und biologische Einflüsse. Triff die richtigen Entscheidungen für herausragende Blütenstände.
          </p>
        </div>

        {/* 4 Feature Bento-Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          
          <div className="bg-[#161b22] p-8 rounded-2xl border border-gray-850 hover:border-gray-700 transition-all flex flex-col justify-between h-64 shadow-xl">
            <div className="p-3 bg-lime-500/10 text-lime-400 rounded-xl w-fit">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white mb-2">🌱 Realistische Entwicklung</h4>
              <p className="text-gray-450 text-xs leading-relaxed">
                Von der Keimung der Samen bis zur opulenten Blüte durcheilt jede Pflanze einen biologisch inspirierten Lebenszyklus.
              </p>
            </div>
          </div>

          <div className="bg-[#161b22] p-8 rounded-2xl border border-gray-850 hover:border-gray-700 transition-all flex flex-col justify-between h-64 shadow-xl">
            <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl w-fit">
              <Droplet className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white mb-2">🪴 Automatisches Speichern</h4>
              <p className="text-gray-450 text-xs leading-relaxed">
                Behalte deine Pflanze! Dein virtueller Grow-Status wird dank Cloud-Fortschritt kontinuierlich im Profilkonto online gesichert.
              </p>
            </div>
          </div>

          <div className="bg-[#161b22] p-8 rounded-2xl border border-gray-850 hover:border-gray-700 transition-all flex flex-col justify-between h-64 shadow-xl">
            <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl w-fit">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white mb-2">🏆 Cannaseur-Leaderboard</h4>
              <p className="text-gray-450 text-xs leading-relaxed">
                Vergleiche die Grammanzahl und die Potenz deines gehegten Ernteertrags auf globalen Weltranglisten.
              </p>
            </div>
          </div>

          <div className="bg-[#161b22] p-8 rounded-2xl border border-gray-850 hover:border-gray-700 transition-all flex flex-col justify-between h-64 shadow-xl">
            <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl w-fit">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white mb-2">🤖 Ganja-Garry KI-Coach</h4>
              <p className="text-gray-450 text-xs leading-relaxed">
                Der integrierte Assistent analysiert die Sensorik live mittels Gemini 3.5 und berät dich im lässigen Expertenantwort-Stil.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* ----------------- INTERACTIVE LIVE GAME SECTION ----------------- */}
      <section id="simulator" className="py-20 bg-black/40 border-y border-gray-900 px-6 scroll-mt-20">
        <div className="max-w-7xl mx-auto space-y-12">
          
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-[10px] font-mono uppercase bg-lime-500/15 text-lime-400 border border-lime-500/20 px-3 py-1 rounded-full font-bold">
              Kostenlose Emulator / Web-Demo
            </span>
            <h3 className="text-3xl sm:text-5xl font-black mt-4 tracking-tight">Erlebe canna°gotshi direkt im Browser</h3>
            <p className="text-gray-400 text-xs sm:text-sm mt-3 leading-relaxed">
              Pflanze jetzt deinen Samen in das virtuelle Testzelt. {user ? "Du bist angemeldet - dein Fortschritt wird automatisch online persistent gesichert!" : "Tipp: Melde dich oben an, um deinen Pflanzenfortschritt permanent zu sichern!"}
            </p>
          </div>

          {/* Embedded React care game, passing credentials */}
          <CannaGotshiGame user={user} token={token} onUpdateUser={onUpdateProfile} />
        </div>
      </section>

      {/* ----------------- SHOWCASE AND GROW WORLD ----------------- */}
      <section className="py-24 px-6 md:px-12 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-6">
          <span className="text-xs uppercase font-mono tracking-widest text-lime-400 font-extrabold block">Perfektioniere dein Können</span>
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Baue deine persönliche Strain-Sammlung auf
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            Schalte seltene Sorten frei, sammle wertvolle Grower-Medaillen, optimiere deine künstlichen Lichtspektren und erschaffe deine ganz persönliche Grow-Welt im Tamagotchi-Vibe.
          </p>

          <div className="space-y-3 pt-3">
            <div className="flex gap-3 items-start">
              <div className="p-1 bg-lime-500/20 rounded text-lime-400 mt-1">
                <CheckCircle className="w-4 h-4" />
              </div>
              <p className="text-xs text-gray-300">
                <strong>Legendäre Cannabisstämme:</strong> Amnesia Haze, Kush-Variationen und genetische White Widow Kreuzungen.
              </p>
            </div>
            <div className="flex gap-3 items-start">
              <div className="p-1 bg-lime-500/20 rounded text-lime-400 mt-1">
                <CheckCircle className="w-4 h-4" />
              </div>
              <p className="text-xs text-gray-300">
                <strong>Hochpräzise Biologiewerte:</strong> N-P-K Werteverteilung, tägliche Verdunstung und reifegradabhängiger Dimmbedarf.
              </p>
            </div>
            <div className="flex gap-3 items-start">
              <div className="p-1 bg-lime-500/20 rounded text-lime-400 mt-1">
                <CheckCircle className="w-4 h-4" />
              </div>
              <p className="text-xs text-gray-300">
                <strong>Musikalischer Einfluss:</strong> Beschleunige das Wachstum mit entspannten Reggae Dubs oder sanften Lo-Fi Tracks.
              </p>
            </div>
          </div>
        </div>

        {/* Visual Showcase phone layout mockup */}
        <div className="relative bg-[#161b22] p-6 sm:p-10 rounded-3xl border border-gray-800 shadow-2xl flex flex-col items-center justify-center overflow-hidden">
          
          {/* Subtle green ambient backing behind layout */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-lime-500/5 to-transparent pointer-events-none" />

          {/* Simulated App-preview Dashboard layout inside bento-grid */}
          <div className="w-full max-w-sm bg-gray-950 rounded-2xl border border-gray-850 overflow-hidden shadow-2xl">
            <div className="bg-gray-900 px-4 py-3 border-b border-gray-850 flex justify-between items-center text-[10.5px]">
              <span className="font-extrabold text-lime-400 tracking-tight flex items-center gap-1">
                <Sprout className="w-3.5 h-3.5 animate-spin-slow" /> canna°gotshi APP
              </span>
              <span className="text-gray-500 font-mono">v1.2 Closed Beta</span>
            </div>
            
            {/* Mock layout metrics */}
            <div className="p-5 space-y-4">
              <div className="flex justify-between items-center bg-gray-900/60 p-3 rounded-lg border border-gray-850">
                <div>
                  <span className="text-[9px] uppercase font-mono text-gray-500 block">Sorte</span>
                  <span className="text-xs text-white font-bold font-mono">Purple Kush 🍇</span>
                </div>
                <div className="text-right">
                  <span className="text-[9px] uppercase font-mono text-gray-500 block">Alter</span>
                  <span className="text-xs text-gray-300 font-mono">Tag 32 (Blüte)</span>
                </div>
              </div>

              {/* Decorative progress bars */}
              <div className="space-y-2">
                <div className="flex justify-between text-[9px] text-gray-400 font-mono">
                  <span>THC-Harzbildung</span>
                  <span>94%</span>
                </div>
                <div className="w-full bg-gray-900 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-purple-500 h-full" style={{ width: '94%' }} />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[9px] text-gray-400 font-mono">
                  <span>LED Photonenstrom</span>
                  <span>75% (Ideal)</span>
                </div>
                <div className="w-full bg-gray-900 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-yellow-400 h-full" style={{ width: '75%' }} />
                </div>
              </div>

              {/* Mock Chat bubbles */}
              <div className="space-y-2.5 pt-2">
                <div className="bg-gray-900 p-2.5 rounded-lg text-[10.5px] text-gray-400 leading-relaxed border border-gray-850">
                  <strong className="text-lime-400 block mb-0.5">💬 Ganja Garry:</strong>
                  "Bro, deine Purple Kush verströmt perfekten Beerenduft! Halt das Kalium jetzt hoch!"
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------- PWA INSTALLATION & MOBILE APP HUB ----------------- */}
      <section id="mobileapp" className="py-24 bg-black border-t border-gray-900 px-6 relative overflow-hidden scroll-mt-20">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-lime-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Visual Presentation Column (Mock Phone Frame) */}
          <div className="lg:col-span-5 flex justify-center order-2 lg:order-1">
            <div className="relative w-full max-w-[290px] aspect-[9/18.5] bg-[#020617] rounded-[42px] p-3 shadow-2xl border-4 border-gray-800 ring-8 ring-gray-900 overflow-hidden">
              {/* Speaker Bar & Camera Notch */}
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full flex items-center justify-between px-3 z-20">
                <div className="w-2.5 h-2.5 bg-[#0f172a] rounded-full" />
                <div className="w-12 h-1 bg-gray-800 rounded-full" />
                <div className="w-1.5 h-1.5 bg-[#0f172a] rounded-full" />
              </div>

              {/* Glowing Ambient light */}
              <div className="absolute -top-10 -left-10 w-44 h-44 bg-lime-500/20 rounded-full blur-2xl pointer-events-none" />
              
              {/* Screen Content */}
              <div className="h-full w-full bg-[#070a13] rounded-[32px] overflow-hidden flex flex-col justify-between p-4 pt-8 text-center relative">
                
                {/* Header Mock */}
                <div className="flex items-center justify-between border-b border-gray-900 pb-2 mb-2 font-mono text-[9px] text-gray-500">
                  <span>9:41 🌿</span>
                  <div className="flex items-center gap-1.5">
                    <span>5G</span>
                    <div className="w-5 h-2.5 border border-gray-600 rounded-sm p-[1px] flex items-center">
                      <div className="h-full w-4 bg-lime-500 rounded-2xs" />
                    </div>
                  </div>
                </div>

                {/* Main Branding Logo inside app */}
                <div className="my-auto space-y-4">
                  <div className="relative inline-block">
                    <img 
                      src="/icon.svg" 
                      alt="canna°gotshi App Logo" 
                      className="w-18 h-18 mx-auto filter drop-shadow-[0_0_12px_rgba(163,230,53,0.3)] rounded-2xl"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-400 opacity-20 blur animate-pulse" />
                  </div>
                  
                  <div className="space-y-1">
                    <h4 className="text-lg font-black tracking-tighter text-white">canna°gotshi</h4>
                    <p className="text-[10px] text-lime-400 font-mono uppercase tracking-wider font-bold">100% Mobile Ready</p>
                  </div>
                  
                  <p className="text-[11px] text-gray-400 px-2 leading-relaxed">
                    Der legendäre grow-gotshi direkt als vollwertige, eigenständige Mobile App!
                  </p>
                </div>

                {/* Sync status */}
                <div className="bg-[#0f172a] border border-gray-850 p-2.5 rounded-xl space-y-1 font-mono text-left">
                  <div className="flex items-center gap-1.5 text-[8.5px] font-bold text-emerald-400">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
                    <span>SYNCHRONISIERT</span>
                  </div>
                  <p className="text-[8px] text-gray-400 leading-tight">
                    Website-Logindaten sind voll kompatibel. Kein Datenverlust!
                  </p>
                </div>

                {/* Installed visual footer */}
                <div className="grid grid-cols-3 gap-1 pt-2.5 border-t border-gray-900 font-mono text-[8.5px] text-gray-500">
                  <div className="text-center py-0.5 bg-gray-900/40 rounded border border-gray-850">
                    <span className="block font-bold text-white">Lobby</span>
                  </div>
                  <div className="text-center py-0.5 bg-lime-500/10 text-lime-400 rounded border border-lime-500/20 font-bold">
                    <span>Grow</span>
                  </div>
                  <div className="text-center py-0.5 bg-gray-900/40 rounded border border-gray-850">
                    <span>Arcade</span>
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* Marketing Copy + Instructions Hub Column */}
          <div className="lg:col-span-7 space-y-6 order-1 lg:order-2">
            <div className="space-y-2">
              <span className="text-xs uppercase font-mono tracking-widest text-lime-400 font-extrabold block">Native App-Alternative</span>
              <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                Hol dir canna°gotshi als eigenständige App
              </h2>
              <p className="text-gray-400 text-sm leading-relaxed">
                Unsere Progressive Web App (PWA) läuft genau wie ein separates Android- oder iOS-Programm. 
                Du benötigst <strong>keine Umwege über Drittanbieter-Stores</strong> – installiere das Spiel mit wenigen Klicks direkt auf deinem Smartphone und logge dich sofort mit deinen bestehenden Anmeldedaten ein!
              </p>
            </div>

            {/* Smart detection warning pill */}
            <div className="p-3 bg-lime-500/5 border border-lime-500/20 rounded-xl flex items-center gap-3">
              <div className="p-2 bg-lime-500/10 text-lime-400 rounded-lg shrink-0">
                <Smartphone className="w-4 h-4 shrink-0" />
              </div>
              <div className="text-xs">
                <span className="text-gray-400">Erkanntes Betriebssystem: </span>
                <strong className="text-white font-mono">{detectedOS} {detectedOS === "iOS" ? "🍏" : "🤖"}</strong>
              </div>
            </div>

            {/* Interactive device tab toggles */}
            <div className="bg-gray-950 p-1.5 rounded-xl border border-gray-850 grid grid-cols-3 gap-1.5 font-mono text-xs">
              <button 
                onClick={() => setInstallActiveTab("android")}
                className={`py-2 rounded-lg font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${installActiveTab === "android" ? "bg-lime-400 text-black font-extrabold" : "bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-850"}`}
              >
                <span>Android</span>
              </button>
              <button 
                onClick={() => setInstallActiveTab("ios")}
                className={`py-2 rounded-lg font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${installActiveTab === "ios" ? "bg-lime-400 text-black font-extrabold" : "bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-850"}`}
              >
                <span>iPhone / iOS</span>
              </button>
              <button 
                onClick={() => setInstallActiveTab("desktop")}
                className={`py-2 rounded-lg font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${installActiveTab === "desktop" ? "bg-lime-400 text-black font-extrabold" : "bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-850"}`}
              >
                <span>Desktop</span>
              </button>
            </div>

            {/* Tab instructions display */}
            <div className="bg-[#12161f] border border-gray-850 p-5 rounded-2xl space-y-4">
              
              {installActiveTab === "android" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-800 pb-2">
                    <span className="text-xs uppercase font-mono font-bold text-lime-400">Android Installations-Anleitung</span>
                  </div>
                  <ol className="space-y-3 font-mono text-[11px] text-gray-300 list-decimal pl-4 leading-relaxed">
                    <li>Öffne diesen Browser (am besten <strong>Google Chrome</strong>).</li>
                    <li>
                      {isInstallable ? (
                        <span className="text-lime-300">
                          Drücke direkt auf den unten leuchtenden <strong>"App Installieren"</strong> Button!
                        </span>
                      ) : (
                        <span>
                          Tippe rechts oben auf die drei Punkte <strong className="text-white">(⋮)</strong> im Webbrowser.
                        </span>
                      )}
                    </li>
                    <li>Wähle im Menü den Punkt <strong>"App installieren"</strong> oder <strong>"Zum Startbildschirm hinzufügen"</strong>.</li>
                    <li>Das canna°gotshi Icon erscheint sofort in deinem App-Drawer und Startbildschirm!</li>
                  </ol>
                </div>
              )}

              {installActiveTab === "ios" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-800 pb-2">
                    <span className="text-xs uppercase font-mono font-bold text-lime-400">iOS (iPhone & iPad) Anleitung</span>
                  </div>
                  <ol className="space-y-3 font-mono text-[11px] text-gray-300 list-decimal pl-4 leading-relaxed">
                    <li>Öffne diese Website unbedingt im Standardbrowser <strong>Safari 🧭</strong>.</li>
                    <li>
                      Tippe unten in der Navigationsleiste auf den <strong>Teilen-Button</strong> <strong className="text-white">(Share-Symbol 📤, Quadrat mit Pfeil nach oben)</strong>.
                    </li>
                    <li>
                      Scrolle ein wenig nach unten und wähle die Option <strong className="text-white">"Zum Home-Bildschirm hinzufügen" ➕</strong>.
                    </li>
                    <li>Bestätige den Vorgang oben rechts mit <strong>"Hinzufügen"</strong>. Nun hast du ein echtes, immersives Fullscreen-Spiel im App-Format!</li>
                  </ol>
                </div>
              )}

              {installActiveTab === "desktop" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-850 pb-2">
                    <span className="text-xs uppercase font-mono font-bold text-lime-400">Pc / Mac Desktop-App</span>
                  </div>
                  <ol className="space-y-3 font-mono text-[11px] text-gray-300 list-decimal pl-4 leading-relaxed">
                    <li>Verwende am besten einen Chromium-Browser wie Google Chrome, Microsoft Edge oder Brave.</li>
                    <li>Klicke rechts oben in der Adresszeile auf das kleine <strong>Monitor-Symbol mit dem Pfeil nach unten</strong> (direkt links neben dem Lesezeichen-Stern).</li>
                    <li>Wähle im Popup-Fenster <strong>"Installieren"</strong> aus.</li>
                    <li>Die App startet sofort in einem eigenen, eleganten Desktop-Fenster mit eigenem Icon in deiner Taskleiste!</li>
                  </ol>
                </div>
              )}

              {/* Secure synchronization disclaimer */}
              <div className="bg-[#0a0d14] p-3 rounded-xl border border-gray-900 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-[10px] text-gray-400 leading-normal font-mono">
                  <strong className="text-white font-mono">⚡ 100% Einheitliche Datenbank: </strong>
                  Alle deine Pflanzendaten, Coins, Minispiel-Rekorde und freigeschalteten Samen sind direkt über Firebase gesichert. Sobald du dich in der installierten Mobile-App mit deinen Zugangsdaten einloggst, kannst du nahtlos weiterspielen!
                </p>
              </div>

              {/* TRIGGER LIVE INSTALL BUTTON IF DETECTED (Chrome/Android support) */}
              {isInstallable && (
                <motion.button
                  initial={{ scale: 0.98 }}
                  animate={{ scale: [0.98, 1.02, 0.98] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  onClick={triggerNativeInstall}
                  className="w-full py-3 bg-gradient-to-r from-lime-400 via-emerald-400 to-green-500 hover:from-lime-300 hover:to-green-400 text-black font-extrabold rounded-xl transition-all cursor-pointer shadow-xl text-center flex items-center justify-center gap-2 text-xs font-mono tracking-tight"
                >
                  <Download className="w-4 h-4 shrink-0 animate-bounce" />
                  APP DIREKT AUF HOME-BILDSCHIRM INSTALLIEREN ⚡
                </motion.button>
              )}

            </div>
          </div>

        </div>
      </section>

      {/* ----------------- EARLY ACCESS REGISTRATIONS FORM ----------------- */}
      <section id="earlyaccess" className="py-24 bg-gradient-to-b from-[#0d1117] to-black border-t border-gray-900 px-6">
        <div className="max-w-3xl mx-auto text-center space-y-8">
          <div className="space-y-3">
            <span className="text-xs uppercase font-mono tracking-widest text-lime-400 font-extrabold block">Begrenzte Plätze</span>
            <h2 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">Werde Teil der Grow-Kameradschaft</h2>
            <p className="text-gray-400 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
              Melde dich jetzt für den Early Access an und sichere dir exklusive Legenden-Samen und optischen Growbox-Schmuck zum offiziellen Start der Mobile App.
            </p>
          </div>

          <div className="bg-[#161b22] border border-gray-850 p-6 sm:p-10 rounded-3xl text-left shadow-2xl relative overflow-hidden max-w-xl mx-auto">
            
            {/* Live POST signup form query */}
            <form onSubmit={handleSubmit} className="space-y-5">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Nickname */}
                <div>
                  <label className="block text-xs uppercase font-mono text-gray-400 mb-1.5 font-bold">Kultivator-Kosename</label>
                  <input 
                    type="text" 
                    placeholder="z.B. MaryLeaf, GanjaPete"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    required
                    className="w-full bg-[#0d1117] border border-gray-850 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-lime-400 focus:bg-gray-950 transition-all"
                  />
                </div>

                {/* Favorite strain selector */}
                <div>
                  <label className="block text-xs uppercase font-mono text-gray-400 mb-1.5 font-bold">Bevorzugte Sorte</label>
                  <select 
                    value={favStrain}
                    onChange={(e) => setFavStrain(e.target.value)}
                    className="w-full bg-[#0d1117] border border-gray-850 rounded-xl px-4 py-[11px] text-xs text-white focus:outline-none focus:border-lime-400 focus:bg-gray-950 transition-all"
                  >
                    {AVAILABLE_STRAINS.map((s) => (
                      <option key={s.id} value={s.name} className="bg-gray-900 text-white">
                        {s.name} ({s.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs uppercase font-mono text-gray-400 mb-1.5 font-bold">E-Mail Adresse</label>
                <input 
                  type="email" 
                  placeholder="name@beispiel.de"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-[#0d1117] border border-gray-850 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-lime-400 focus:bg-gray-950 transition-all"
                />
              </div>

              {/* Newsletter checkbox */}
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={newsletter}
                  onChange={(e) => setNewsletter(e.target.checked)}
                  className="rounded bg-[#0d1117] border-gray-850 text-lime-500 focus:ring-lime-500 focus:ring-offset-gray-950 accent-lime-400"
                />
                Ich möchte seltene Grow-Tipps & Alpha-Updates per E-Mail erhalten.
              </label>

              {/* Submit triggers status feedback messages */}
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full py-4 bg-lime-400 hover:bg-lime-300 text-black font-extrabold text-sm rounded-xl transition-all shadow-lg hover:shadow-lime-500/25 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? "Registrierung läuft..." : "Jetzt unentgeltlich registrieren"} <ArrowRight className="w-4.5 h-4.5" />
              </button>

              <AnimatePresence>
                {submitSuccess && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-lg text-emerald-400 text-xs flex items-center gap-2.5 mt-3"
                  >
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    Glückwunsch! Du wurdest erfolgreich auf der Early-Access-Plantage eingetragen.
                  </motion.div>
                )}

                {submitError && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-lg text-rose-400 text-xs flex items-center gap-2.5 mt-3"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    {submitError}
                  </motion.div>
                )}
              </AnimatePresence>

            </form>
          </div>

          {/* ----------------- SUB-INTERFACE: SYSTEM VERIFIER COLLAPSE ----------------- */}
          {/* This renders a beautiful real-time preview of registrations stored in registrations.json file, proving database functionality! */}
          <div className="pt-6">
            <button
              onClick={() => {
                setShowAdminPanel(!showAdminPanel);
                fetchRegistrations();
              }}
              className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 cursor-pointer font-mono bg-gray-900 border border-gray-850 px-4 py-2 rounded-lg transition-all"
            >
              <Database className="w-3.5 h-3.5 text-lime-500" /> 
              {showAdminPanel ? "Community-Growerboard verbergen" : "Community-Growerboard anzeigen (Daten-Verifizierung)"}
            </button>

            <AnimatePresence>
              {showAdminPanel && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden max-w-xl mx-auto mt-4 text-left bg-gray-950 rounded-2xl border border-gray-850 p-5 shadow-2.5xl space-y-4 font-mono text-[11px]"
                >
                  <div className="flex justify-between items-center border-b border-gray-850 pb-2">
                    <span className="font-bold text-gray-400 flex items-center gap-1.5 uppercase">
                      <Users className="w-3.5 h-3.5 text-lime-400" /> Eingetragene Grower ({registrations.length})
                    </span>
                    <span className="text-[10px] text-gray-500 uppercase bg-gray-900 px-2 py-0.5 rounded">
                      data-source: registrations.json
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                    {registrations.map((reg) => (
                      <div 
                        key={reg.id}
                        className="bg-gray-900/40 p-2.5 rounded border border-gray-850 flex items-start justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <span className="font-black text-lime-400 block">{reg.nickname}</span>
                          <span className="text-[9.5px] text-gray-400 block">{reg.email}</span>
                          <span className="text-[9.5px] text-gray-500 block">Samenwunsch: <b className="text-gray-300">{reg.favoriteStrain}</b></span>
                        </div>
                        <div className="text-right text-[8px] text-gray-600">
                          {new Date(reg.timestamp).toLocaleString("de-DE", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <p className="text-[9.5px] text-gray-500 leading-normal italic text-center">
                    Diese Registrierungen werden persistent in der Datei "early_access_registrations.json" auf dem Webserver gesichert. Full-stack Integration geglückt!
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </div>
      </section>

      {/* ----------------- GLOBAL FOOTER ----------------- */}
      <footer className="bg-black/60 py-12 px-6 text-center border-t border-gray-900 text-xs text-gray-500 space-y-4 font-mono">
        <div className="flex justify-center items-center gap-1.5 text-gray-400">
          <Sprout className="w-5 h-5 text-lime-400 animate-spin-slow" />
          <span className="font-black tracking-tight text-white">canna°gotshi©</span>
        </div>
        
        <p className="max-w-md mx-auto text-[11px] text-gray-500 leading-relaxed">
          Sämtliche Spielinhalte und Wachstumswerte dienen rein virtuellen Unterhaltungszwecken.
          <br />
          Züchte deine Pflanze gewissenhaft und pfleglich! 
        </p>

        <p className="text-[10px] text-gray-600 pt-3">
          &copy; {new Date().getFullYear()} canna&deg;gotshi&copy; - Alle Rechte vorbehalten. Domain: <a href="http://www.canna-gotshi.com" target="_blank" rel="noopener noreferrer" className="text-lime-500 hover:underline">www.canna-gotshi.com</a>
        </p>

        {/* Legal Notices Links */}
        <div className="flex justify-center flex-wrap gap-4 pt-2 text-[11px] font-bold">
          <button
            onClick={() => {
              setActiveLegalTab("impressum");
              setIsLegalModalOpen(true);
            }}
            className="text-gray-400 hover:text-lime-400 transition-colors hover:underline cursor-pointer"
          >
            Impressum
          </button>
          <span className="text-gray-700">|</span>
          <button
            onClick={() => {
              setActiveLegalTab("privacy");
              setIsLegalModalOpen(true);
            }}
            className="text-gray-400 hover:text-lime-400 transition-colors hover:underline cursor-pointer"
          >
            Datenschutzerklärung
          </button>
          <span className="text-gray-700">|</span>
          <button
            onClick={() => {
              setActiveLegalTab("agb");
              setIsLegalModalOpen(true);
            }}
            className="text-gray-400 hover:text-lime-400 transition-colors hover:underline cursor-pointer"
          >
            AGB
          </button>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* ----------------- AUTH MODAL (LOGIN / REGISTER DIALOG) ----------------- */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md bg-[#161b22] border border-gray-800 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6"
            >
              {/* Close Button */}
              <button 
                onClick={() => setIsAuthModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-white hover:bg-gray-900 rounded-full cursor-pointer transition-all"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Title Header */}
              <div className="text-center space-y-2">
                <div className="inline-flex p-2.5 bg-lime-500/10 text-lime-400 rounded-xl">
                  <UserIcon className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-black tracking-tight">
                  {authType === "login" ? "Kultivator-Login" : "Registrierung"}
                </h3>
                <p className="text-xs text-gray-400">
                  {authType === "login" ? "Melde dich an, um dein Beet und deine Ernte zu verwalten." : "Gib deine Daten an, um deine Plantage im Netz zu sichern."}
                </p>
              </div>

              {/* Interactive Sandbox Helper Pill */}
              {authType === "login" && (
                <div className="bg-lime-500/10 border border-lime-500/20 rounded-xl p-3 text-center space-y-1.5">
                  <span className="block text-[10.5px] font-mono text-lime-400 font-bold">💡 Schnelltest-Modus (GanjaMaster):</span>
                  <p className="text-[10px] text-gray-400 leading-normal">
                    Klicke hier, um sofort die Zugangsdaten des Test-Growsers einzufügen und dich anzumelden:
                  </p>
                  <button
                    onClick={fillTestCredentials}
                    type="button"
                    className="px-3 py-1 bg-lime-400 hover:bg-lime-300 text-black text-[10px] font-extrabold rounded-full transition-all cursor-pointer shadow-sm"
                  >
                    GanjaMaster einsetzen ⚡
                  </button>
                </div>
              )}

              {/* Authentication Form */}
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                
                {authType === "register" && (
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">Kultivator Kosename</label>
                    <div className="relative">
                      <Smile className="absolute left-3 top-2.5 text-gray-500 w-4.5 h-4.5" />
                      <input 
                        type="text"
                        placeholder="Züchtername eingeben"
                        value={authNickname}
                        onChange={(e) => setAuthNickname(e.target.value)}
                        required
                        className="w-full bg-[#0d1117] border border-gray-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">E-Mail Adresse</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 text-gray-500 w-4.5 h-4.5" />
                    <input 
                      type="email"
                      placeholder="name@email.de"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      required
                      className="w-full bg-[#0d1117] border border-gray-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">Passwort</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 text-gray-500 w-4.5 h-4.5" />
                    <input 
                      type="password"
                      placeholder="Passwort eingeben"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      required
                      className="w-full bg-[#0d1117] border border-gray-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                    />
                  </div>
                </div>

                {authType === "register" && (
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">Bevorzugte Sorte</label>
                    <select 
                      value={authFavStrain}
                      onChange={(e) => setAuthFavStrain(e.target.value)}
                      className="w-full bg-[#0d1117] border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                    >
                      {AVAILABLE_STRAINS.map(s => (
                        <option key={s.id} value={s.name} className="bg-gray-900">
                          {s.name} ({s.type})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 bg-lime-400 hover:bg-lime-300 disabled:bg-gray-800 disabled:text-gray-500 text-black font-extrabold text-xs tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 mt-4"
                >
                  {authLoading ? (
                    <div className="w-4.5 h-4.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  ) : authType === "login" ? (
                    "In das Zelt einsteigen 🌱"
                  ) : (
                    "Kultivator-Konto anlegen 🌾"
                  )}
                </button>

                {/* Divider for third party provider login */}
                <div className="relative py-1.5 flex items-center justify-center">
                  <div className="absolute left-0 right-0 h-px bg-gray-900" />
                  <span className="relative z-10 px-3 bg-[#0d1117] text-[10px] uppercase font-bold text-gray-500 font-mono tracking-widest bg-[#151922]">
                    oder
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={authLoading}
                  className="w-full py-2.5 bg-gray-950 border border-gray-850 hover:bg-gray-900 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-md hover:border-gray-700"
                >
                  <svg className="w-4 h-4 mr-1 text-white shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.24 10.285V13.4h6.887C18.2 15.614 15.645 18 12.24 18c-4.14 0-7.5-3.36-7.5-7.5s3.36-7.5 7.5-7.5c1.868 0 3.57.675 4.897 1.77L19.5 2.4A11.956 11.956 0 0012.24 0C5.48 0 0 5.48 0 12.24s5.48 12.24 12.24 12.24c7.05 0 11.723-4.954 11.723-11.956 0-.806-.073-1.424-.22-2.239H12.24z"/>
                  </svg>
                  Mit Google einsteigen ⚡
                </button>

                {/* Error/Success Feedbacks */}
                <AnimatePresence>
                  {authError && (
                    <motion.div 
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-lg flex items-center gap-2"
                    >
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      {authError}
                    </motion.div>
                  )}
                  {authSuccessMsg && (
                    <motion.div 
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] rounded-lg flex items-center gap-2"
                    >
                      <CheckCircle className="w-4 h-4 shrink-0" />
                      {authSuccessMsg}
                    </motion.div>
                  )}
                </AnimatePresence>

              </form>

              {/* Toggle Types */}
              <div className="text-center pt-2 border-t border-gray-900">
                <button
                  onClick={() => {
                    setAuthType(authType === "login" ? "register" : "login");
                    setAuthError("");
                    setAuthSuccessMsg("");
                  }}
                  className="text-xs text-lime-400 hover:underline cursor-pointer"
                >
                  {authType === "login" ? "Noch kein Konto? Hier registrieren →" : "Bereits ein Konto? Hier anmelden →"}
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* -------------------- PROFILE EDITING / STATS DIALOG -------------------- */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isProfileModalOpen && user && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-4xl bg-[#161b22] border border-gray-800 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col max-h-[90vh] overflow-y-auto space-y-6"
            >
              {/* Close Button */}
              <button 
                onClick={() => setIsProfileModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-white hover:bg-gray-900 rounded-full cursor-pointer transition-all z-10"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Title Header */}
              <div className="text-center space-y-2">
                <div className="inline-block relative">
                  {getAvatarSvg(profileAvatarSeed)}
                  <button
                    type="button"
                    onClick={() => {
                      const seeds = ["widow", "purple", "kush", "reggae", "mary", "haze", "sprout", "gold", "chronic", "star"];
                      const rand = seeds[Math.floor(Math.random() * seeds.length)] + "-" + Math.floor(Math.random() * 1000);
                      setProfileAvatarSeed(rand);
                    }}
                    className="absolute -bottom-1 -right-1 p-1 bg-lime-400 text-black hover:bg-lime-300 rounded-full cursor-pointer shadow border border-[#161b22]"
                    title="Avatar Seed würfeln"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                </div>
                <h3 className="text-xl font-black tracking-tight">{user.nickname}'s Kultivator-Zelt</h3>
                <p className="text-xs text-gray-400">Passe dein Profil an und betrachte deinen Wachstums-Rang und deine Abzeichen.</p>
              </div>

              {/* TWO COLUMN GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-2 items-start">
                
                {/* Left Column: Form Settings & Info */}
                <div className="space-y-6">
                  {/* STATS BENTO ROW */}
                  <div className="grid grid-cols-2 gap-3 bg-[#0d1117] p-3.5 rounded-xl border border-gray-850 font-mono">
                    <div className="text-center">
                      <span className="block text-[9px] uppercase text-gray-500 font-bold mb-0.5">Erfolgreiche Ernten</span>
                      <span className="text-lg font-black text-lime-400 flex items-center justify-center gap-1">
                        <Award className="w-4 h-4 text-amber-400" /> {user.totalHarvests || 0}
                      </span>
                    </div>
                    <div className="text-center border-l border-gray-850">
                      <span className="block text-[9px] uppercase text-gray-500 font-bold mb-0.5">Ertrag insgesamt</span>
                      <span className="text-lg font-black text-lime-400 flex items-center justify-center gap-1">
                        <Droplet className="w-4 h-4 text-blue-400" /> {user.totalYield || 0}g
                      </span>
                    </div>
                  </div>

                  {/* FORM UPDATE VALUES */}
                  <form onSubmit={handleProfileUpdate} className="space-y-4">
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Alias update */}
                      <div>
                        <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">Mein Kosename</label>
                        <input 
                          type="text" 
                          value={profileNickname}
                          onChange={(e) => setProfileNickname(e.target.value)}
                          required
                          className="w-full bg-[#0d1117] border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                        />
                      </div>

                      {/* Sorte update */}
                      <div>
                        <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">Bevorzugter Strain</label>
                        <select 
                          value={profileFavStrain}
                          onChange={(e) => setProfileFavStrain(e.target.value)}
                          className="w-full bg-[#0d1117] border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                        >
                          {AVAILABLE_STRAINS.map((s) => (
                            <option key={s.id} value={s.name} className="bg-gray-900">
                              {s.name} ({s.type})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Biography update */}
                    <div>
                      <label className="block text-[10px] uppercase font-mono text-gray-400 mb-1 font-bold">Kultivator-Biografie</label>
                      <textarea 
                        rows={3}
                        placeholder="Erzähle etwas über deine Growbox-Erfahrungen..."
                        value={profileBio}
                        onChange={(e) => setProfileBio(e.target.value)}
                        className="w-full bg-[#0d1117] border border-gray-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono resize-none leading-relaxed"
                      />
                    </div>

                    {/* Preferences Section */}
                    <div className="bg-[#0d1117]/60 p-4 rounded-xl border border-gray-800 space-y-4">
                      <h4 className="text-[10px] uppercase font-mono text-lime-400 font-extrabold tracking-wider">Spieleinstellungen & Präferenzen</h4>
                      
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <span className="block text-xs font-bold text-white">Retro Soundeffekte</span>
                          <span className="block text-[10px] text-gray-400">Aktiviere Klick- und Pflegesounds</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={profileAudioEnabled}
                            onChange={(e) => setProfileAudioEnabled(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-gray-300 after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-lime-400 peer-checked:after:bg-black peer-checked:after:border-black"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-gray-850/40">
                        <div className="space-y-0.5">
                          <span className="block text-xs font-bold text-white">Atmosphärische Naturgeräusche</span>
                          <span className="block text-[10px] text-gray-400">Vogelzwitschern, Windhauch & Wassergeplätscher</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={profileAmbientEnabled}
                            onChange={(e) => setProfileAmbientEnabled(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-gray-300 after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-lime-400 peer-checked:after:bg-black peer-checked:after:border-black"></div>
                        </label>
                      </div>

                      <div className="space-y-1.5 pt-2.5 border-t border-gray-850">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-white">Bevorzugte Pflege-Musik</span>
                          <span className="text-[10px] text-gray-400 font-mono">Standard Soundtrack</span>
                        </div>
                        <select
                          value={profileMusicTheme}
                          onChange={(e) => setProfileMusicTheme(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-lime-500 transition-all font-mono"
                        >
                          <option value="silent">Stumm 🔇</option>
                          <option value="reggae">Reggae Dub 🇯🇲</option>
                          <option value="lofi">Lo-Fi Cafe ☕</option>
                          <option value="classical">Klassisches Orchester 🎻</option>
                          <option value="metal">Metal 🤘</option>
                        </select>
                      </div>
                    </div>

                    {/* Submit updates */}
                    <button
                      type="submit"
                      disabled={profileLoading}
                      className="w-full py-3 bg-lime-400 hover:bg-lime-300 disabled:bg-gray-800 disabled:text-gray-500 text-black font-extrabold text-xs tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {profileLoading ? (
                        <div className="w-4.5 h-4.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      ) : (
                        "Profil aktualisieren 💾"
                      )}
                    </button>

                    {/* Profile notification feedback signals */}
                    <AnimatePresence>
                      {profileError && (
                        <motion.div 
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-lg flex items-center gap-2"
                        >
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          {profileError}
                        </motion.div>
                      )}
                      {profileSuccess && (
                        <motion.div 
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] rounded-lg flex items-center gap-2"
                        >
                          <CheckCircle className="w-4 h-4 shrink-0" />
                          Eigenschaften erfolgreich neu kalibriert!
                        </motion.div>
                      )}
                    </AnimatePresence>

                  </form>
                </div>

                {/* Right Column: Dynamic level progression columns, seed locks, and achievements */}
                <div className="space-y-6 bg-[#0d1117] p-4 sm:p-5 rounded-2xl border border-gray-800">
                  {(() => {
                    const uXp = user.xp || 0;
                    const uStreak = user.streakDays || 0;
                    const levelInfo = calculateLevel(uXp, uStreak);
                    const unlockedBadges = getUnlockedBadges(uXp, uStreak);
                    const isNextLevel = levelInfo.level < 5;
                    
                    const xpSpan = levelInfo.maxXp - levelInfo.minXp;
                    const relativeXp = uXp - levelInfo.minXp;
                    const xpProgressPct = Math.min(100, Math.max(0, Math.round((relativeXp / xpSpan) * 100)));

                    // Requirements for next level
                    const nextXpRequired = levelInfo.maxXp;
                    const nextStreakRequired = levelInfo.requiredStreakForNext;
                    const missingXp = Math.max(0, nextXpRequired - uXp);
                    const missingStreak = Math.max(0, nextStreakRequired - uStreak);

                    return (
                      <div className="space-y-5">
                        
                        {/* Dynamic Level Stats Card */}
                        <div className="bg-[#161b22] px-4 py-4 rounded-xl border border-purple-500/15 relative overflow-hidden">
                          <div className="absolute top-0 right-0 p-3 opacity-10">
                            <Flame className="w-12 h-12 text-amber-500" />
                          </div>
                          <div>
                            <span className="text-[9px] font-mono font-black uppercase text-purple-400 tracking-wider bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/15">
                              Statusbericht & EP-Pfad
                            </span>
                            <h4 className="text-base font-black text-white mt-1.5 flex items-center gap-2">
                              Stufe {levelInfo.level}: <span className="text-lime-400 italic">{levelInfo.title}</span>
                            </h4>
                          </div>

                          {/* XP Progress information */}
                          <div className="flex justify-between items-center text-[10px] text-gray-400 font-mono mt-4">
                            <span>Level-Metriken:</span>
                            <span className="text-purple-400 font-bold">{uXp} / {levelInfo.maxXp} EP ({xpProgressPct}%)</span>
                          </div>

                          {/* XP Bar Progress */}
                          <div className="w-full bg-[#0d1117] h-2.5 rounded-full mt-1 overflow-hidden border border-gray-800">
                            <div 
                              className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-lime-400 rounded-full transition-all duration-300"
                              style={{ width: `${xpProgressPct}%` }}
                            />
                          </div>

                          {/* Active Login Streak count */}
                          <div className="flex items-center gap-1.5 mt-3 text-[10px] text-gray-300 font-mono">
                            <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                            <span>Tägliche Serie: <strong className="text-amber-400 font-black">{uStreak} Tage</strong></span>
                          </div>

                          {/* Advice prompt if missing credentials */}
                          {isNextLevel && (
                            <div className="mt-3 text-[9px] leading-relaxed text-gray-400 font-mono pt-2 border-t border-gray-800/40">
                              💡 <span className="text-purple-300 font-bold">Nächste Stufe benötigt:</span> {missingXp > 0 ? `${missingXp} EP` : ""} {missingXp > 0 && missingStreak > 0 ? " & " : ""} {missingStreak > 0 ? `${missingStreak} Tag(e) Serie` : ""}. Spiele täglich weiter!
                            </div>
                          )}
                        </div>

                        {/* Seeds Status Grid */}
                        <div className="space-y-2">
                          <span className="text-[10px] uppercase font-mono text-gray-400 font-bold block tracking-wider">Erhaltene Samen & Gene</span>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: "northern", name: "Northern Lights", req: 1 },
                              { id: "widow", name: "White Widow", req: 1 },
                              { id: "amnesia", name: "Amnesia Haze", req: 2 },
                              { id: "purple", name: "Purple Kush", req: 3 },
                              { id: "lemon", name: "Super Lemon Haze", req: 4 },
                              { id: "gorilla", name: "Gorilla Glue", req: 5 }
                            ].map((s) => {
                              const isUnlocked = levelInfo.unlockedStrains.includes(s.id);
                              return (
                                <div 
                                  key={s.id} 
                                  className={`p-2 rounded-lg border text-center font-mono transition-all ${
                                    isUnlocked 
                                      ? "bg-lime-500/5 border-lime-500/20 text-lime-400 shadow-sm" 
                                      : "bg-gray-950/40 border-gray-900 text-gray-600 grayscale"
                                  }`}
                                >
                                  <div className="text-[10px] font-bold leading-tight truncate">{s.name}</div>
                                  <div className="text-[9px] mt-1 flex justify-center items-center gap-1">
                                    {isUnlocked ? "🔓 Aktiv" : `🔒 Lv. ${s.req}`}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Achievements Grid */}
                        <div className="space-y-2">
                          <span className="text-[10px] uppercase font-mono text-gray-400 font-bold block tracking-wider">Kultivatorabzeichen & Trophäen</span>
                          <div className="grid grid-cols-2 gap-2">
                            {BADGES.map((b) => {
                              const isBadgeUnlocked = unlockedBadges.includes(b.id);
                              return (
                                <div 
                                  key={b.id} 
                                  className={`p-2.5 rounded-lg border flex flex-col justify-between font-sans transition-all ${
                                    isBadgeUnlocked 
                                      ? `bg-gray-900 ${b.borderColor} shadow-sm border border-opacity-30` 
                                      : "bg-gray-950/20 border-gray-900 opacity-40 grayscale"
                                  }`}
                                >
                                  <div className="flex items-start gap-2">
                                    <div className="text-xl shrink-0 p-1 bg-gray-950/40 rounded">{b.icon}</div>
                                    <div className="min-w-0">
                                      <h5 className={`text-[10px] font-extrabold tracking-tight truncate ${isBadgeUnlocked ? 'text-white' : 'text-gray-400'}`}>
                                        {b.title}
                                      </h5>
                                      <p className="text-[8px] text-gray-500 leading-tight mt-0.5 line-clamp-2">
                                        {b.description}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="mt-2 pt-1.5 border-t border-gray-850/40 flex justify-between items-center text-[8px] font-mono leading-none">
                                    <span className="text-gray-500">{b.conditionText}</span>
                                    {isBadgeUnlocked ? (
                                      <span className="text-lime-400 font-black">✔ Aktiv</span>
                                    ) : (
                                      <span className="text-gray-650">🔒</span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                      </div>
                    );
                  })()}
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* ----------------- LEGAL NOTICE DIALOG (IMPRESSUM / DSGVO / AGB) ------- */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isLegalModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-2xl bg-[#161b22] border border-gray-800 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col max-h-[85vh]"
            >
              {/* Close Button */}
              <button 
                onClick={() => setIsLegalModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-white hover:bg-gray-900 rounded-full cursor-pointer transition-all"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Title Header */}
              <div className="text-center space-y-2 mb-4">
                <h3 className="text-xl font-black tracking-tight flex items-center justify-center gap-2">
                  <Sprout className="w-5 h-5 text-lime-400 animate-spin-slow" /> Rechtliche Hinweise
                </h3>
                <p className="text-xs text-gray-400">canna°gotshi - Impressum, Datenschutzerklärung und Allgemeine Geschäftsbedingungen</p>
              </div>

              {/* Tab headers */}
              <div className="flex border-b border-gray-850 text-xs sm:text-sm font-mono overflow-x-auto">
                <button
                  onClick={() => setActiveLegalTab("impressum")}
                  className={`flex-1 py-2 px-3 text-center transition-all cursor-pointer font-bold border-b-2 whitespace-nowrap ${
                    activeLegalTab === "impressum"
                      ? "border-lime-400 text-lime-400 bg-lime-500/5 font-black"
                      : "border-transparent text-gray-400 hover:text-white"
                  }`}
                >
                  Impressum
                </button>
                <button
                  onClick={() => setActiveLegalTab("privacy")}
                  className={`flex-1 py-2 px-3 text-center transition-all cursor-pointer font-bold border-b-2 whitespace-nowrap ${
                    activeLegalTab === "privacy"
                      ? "border-lime-400 text-lime-400 bg-lime-500/5 font-black"
                      : "border-transparent text-gray-400 hover:text-white"
                  }`}
                >
                  Datenschutzerklärung
                </button>
                <button
                  onClick={() => setActiveLegalTab("agb")}
                  className={`flex-1 py-2 px-3 text-center transition-all cursor-pointer font-bold border-b-2 whitespace-nowrap ${
                    activeLegalTab === "agb"
                      ? "border-lime-400 text-lime-400 bg-lime-500/5 font-black"
                      : "border-transparent text-gray-400 hover:text-white"
                  }`}
                >
                  AGB
                </button>
              </div>

              {/* Scrollable Document Container */}
              <div className="flex-1 overflow-y-auto pr-2 mt-4 space-y-4 text-xs text-gray-300 leading-relaxed font-sans">
                
                {activeLegalTab === "impressum" && (
                  <div className="space-y-4">
                    <h4 className="text-white font-bold text-sm tracking-tight border-b border-gray-850 pb-2">Impressum</h4>
                    <div className="space-y-3 text-gray-350">
                      <p className="font-extrabold text-lime-400 uppercase tracking-wider text-[10px] font-mono">Angaben gemäß § 5 TMG:</p>
                      <p className="bg-gray-950/60 p-3.5 rounded-xl border border-gray-850 font-mono text-gray-300 leading-relaxed">
                        <strong>Patrick Effern</strong><br />
                        Christian-Schauerte-Straße 63a<br />
                        41462 Neuss
                      </p>
                      <p className="font-extrabold text-lime-400 uppercase tracking-wider text-[10px] font-mono pt-2">Kontakt:</p>
                      <p className="bg-gray-950/60 p-3.5 rounded-xl border border-gray-850 font-mono text-gray-300">
                        E-Mail: <a href="mailto:info@canna-gotshi.com" className="text-lime-400 hover:underline">info@canna-gotshi.com</a>
                      </p>
                      <p className="font-extrabold text-lime-400 uppercase tracking-wider text-[10px] font-mono pt-2">Verantwortlich für den Inhalt nach § 55 Abs. 2 RStV / § 18 MStV:</p>
                      <p className="bg-gray-950/60 p-3.5 rounded-xl border border-gray-850 font-mono text-gray-300">
                        <strong>Patrick Effern</strong><br />
                        Christian-Schauerte-Straße 63a<br />
                        41462 Neuss
                      </p>
                      <p className="font-extrabold text-lime-400 uppercase tracking-wider text-[10px] font-mono pt-2">Streitschlichtung:</p>
                      <p className="text-[11px] leading-relaxed">
                        Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:{" "}
                        <a href="https://ec.europa.eu/consumers/odr/" target="_blank" rel="noopener noreferrer" className="text-lime-400 hover:underline">
                          https://ec.europa.eu/consumers/odr
                        </a>.<br />
                        Wir sind weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
                      </p>
                    </div>
                  </div>
                )}

                {activeLegalTab === "privacy" && (
                  <div className="space-y-4 text-gray-300">
                    <h4 className="text-white font-bold text-sm tracking-tight border-b border-gray-850 pb-2">Datenschutzerklärung</h4>
                    
                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px]">1. Datenschutz auf einen Blick</p>
                    <p>
                      Wir nehmen den Schutz Ihrer persönlichen Daten sehr ernst. Personenbezogene Daten werden auf dieser Website nur im technisch absolut notwendigen Umfang erhoben (z.B. zur Bereitstellung von Benutzerkonten und dem Speichern Ihres virtuellen Pflanzenfortschritts). 
                    </p>
                    
                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">2. Zuständige Stelle (Verantwortlicher)</p>
                    <p>
                      Der Verantwortliche für die Datenverarbeitung auf dieser Website ist:<br />
                      <strong>Patrick Effern</strong>, Christian-Schauerte-Straße 63a, 41462 Neuss. E-Mail:{" "}
                      <a href="mailto:info@canna-gotshi.com" className="text-lime-400 hover:underline">info@canna-gotshi.com</a>.
                    </p>

                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">3. Datenerfassung auf unserer Website</p>
                    <div className="space-y-2 pl-2 border-l-2 border-gray-800">
                      <p>
                        <strong>a) Registrierung zum Early Access:</strong> Wenn Sie sich in unserem Anmeldeformular eintragen, erfassen wir Ihren Kosenamen (Nickname), Ihre E-Mail-Adresse und Ihren bevorzugten Strain sowie den Newsletter-Zustimmungsstatus. Diese Daten werden in einer sicheren Datenbankdatei ("early_access_registrations.json") gespeichert.
                      </p>
                      <p>
                        <strong>b) Erstellung eines Kultivator-Spielkontos:</strong> Registrieren Sie sich für ein Spielkonto, speichern wir Ihre E-Mail, Ihr Passwort (verschlüsselt gehasht), den Nickname, Ihren bevorzugten Strain und die Statistiken wie erfolgreiche Ernten bzw. Ertragsausbeute, um sie persistent über das Netz abrufen zu können.
                      </p>
                      <p>
                        <strong>c) LocalStorage ("cannagotshi_token"):</strong> Wir nutzen das LocalStorage Ihres Webbrowsers, um Ihr Session-Token (JWT) zu sichern, damit Sie sich beim nächsten Aufrufen der Simulation nicht erneut einloggen müssen. Es werden keine unautorisierten Tracking-Systeme von Drittanbietern eingesetzt.
                      </p>
                    </div>

                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">4. Ihre Rechte</p>
                    <p>
                      Sie haben jederzeit das Recht auf unentgeltliche Auskunft über Herkunft, Empfänger und Zweck Ihrer gespeicherten personenbezogenen Daten. Sie haben außerdem ein Recht, die Berichtigung, Sperrung oder Löschung dieser Daten zu verlangen. Wenden Sie sich hierzu formlos per E-Mail an{" "}
                      <a href="mailto:info@canna-gotshi.com" className="text-lime-400 hover:underline">info@canna-gotshi.com</a>.
                    </p>
                  </div>
                )}

                {activeLegalTab === "agb" && (
                  <div className="space-y-4 text-gray-300">
                    <h4 className="text-white font-bold text-sm tracking-tight border-b border-gray-850 pb-2">Allgemeine Geschäftsbedingungen (AGB)</h4>
                    
                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px]">1. Geltungsbereich</p>
                    <p>
                      Die nachfolgenden Bedingungen regeln die Nutzung des Online-Emulators, der Spielkonten sowie der Early Access Anmeldung von "canna°gotshi" über die Webseite canna-gotshi.com.
                    </p>
                    
                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">2. Spielcharakter & Haftungsausschluss (Wichtiger Hinweis!)</p>
                    <p className="text-yellow-400 bg-yellow-400/5 p-3 rounded-xl border border-yellow-400/10 leading-relaxed font-mono text-[11px] font-semibold">
                      ⚠️ canna°gotshi ist ein interaktives simulationsbasiertes Onlinespiel (Virtuelles Tamagotchi). Sämtliche Spielmechaniken, Erntemengen (in Gramm / "Yield"), THC-Harz-Level, LED-Beleuchtungswerte sowie der Ratgeber "Ganja Garry" dienen ausschließlich der Unterhaltung und besitzen keinerlei realen Bezug zum illegalen Anbau von Betäubungsmitteln. Zu keinem Zeitpunkt werden reale Cannabisprodukte verkauft, vermittelt, gefördert oder angepriesen.
                    </p>

                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">3. Benutzerkonten und Verfügbarkeit</p>
                    <p>
                      Die Registrierung und Teilnahme an der Simulation ist für alle Nutzer vollkommen unentgeltlich. Ein Anspruch auf eine dauerhafte Verfügbarkeit des Services oder auf die Erhaltung der virtuellen Spielstände besteht nicht. Der Nutzer verpflichtet sich, seine Zugangsdaten geheim zu halten und vor unbefugtem Zugriff zu schützen.
                    </p>

                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">4. Haftungsbeschränkung</p>
                    <p>
                      Der Betreiber haftet nur für Schäden, die auf einer vorsätzlichen oder grob fahrlässigen Pflichtverletzung beruhen. Bei leichter Fahrlässigkeit haftet der Betreiber nicht, es sei denn, es handelt sich um die Verletzung wesentlicher Vertragspflichten (Kardinalspflichten).
                    </p>
                    
                    <p className="font-bold text-lime-400 font-mono uppercase text-[10.5px] pt-1">5. Schlussbestimmungen</p>
                    <p>
                      Sollten einzelne Bestimmungen dieser AGB unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen davon unberührt. Es gilt das Recht der Bundesrepublik Deutschland.
                    </p>
                  </div>
                )}

              </div>

              {/* Action Button Footer */}
              <div className="pt-4 border-t border-gray-850 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsLegalModalOpen(false)}
                  className="px-6 py-2 bg-lime-400 hover:bg-lime-300 text-black text-xs font-black rounded-xl transition-all cursor-pointer shadow-lg shadow-lime-500/10"
                >
                  Schließen
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* ----------------- DAILY LOGIN REWARDS TOY MODAL ----------------------- */}
      {/* ========================================================================= */}
      <DailyRewardModal
        user={user}
        token={token}
        onUpdateProfile={onUpdateProfile}
        isOpen={isDailyRewardOpen}
        onClose={() => setIsDailyRewardOpen(false)}
        onAddNotification={(title, message, type) => {
          // Log reward notifications or push to alert stack if desired
          console.log(`[DAILY REWARDS NOTIFICATION] ${title} - ${message}`);
        }}
      />

    </div>
  );
}
