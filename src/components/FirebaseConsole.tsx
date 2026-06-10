import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  db, 
  auth, 
  handleFirestoreError, 
  OperationType 
} from "../firebase";
import { 
  collection, 
  getDocs, 
  doc, 
  getDoc, 
  setDoc, 
  deleteDoc, 
  serverTimestamp 
} from "firebase/firestore";
import { 
  Database, 
  Users, 
  ShieldCheck, 
  Activity, 
  X, 
  Edit, 
  Trash2, 
  Plus, 
  Search, 
  ChevronRight, 
  Check, 
  RefreshCw, 
  FileJson, 
  Terminal, 
  AlertTriangle,
  Info,
  Layers,
  Sparkles,
  Lock,
  Compass
} from "lucide-react";
import firebaseConfig from "../../firebase-applet-config.json";

interface FirebaseConsoleProps {
  onClose?: () => void;
}

export default function FirebaseConsole({ onClose }: FirebaseConsoleProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "firestore" | "auth" | "rules" | "logs">("overview");
  
  // Firestore Explorer State
  const [selectedCollection, setSelectedCollection] = useState<string>("users");
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [documentDetails, setDocumentDetails] = useState<any | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editJson, setEditJson] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  // Loading & Feedback metrics
  const [loading, setLoading] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  
  // Rules State
  const [rulesContent, setRulesContent] = useState<string>("");
  
  // Auth simulation metadata
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  // Console logs
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);

  // Add Log
  const addLog = (msg: string) => {
    const timeStr = new Date().toLocaleTimeString();
    setConsoleLogs(prev => [`[${timeStr}] ${msg}`, ...prev].slice(0, 50));
  };

  // Sync Auth Details
  useEffect(() => {
    setCurrentUser(auth.currentUser);
    const unsub = auth.onAuthStateChanged((user) => {
      setCurrentUser(user);
      addLog(`FirebaseAuth Status aktualisiert: ${user ? `Eingeloggt als ${user.email} (UID: ${user.uid})` : "Ausgeloggt"}`);
    });
    return () => unsub();
  }, []);

  // Fetch Security Rules from Server API
  const fetchRules = async () => {
    try {
      const res = await fetch("/api/firebase/rules");
      if (res.ok) {
        const text = await res.text();
        setRulesContent(text);
        addLog("Firebase Security Rules (/firestore.rules) geladen.");
      } else {
        setRulesContent("// Fehler beim Laden der firestore.rules.");
        addLog("Security Rules konnten nicht geladen werden.");
      }
    } catch (e: any) {
      setRulesContent("// API-Endpunkt nicht erreichbar.");
      addLog(`Laden der Rules fehlgeschlagen: ${e.message}`);
    }
  };

  useEffect(() => {
    if (activeTab === "rules") {
      fetchRules();
    }
  }, [activeTab]);

  // Fetch documents for the selected collection
  const fetchCollectionDocs = async (collectionName: string) => {
    setLoading(true);
    setActionSuccess(null);
    setActionError(null);
    setDocuments([]);
    setSelectedDocId(null);
    setDocumentDetails(null);
    setIsEditing(false);

    try {
      addLog(`Query: Fester Snapshot von '${collectionName}' wird geladen...`);
      const querySnapshot = await getDocs(collection(db, collectionName));
      const list: any[] = [];
      querySnapshot.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...docSnap.data()
        });
      });
      setDocuments(list);
      addLog(`Query Erfolg: ${list.length} Dokumente aus '${collectionName}' geladen.`);
    } catch (err: any) {
      setActionError(`Fehler beim Lesen von '${collectionName}': ${err.message}`);
      addLog(`[ALERT] Fehler beim Lesen der Collection '${collectionName}': ${err.message}`);
      try {
        handleFirestoreError(err, OperationType.LIST, collectionName);
      } catch (fErr) {
        // Log details
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "firestore") {
      fetchCollectionDocs(selectedCollection);
    }
  }, [selectedCollection, activeTab]);

  // View document details
  const viewDocument = (docId: string) => {
    const docData = documents.find(d => d.id === docId);
    if (docData) {
      setSelectedDocId(docId);
      setDocumentDetails(docData);
      setEditJson(JSON.stringify(docData, null, 2));
      setIsEditing(false);
      addLog(`Dokument '${docId}' zur Inspektion geöffnet.`);
    }
  };

  // Apply JSON Changes to Firestore
  const saveDocumentChanges = async () => {
    if (!selectedDocId) return;
    setLoading(true);
    setActionSuccess(null);
    setActionError(null);

    try {
      const parsedData = JSON.parse(editJson);
      // Remove id from payload if it was included in json text
      const { id, ...cleanData } = parsedData;

      addLog(`Schreibvorgang: Dokument '${selectedDocId}' in '${selectedCollection}' wird aktualisiert...`);
      await setDoc(doc(db, selectedCollection, selectedDocId), cleanData);
      
      setActionSuccess("Dokument erfolgreich aktualisiert!");
      addLog(`[OK] Dokument '${selectedDocId}' erfolgreich neu kalibriert.`);
      setIsEditing(false);
      
      // Refresh list
      fetchCollectionDocs(selectedCollection);
    } catch (err: any) {
      setActionError(`Speichern fehlgeschlagen: ${err.message}`);
      addLog(`[ALERT] Fehler beim Speichern von '${selectedDocId}': ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Delete Document
  const deleteDocumentRecord = async (docId: string) => {
    if (!window.confirm(`Möchtest du das Dokument '${docId}' wirklich dauerhaft aus Firestore löschen?`)) return;
    setLoading(true);
    setActionSuccess(null);
    setActionError(null);

    try {
      addLog(`Löschvorgang: Dokument '${docId}' aus '${selectedCollection}' wird gelöscht...`);
      await deleteDoc(doc(db, selectedCollection, docId));
      setActionSuccess("Dokument erfolgreich gelöscht!");
      addLog(`[OK] Dokument '${docId}' aus Firestore gelöscht.`);
      
      setSelectedDocId(null);
      setDocumentDetails(null);
      
      // Refresh list
      fetchCollectionDocs(selectedCollection);
    } catch (err: any) {
      setActionError(`Löschen fehlgeschlagen: ${err.message}`);
      addLog(`[ALERT] Fehler beim Löschen von '${docId}': ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Create document preset templates generator
  const createPresetRecord = async (type: string) => {
    setLoading(true);
    setActionSuccess(null);
    setActionError(null);

    let docId = "test_" + Math.random().toString(36).substring(2, 7);
    let payload: any = {};
    let targetCol = selectedCollection;

    switch (type) {
      case "forum_post":
        targetCol = "forum_posts";
        payload = {
          id: docId,
          title: "🚀 Neuer Strain-Report aus der Firebase Konsole!",
          content: "Dieser Post wurde direkt über die integrierte in-app Firebase Konsole für Testzwecke erstellt. Sieht fantastisch aus, oder? #dev #canna",
          authorId: currentUser?.uid || "console_admin",
          authorName: currentUser?.displayName || "System-Admin",
          category: "grow_tips",
          likesCount: 0,
          likes: [],
          commentsCount: 0,
          createdAt: new Date().toISOString()
        };
        break;
      case "notification":
        targetCol = "notifications";
        payload = {
          id: docId,
          userId: currentUser?.uid || "global",
          title: "🔔 System-Testmeldung",
          message: "Achtung! Dies ist ein live ausgelöster Alarm aus dem Firebase Dashboard. Deine Pflanze hat dich vermisst!",
          type: "reward",
          isRead: false,
          createdAt: new Date().toISOString()
        };
        break;
      case "harvest":
        targetCol = "harvests";
        payload = {
          id: docId,
          userId: currentUser?.uid || "u-tester",
          userName: currentUser?.displayName || "Kultivatorx",
          plantName: "Dev-Plan-V4",
          strainId: "amnesia",
          strainName: "Amnesia Haze",
          yieldGrams: 340,
          potencyPct: 22,
          harvestedAt: new Date().toISOString()
        };
        break;
      case "user":
        targetCol = "users";
        payload = {
          id: currentUser?.uid || "console_dummy",
          email: currentUser?.email || "mock_account@gmail.com",
          nickname: "ConsoleZüchter",
          favoriteStrain: "Super Lemon Haze",
          bio: "Bento-Growbox eingerichtet über in-app Webkonsole.",
          avatarSeed: "seedling",
          totalHarvests: 3,
          totalYield: 520,
          coins: 2500,
          xp: 1540,
          streakDays: 4,
          lastLoginDate: new Date().toISOString().split("T")[0],
          savedGame: null
        };
        docId = payload.id;
        break;
    }

    try {
      addLog(`Preset-Erstellung: Generiere Preset '${type}' als ID '${docId}' in '${targetCol}'...`);
      await setDoc(doc(db, targetCol, docId), payload);
      setActionSuccess(`Preset '${type}' erfolgreich erstellt!`);
      addLog(`[OK] Preset '${type}' erfolgreich in '${targetCol}' injiziert.`);
      setSelectedCollection(targetCol);
      fetchCollectionDocs(targetCol);
    } catch (err: any) {
      setActionError(`Preset-Injektion gescheitert: ${err.message}`);
      addLog(`[ALERT] Injektion fehlgeschlagen: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const filteredDocs = documents.filter(d => 
    d.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    JSON.stringify(d).toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="bg-[#0c0f14] border border-[#f57c00]/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[750px] relative max-w-5xl mx-auto text-gray-200"
    >
      {/* HEADER SECTION IN FIREBASE BRANDING */}
      <div className="bg-[#1a212d] border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Firebase Yellow-Orange Logo Clone */}
          <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
            <div className="absolute inset-0 bg-amber-500 rounded-lg transform rotate-45 opacity-20 animate-pulse" />
            <svg viewBox="0 0 115 115" className="w-6 h-6 z-10">
              <path d="M19.1 82.5l5.2-34.1 33.7 34.1zM81.5 5.5L69.8 17.5 58 5.5l-8.4 8.5 8.4 8.5 11.8 12 11.7-12 8.4-8.5v32.5h10V5.5z" fill="#f57c00" />
              <path d="M49.6 14L8.1 55.5 13.3 89.6l36.3-34.1z" fill="#ffa000" />
              <path d="M49.6 55.5l36.3 34.1 11.2-74.1-11.2 11.3z" fill="#ffca28" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-amber-500/10 text-amber-500 font-mono font-bold px-2 py-0.5 rounded border border-amber-500/20 uppercase tracking-widest text-[9px]">
                In-App Console
              </span>
              <span className="text-xs bg-blue-500/10 text-blue-400 font-mono font-bold px-2 py-0.5 rounded border border-blue-500/20 uppercase tracking-widest text-[9px]">
                Vite Live Sync
              </span>
            </div>
            <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2 mt-0.5">
              Firebase Projekt Console <span className="text-amber-500 font-mono text-[11px] font-medium font-mono">{firebaseConfig.projectId}</span>
            </h3>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => fetchCollectionDocs(selectedCollection)}
            title="Datenbank auffrischen"
            className="p-1.5 text-gray-400 hover:text-white bg-gray-900/60 border border-gray-850 hover:border-gray-800 rounded-lg cursor-pointer transition-all shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-amber-500' : ''}`} />
          </button>
          {onClose && (
            <button 
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-900 border border-gray-850 hover:border-gray-850 rounded-lg cursor-pointer transition-all shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* DETAILED HORIZONTAL NAV OVERVIEW */}
      <div className="flex bg-[#121820] border-b border-gray-850 px-4 font-mono text-[11px] sm:text-xs">
        <button 
          onClick={() => setActiveTab("overview")}
          className={`py-3 px-4 border-b-2 font-bold cursor-pointer transition-all flex items-center gap-1.5 ${activeTab === "overview" ? "border-amber-500 text-amber-400 bg-[#0d1218]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          <Compass className="w-3.5 h-3.5 text-amber-500" /> Projekt-Übersicht
        </button>
        <button 
          onClick={() => setActiveTab("firestore")}
          className={`py-3 px-4 border-b-2 font-bold cursor-pointer transition-all flex items-center gap-1.5 ${activeTab === "firestore" ? "border-amber-500 text-amber-400 bg-[#0d1218]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          <Database className="w-3.5 h-3.5 text-orange-500" /> Firestore Database
        </button>
        <button 
          onClick={() => setActiveTab("auth")}
          className={`py-3 px-4 border-b-2 font-bold cursor-pointer transition-all flex items-center gap-1.5 ${activeTab === "auth" ? "border-amber-500 text-amber-400 bg-[#0d1218]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          <Users className="w-3.5 h-3.5 text-blue-400" /> Authentication
        </button>
        <button 
          onClick={() => setActiveTab("rules")}
          className={`py-3 px-4 border-b-2 font-bold cursor-pointer transition-all flex items-center gap-1.5 ${activeTab === "rules" ? "border-amber-500 text-amber-400 bg-[#0d1218]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Sicherheitsregeln
        </button>
        <button 
          onClick={() => setActiveTab("logs")}
          className={`py-3 px-4 border-b-2 font-bold cursor-pointer transition-all flex items-center gap-1.5 ${activeTab === "logs" ? "border-amber-500 text-amber-400 bg-[#0d1218]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          <Terminal className="w-3.5 h-3.5 text-purple-400" /> Console Logs
        </button>
      </div>

      {/* FEEDBACK LIGHTBARS */}
      <AnimatePresence>
        {actionSuccess && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-400 text-xs px-6 py-2 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span className="font-mono">{actionSuccess}</span>
          </motion.div>
        )}
        {actionError && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-rose-500/10 border-b border-rose-500/20 text-rose-450 text-xs px-6 py-2 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-mono font-bold">FEHLER: {actionError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CONTENT REGION CONTAINER */}
      <div className="flex-1 overflow-hidden">
        
        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {activeTab === "overview" && (
          <div className="p-6 overflow-y-auto h-full space-y-6 scrollbar-thin">
            {/* Intro banner */}
            <div className="bg-gradient-to-r from-amber-600/15 via-orange-600/5 to-transparent border border-[#f57c00]/20 p-5 rounded-xl">
              <h4 className="text-white text-base font-black tracking-tight flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" /> Willkommen in der in-app Firebase Suite
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed mt-1 max-w-2xl">
                Dies ist deine in-app Administrations- und Debugging-Umgebung. Sie ist voll funktionsfähig und verbindet sich in Echtzeit mit deinem live provisionierten Firebase-Dienst. Als Administrator kannst du hier Datenstrukturen überwachen, Regeln prüfen und simulierte Daten erstellen.
              </p>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Project ID Details */}
              <div className="bg-[#12161f] p-4 rounded-xl border border-gray-850 font-mono">
                <span className="block text-[9px] uppercase font-bold text-gray-500 mb-1">PROJEKT-REFERENZ</span>
                <span className="text-white text-xs font-bold font-semibold block truncate select-all">{firebaseConfig.projectId}</span>
                <span className="block text-[9px] text-gray-500 mt-2">Database ID: {firebaseConfig.firestoreDatabaseId}</span>
              </div>

              {/* Connected User Profile info */}
              <div className="bg-[#12161f] p-4 rounded-xl border border-gray-850 font-mono">
                <span className="block text-[9px] uppercase font-bold text-gray-500 mb-1">AUTH-BENUTZER</span>
                {currentUser ? (
                  <>
                    <span className="text-lime-400 text-xs font-black block truncate">{currentUser.email}</span>
                    <span className="block text-[8px] text-gray-500 mt-2 truncate">UID: {currentUser.uid}</span>
                  </>
                ) : (
                  <>
                    <span className="text-gray-400 text-xs font-bold block">Nicht angemeldet</span>
                    <span className="block text-[9px] text-gray-500 mt-2">Standard Guest Fallback</span>
                  </>
                )}
              </div>

              {/* Region or Service status */}
              <div className="bg-[#12161f] p-4 rounded-xl border border-gray-850 font-mono">
                <span className="block text-[9px] uppercase font-bold text-gray-500 mb-1">SCHNITTSTELLEN-STATUS</span>
                <span className="text-emerald-400 text-xs font-black flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
                  EBER-WEST1 (Spark-Plan)
                </span>
                <span className="block text-[9px] text-gray-500 mt-1.5">Firestore Enterprise Edition</span>
              </div>
            </div>

            {/* In-App Presets Shortcut panel */}
            <div className="bg-[#10141c]/60 p-5 rounded-xl border border-gray-850 space-y-4">
              <h5 className="font-mono text-xs text-amber-500 font-extrabold uppercase tracking-wider">Schnell-Diagnose & Preset Injektoren</h5>
              <p className="text-xs text-gray-400">
                Nutze diese Testdaten-Injektoren, um deine Firebase-Integration (Leaderboards, Alarme, etc.) stressfrei zu prüfen und mit Demodaten auszustatten:
              </p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 font-mono text-[10px]">
                <button 
                  onClick={() => createPresetRecord("user")}
                  className="p-2.5 bg-[#1a212d] hover:bg-[#253043] border border-gray-800 rounded-lg text-left text-white transition-all cursor-pointer flex flex-col justify-between h-20"
                >
                  <span className="font-extrabold block text-[11px]">👤 Test-User</span>
                  <span className="text-gray-500 block">Registriere Profile-Dokument</span>
                </button>
                <button 
                  onClick={() => createPresetRecord("forum_post")}
                  className="p-2.5 bg-[#1a212d] hover:bg-[#253043] border border-gray-800 rounded-lg text-left text-white transition-all cursor-pointer flex flex-col justify-between h-20"
                >
                  <span className="font-extrabold block text-[11px]">🌱 Test-Post</span>
                  <span className="text-gray-500 block">Injiziere Forum-Post</span>
                </button>
                <button 
                  onClick={() => createPresetRecord("notification")}
                  className="p-2.5 bg-[#1a212d] hover:bg-[#253043] border border-gray-800 rounded-lg text-left text-white transition-all cursor-pointer flex flex-col justify-between h-20"
                >
                  <span className="font-extrabold block text-[11px]">🔔 Test-Alarm</span>
                  <span className="text-gray-500 block">Generiere einen Push-Alarm</span>
                </button>
                <button 
                  onClick={() => createPresetRecord("harvest")}
                  className="p-2.5 bg-[#1a212d] hover:bg-[#253043] border border-gray-800 rounded-lg text-left text-white transition-all cursor-pointer flex flex-col justify-between h-20"
                >
                  <span className="font-extrabold block text-[11px]">🏆 Test-Harvest</span>
                  <span className="text-gray-500 block">Lade Rekord für Bestenliste</span>
                </button>
              </div>
            </div>

            {/* Quick guidelines reminder */}
            <div className="bg-blue-950/20 border border-blue-500/15 p-4 rounded-xl flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-gray-400 space-y-1">
                <span className="font-bold text-white block">Tipp zum Datenbankzugriff:</span>
                <p>
                  Solltest du Berechtigungsfehler erhalten, überprüfe die <strong className="text-[#ffa000]">Sicherheitsregeln</strong>. Das System blockiert standardmäßig unerlaubte Fremdzugriffe (Zero-Trust) gemäß deiner <code className="text-gray-200">firestore.rules</code>. Authentifizierte Benutzer können nur ihre eigenen Daten anpassen.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: FIRESTORE EXPLORER ==================== */}
        {activeTab === "firestore" && (
          <div className="flex h-full overflow-hidden">
            {/* Left Collections sidebar */}
            <div className="w-48 bg-[#090c10] border-r border-gray-850 py-3 shrink-0 flex flex-col justify-between font-mono">
              <div className="space-y-1 px-2">
                <span className="block text-[8px] uppercase font-bold text-gray-500 ml-2 mb-2">Collections</span>
                {[
                  { id: "users", label: "users" },
                  { id: "forum_posts", label: "forum_posts" },
                  { id: "forum_comments", label: "forum_comments" },
                  { id: "notifications", label: "notifications" },
                  { id: "harvests", label: "harvests" }
                ].map(col => (
                  <button 
                    key={col.id}
                    onClick={() => { playClick(); setSelectedCollection(col.id); }}
                    className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-bold text-left cursor-pointer transition-all block ${selectedCollection === col.id ? "bg-[#1d2633] text-amber-500 border-l-2 border-amber-500" : "text-gray-400 hover:text-white hover:bg-gray-900/40"}`}
                  >
                    📂 {col.label}
                  </button>
                ))}
              </div>

              {/* Predefined Schema Blueprint indicator */}
              <div className="p-3 bg-gray-950 mx-2 rounded-lg border border-gray-900 text-[9px] leading-tight text-gray-500">
                <span className="font-bold text-gray-400 block mb-1">Blueprint Matcher</span>
                Gefunden in firebase-blueprint.json Schema
              </div>
            </div>

            {/* Middle documents ID list */}
            <div className="w-64 bg-[#0d1117] border-r border-gray-850 flex flex-col shrink-0">
              {/* Search documents */}
              <div className="p-2.5 border-b border-gray-850 flex items-center bg-[#070a0f] gap-2">
                <Search className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                <input 
                  type="text" 
                  placeholder="Doc ID suchen..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent focus:outline-none text-xs font-mono text-gray-200"
                />
              </div>

              {/* Loading indicator */}
              {loading && documents.length === 0 ? (
                <div className="p-4 flex flex-col items-center justify-center text-gray-500 gap-1.5 flex-1">
                  <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
                  <span className="font-mono text-[9px]">Lese Dokumente...</span>
                </div>
              ) : filteredDocs.length === 0 ? (
                <div className="p-4 text-center text-[10px] text-gray-600 font-mono flex-1 flex items-center justify-center">
                  <span>Keine Dokumente gefunden.</span>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto divide-y divide-[#1e2633]/20 scrollbar-thin">
                  {filteredDocs.map((docItem) => {
                    const isSelected = selectedDocId === docItem.id;
                    return (
                      <button 
                        key={docItem.id}
                        onClick={() => { playClick(); viewDocument(docItem.id); }}
                        className={`w-full p-2.5 font-mono text-left cursor-pointer transition-all block group ${isSelected ? 'bg-[#1b2533] text-white font-bold' : 'hover:bg-gray-950/40'}`}
                      >
                        <div className="text-[10px] truncate max-w-full font-bold flex items-center justify-between">
                          <span className={`${isSelected ? 'text-amber-500' : 'text-gray-300'}`}>{docItem.id}</span>
                          <ChevronRight className="w-3 h-3 text-gray-600 scale-0 group-hover:scale-100 transition-all shrink-0" />
                        </div>
                        {/* Summary description preview based on collection */}
                        <div className="text-[8px] text-gray-500 truncate max-w-full mt-1.5 leading-none">
                          {selectedCollection === "users" && `Coins: ${docItem.coins || 0}g | XP: ${docItem.xp || 0}`}
                          {selectedCollection === "forum_posts" && `Title: "${docItem.title}"`}
                          {selectedCollection === "forum_comments" && `Content: "${docItem.content}"`}
                          {selectedCollection === "notifications" && `Msg: ${docItem.message}`}
                          {selectedCollection === "harvests" && `Yield: ${docItem.yieldGrams}g | Pot: ${docItem.potencyPct}%`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right document inspect/edit panel */}
            <div className="flex-1 bg-[#090c10] overflow-hidden flex flex-col">
              {selectedDocId && documentDetails ? (
                <div className="flex-1 flex flex-col overflow-hidden h-full">
                  {/* Action top controls */}
                  <div className="bg-[#10141c] border-b border-gray-850 px-4 py-2.5 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-gray-400">
                      ID: <span className="text-amber-500 select-all font-mono font-medium">{selectedDocId}</span>
                    </span>
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      {isEditing ? (
                        <>
                          <button 
                            onClick={saveDocumentChanges}
                            disabled={loading}
                            className="bg-emerald-500 hover:bg-emerald-400 text-black px-2.5 py-1 rounded font-bold cursor-pointer transition-all flex items-center gap-1 shrink-0"
                          >
                            <Check className="w-3 h-3" /> Speichern
                          </button>
                          <button 
                            onClick={() => { setIsEditing(false); setEditJson(JSON.stringify(documentDetails, null, 2)); }}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2.5 py-1 rounded font-bold cursor-pointer transition-all shrink-0"
                          >
                            Abbrechen
                          </button>
                        </>
                      ) : (
                        <>
                          <button 
                            onClick={() => { playClick(); setIsEditing(true); }}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2.5 py-1 rounded font-bold cursor-pointer transition-all flex items-center gap-1 shrink-0"
                          >
                            <Edit className="w-3 h-3" /> Bearbeiten
                          </button>
                          <button 
                            onClick={() => { playClick(); deleteDocumentRecord(selectedDocId); }}
                            className="bg-rose-950/40 text-rose-400 hover:bg-rose-950/80 border border-rose-500/20 px-2.5 py-1 rounded font-bold cursor-pointer transition-all flex items-center gap-1 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" /> Löschen
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Body interactive form / JSON tree code */}
                  <div className="flex-1 p-4 overflow-y-auto scrollbar-thin">
                    {isEditing ? (
                      <div className="h-full flex flex-col">
                        <label className="block text-[8px] uppercase font-mono text-gray-500 font-bold mb-1.5">JSON Payload Editor</label>
                        <textarea 
                          value={editJson}
                          onChange={(e) => setEditJson(e.target.value)}
                          className="w-full flex-1 bg-black/60 text-emerald-400 font-mono text-[11px] p-3 rounded-xl border border-[#ffa000]/20 focus:outline-none focus:border-amber-500 resize-none h-[400px]"
                        />
                        <span className="block text-[8px] text-gray-600 font-mono mt-2">
                          💡 Formatierungs-Tipp: Achte auf syntaktisch gültiges JSON. Die ID bleibt immer unverändert. Immutables wie 'createdAt' müssen gemäß rules übereinstimmen.
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Structured details display */}
                        <div className="bg-black/20 p-4 rounded-xl border border-gray-900 font-mono text-xs text-gray-400 space-y-2.5">
                          <div className="flex items-center gap-2 pb-1 border-b border-gray-900 text-gray-500 text-[10px]">
                            <Layers className="w-4 h-4 text-purple-400" />
                            <span>STRUKTURIERTE FELDER</span>
                          </div>
                          
                          {Object.entries(documentDetails).map(([key, val]) => {
                            if (key === "id") return null;
                            const isValObj = typeof val === "object" && val !== null;
                            return (
                              <div key={key} className="grid grid-cols-1 sm:grid-cols-3 gap-1 border-b border-gray-950/25 pb-2 last:border-0 last:pb-0">
                                <span className="text-gray-500 text-[11px] font-bold select-all">{key}</span>
                                <span className="sm:col-span-2 text-white text-[11px] truncate select-all">
                                  {isValObj ? (
                                    <span className="text-purple-400 block max-h-40 overflow-y-auto p-1.5 bg-black/40 rounded border border-gray-950 leading-normal scrollbar-thin text-[9px]">
                                      {JSON.stringify(val, null, 2)}
                                    </span>
                                  ) : (
                                    String(val) + (typeof val === "boolean" ? (val ? " (TRUE)" : " (FALSE)") : "")
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Raw details display */}
                        <div className="bg-black/40 p-3 rounded-lg border border-gray-900">
                          <div className="flex items-center gap-1.5 font-mono text-[9px] text-gray-500 mb-2">
                            <FileJson className="w-3.5 h-3.5 text-amber-500" />
                            <span>AUSTAUSCHFORMAT (MOCK-UP PAYLOAD)</span>
                          </div>
                          <pre className="text-[10px] text-gray-400 font-mono select-all overflow-x-auto whitespace-pre leading-relaxed select-all">
                            {JSON.stringify(documentDetails, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-600 font-mono p-8 text-center space-y-2">
                  <Database className="w-10 h-10 text-gray-800" />
                  <div>
                    <h5 className="text-[11px] font-bold text-gray-400">Kein Dokument ausgewählt</h5>
                    <p className="text-[9px] text-gray-600 mt-1 max-w-xs leading-normal">
                      Wähle auf der linken Spalte eine Collection und dann ein beliebiges Dokument ID-Präfix aus, um dicke EP-Werte, Leaderboards oder Profile anzupassen.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: AUTH EXPLORER ==================== */}
        {activeTab === "auth" && (
          <div className="p-6 overflow-y-auto h-full space-y-6 scrollbar-thin">
            {/* Authenticated cultivator block */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* User details information summary */}
              <div className="bg-[#12161f] p-5 rounded-xl border border-gray-850 space-y-4">
                <span className="text-[9px] font-mono font-bold uppercase text-blue-400 tracking-wider bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/15 inline-block">
                  Live Benutzer-Zustand (Authentication Profil)
                </span>

                {currentUser ? (
                  <div className="space-y-3 font-mono text-[11px]">
                    <div className="flex justify-between border-b border-gray-950 pb-2">
                      <span className="text-gray-500">Konto-Typ</span>
                      <span className="text-white font-bold">{currentUser.isAnonymous ? "Anonym 🪵" : "Registrierter Kultivator 🔑"}</span>
                    </div>
                    <div className="flex justify-between border-b border-gray-950 pb-2">
                      <span className="text-gray-500">Registrierte E-Mail</span>
                      <span className="text-white font-bold select-all">{currentUser.email || "Keine"}</span>
                    </div>
                    <div className="flex justify-between border-b border-gray-950 pb-2">
                      <span className="text-gray-500">Lokale UID</span>
                      <span className="text-[#039be5] font-black select-all text-xs truncate max-w-xs">{currentUser.uid}</span>
                    </div>
                    <div className="flex justify-between border-b border-gray-950 pb-2">
                      <span className="text-gray-500">E-Mail verifiziert</span>
                      <span className={`font-black ${currentUser.emailVerified ? 'text-emerald-400' : 'text-amber-500 animate-pulse'}`}>
                        {currentUser.emailVerified ? "✔ VERIFIZIERT" : "⚠ UNVERIFIZIERT"}
                      </span>
                    </div>
                    {currentUser.metadata && (
                      <div className="space-y-1 pt-2">
                        <span className="text-gray-500 block">Metadaten Timestamps</span>
                        <div className="grid grid-cols-2 gap-2 text-[9px] text-gray-400">
                          <div>Erstellt: {currentUser.metadata.creationTime}</div>
                          <div>Anmeldung: {currentUser.metadata.lastSignInTime}</div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500 font-mono text-xs">
                    🔒 Kein verifiziertes Benutzerkonto eingeloggt.<br />
                    Nutze die Login/Registrier-Sektion auf der Startseite!
                  </div>
                )}
              </div>

              {/* JSON Payload viewer for claims */}
              <div className="bg-[#090c10] border border-gray-850 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-gray-500 block mb-2">RAW CURRENT_USER JSON SCHEMA</span>
                  {currentUser ? (
                    <pre className="text-[9px] text-[#039be5] font-mono leading-relaxed max-h-56 overflow-y-auto p-2 bg-black/30 rounded border border-gray-900 scrollbar-thin select-all">
                      {JSON.stringify(currentUser.providerData, null, 2)}
                    </pre>
                  ) : (
                    <div className="text-center py-8 text-gray-600 font-mono text-xs">
                      Keine JSON Claims verfügbar.
                    </div>
                  )}
                </div>

                {/* Simulation block */}
                <div className="pt-4 border-t border-gray-950">
                  <span className="text-[9px] font-mono text-gray-500 block leading-normal">
                    💡 **Testing Shield**: In der sandbox-basierten iFrame-Umgebung läuft Firebase-Auth isoliert. Bei Google-Workspace Synchronisationen greifen die vordefinierten redirect uri Pfade.
                  </span>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ==================== TAB 4: SECURITY RULES VIEW ==================== */}
        {activeTab === "rules" && (
          <div className="p-4 overflow-hidden h-full flex flex-col">
            <div className="flex justify-between items-center mb-2 font-mono text-[9px]">
              <span className="text-emerald-400 font-extrabold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500" /> AKTIVE RECHTEN/SICHERHEITS-CHARTA (Zero-Trust Security)
              </span>
              <span className="text-gray-500">Dateipfad: /firestore.rules</span>
            </div>
            
            <div className="flex-1 bg-black/60 font-mono text-[10px] text-emerald-400 p-4 rounded-xl border border-gray-850 overflow-y-auto scrollbar-thin leading-normal select-all">
              <pre className="whitespace-pre overflow-x-auto select-all">
                {rulesContent || "// Sicherheitsregeln laden sich gerade live oder API Endpunkt lädt auf..."}
              </pre>
            </div>
            
            <div className="mt-3 bg-emerald-950/20 border border-emerald-500/10 p-3 rounded-xl flex items-center justify-between text-[10px] font-mono">
              <span className="text-gray-400">
                Die Regeln sind nach den <strong>"Eight Pillars" Security Invariants</strong> gehärtet (Attribute-Based Access Control).
              </span>
              <button 
                onClick={fetchRules}
                className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold font-mono rounded cursor-pointer transition-all"
              >
                Erneut Prüfen 🔄
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: LOG STREAMS ==================== */}
        {activeTab === "logs" && (
          <div className="p-4 overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] text-purple-400 font-bold flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-purple-500 animate-pulse" /> ECHTZEIT DIAGNOSE-CONSOLE PROTOKOLL (Developer Debugging Console)
              </span>
              <button 
                onClick={() => setConsoleLogs([])}
                className="text-[10px] font-mono text-gray-500 hover:text-white underline cursor-pointer"
              >
                Log leeren
              </button>
            </div>

            <div className="flex-1 bg-black font-mono text-[11px] text-gray-300 p-4 rounded-xl border border-[#9c27b0]/25 overflow-Y-auto space-y-1.5 select-all scrollbar-thin">
              {consoleLogs.length === 0 ? (
                <div className="text-gray-650 italic text-[10px] py-12 text-center">
                  Bisher wurden keine Log-Protokolle aufgezeichnet. Navigiere auf die Tabs, um Lade-, Schreib- und Authentifizierungs-Schnittstellen auszulösen.
                </div>
              ) : (
                consoleLogs.map((log, index) => (
                  <div key={index} className="border-b border-gray-950/40 pb-1 font-mono hover:text-white leading-normal">
                    {log}
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 bg-purple-950/10 border border-purple-500/10 p-3 rounded-xl text-[10px] font-mono text-gray-400 leading-normal">
              💡 **Fehlerbehebungs-Tipp**: Wenn du Berechtigungs-Verletzungen (Permission Denied) siehst, liegt das an den Zero-Trust Invarianten in der <code className="text-purple-300">firestore.rules</code>. Beispielsweise können nur Auth-Besitzer mit verifizierter ID auf ihre Daten schreiben.
            </div>
          </div>
        )}

      </div>

      {/* FOOTER METADATA CLOUD BARS */}
      <div className="bg-[#12161f] border-t border-gray-850 px-6 py-2.5 flex justify-between items-center text-[9px] font-mono text-gray-500">
        <span>Applet Config: {firebaseConfig.appId.substring(0, 20)}...</span>
        <span>Version 1.0 (PROD Sandbox Container Ingress Ready)</span>
      </div>

    </motion.div>
  );

  // Helper inside loop definitions
  function playClick() {
    if (typeof window !== "undefined") {
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
      } catch (e) {
        // Ignored
      }
    }
  }
}
