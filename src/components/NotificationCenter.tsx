import React, { useState, useEffect } from "react";
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  writeBatch
} from "firebase/firestore";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { db, auth, handleFirestoreError, OperationType } from "../firebase";
import { Bell, BellRing, Check, CheckSquare, Trash2, Sprout, Award, Flame, Calendar, X } from "lucide-react";
import { User } from "../types";

export interface DBNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "progress" | "task" | "reward";
  isRead: boolean;
  createdAt: any;
}

interface NotificationCenterProps {
  user: User | null;
  onActiveBadgeCountChange?: (count: number) => void;
  renderInline?: boolean; // Can be rendered inline as a tab or floating popover
}

export default function NotificationCenter({ user, onActiveBadgeCountChange, renderInline = false }: NotificationCenterProps) {
  const [notifications, setNotifications] = useState<DBNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [firebaseConnected, setFirebaseConnected] = useState(false);
  const [toastNotification, setToastNotification] = useState<DBNotification | null>(null);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const [iframeWarning, setIframeWarning] = useState(false);

  // Keep a ref of notification IDs to prevent spamming old alerts on load
  const knownNotificationIdsRef = React.useRef<string[]>([]);
  const isFirstLoadRef = React.useRef(true);

  // Sign in or handle auth change
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setFirebaseConnected(true);
      } else {
        signInAnonymously(auth)
          .then(() => setFirebaseConnected(true))
          .catch((err) => {
            console.warn("Firebase Auth restricted, using secure unauthenticated fallback:", err.message || err);
            setFirebaseConnected(true);
          });
      }
    });
    return () => unsubscribe();
  }, []);

  // Sync snapshot
  useEffect(() => {
    if (!firebaseConnected) return;

    const userId = auth.currentUser?.uid || "unknown";
    const ref = collection(db, "notifications");
    // Filter specifically for this user or global alerts
    const q = query(
      ref, 
      where("userId", "in", [userId, "global"]), 
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: DBNotification[] = [];
      snapshot.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...docSnap.data()
        } as DBNotification);
      });
      
      const incomingUnreads = list.filter(n => !n.isRead);
      const isFirst = isFirstLoadRef.current;

      if (isFirst) {
        // Just record existing notification IDs so we don't alert old notifications
        knownNotificationIdsRef.current = list.map(n => n.id);
        isFirstLoadRef.current = false;
      } else {
        // Find brand new unread notifications that were not known before
        const brandNew = incomingUnreads.find(n => !knownNotificationIdsRef.current.includes(n.id));
        if (brandNew) {
          setToastNotification(brandNew);
          
          // Trigger standard HTML5 Web Notification
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            try {
              new Notification(brandNew.title, {
                body: brandNew.message,
                icon: "/favicon.ico"
              });
            } catch (err) {
              console.warn("Failed to show HTML5 notification inside iframe:", err);
            }
          }
          
          // Add this ID to known list so we don't trigger again
          knownNotificationIdsRef.current = [...knownNotificationIdsRef.current, brandNew.id];

          // Auto dismiss toast after 5 seconds
          setTimeout(() => {
            setToastNotification(prev => prev?.id === brandNew.id ? null : prev);
          }, 5000);
        }
      }

      setNotifications(list);
      
      const unreadCount = list.filter(n => !n.isRead).length;
      if (onActiveBadgeCountChange) {
        onActiveBadgeCountChange(unreadCount);
      }
    }, (error) => {
      console.warn("Error reading notifications:", error);
    });

    return () => unsubscribe();
  }, [firebaseConnected]);

  const requestBrowserPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      alert("Dieser Browser unterstützt standardmäßig leider keine Push- oder Desktop-Benachrichtigungen.");
      return;
    }
    
    try {
      const permission = await Notification.requestPermission();
      setBrowserPermission(permission);
      
      if (permission === "granted") {
        new Notification("🔔 Benachrichtigungen aktiv!", {
          body: "Hervorragend! Du wirst jetzt in Echtzeit über Gießerinnerungen, Nährstoffmangel und Wachstums-Updates deines CannaGotshis benachrichtigt.",
          icon: "/favicon.ico"
        });
      } else if (permission === "denied") {
        if (window.self !== window.top) {
          setIframeWarning(true);
        }
      }
    } catch (err) {
      console.warn("Could not request notification permission in sandboxed context:", err);
      setIframeWarning(true);
    }
  };

  const triggerTestNotification = () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      alert("Dieser Browser unterstützt leider keine Desktop-Benachrichtigungen.");
      return;
    }
    
    if (Notification.permission === "default") {
      requestBrowserPermission();
      return;
    }
    
    if (Notification.permission === "denied") {
      alert("Benachrichtigungen sind im Browser blockiert. Bitte aktiviere sie manuell in deinen Browsereinstellungen für diese Seite.");
      if (window.self !== window.top) {
        setIframeWarning(true);
      }
      return;
    }
    
    try {
      new Notification("🔔 Test-Meldung", {
        body: "Dein canna°gotshi verlangt nach frischem Wasser und Liebe! (Test erfolgreich)",
        icon: "/favicon.ico"
      });
    } catch (err) {
      console.log("Failed to spawn test notification:", err);
      setIframeWarning(true);
    }
  };

  const markAllAsRead = async () => {
    if (!firebaseConnected) return;
    try {
      const batch = writeBatch(db);
      notifications.forEach((item) => {
        if (!item.isRead) {
          const docRef = doc(db, "notifications", item.id);
          batch.update(docRef, { isRead: true });
        }
      });
      await batch.commit();
    } catch (e) {
      console.error("Error marking all read:", e);
    }
  };

  const toggleReadStatus = async (item: DBNotification) => {
    if (!firebaseConnected) return;
    try {
      const docRef = doc(db, "notifications", item.id);
      await updateDoc(docRef, { isRead: !item.isRead });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `notifications/${item.id}`);
    }
  };

  const deleteNotification = async (id: string) => {
    if (!firebaseConnected) return;
    try {
      const docRef = doc(db, "notifications", id);
      const batch = writeBatch(db);
      batch.delete(docRef);
      await batch.commit();
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `notifications/${id}`);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  // Inline view (Full list)
  if (renderInline) {
    return (
      <div className="flex-1 flex flex-col h-full bg-[#161b22]/30 border border-gray-800 rounded-2xl overflow-hidden font-sans min-h-[500px]">
        {/* Header bar */}
        <div className="p-4 bg-gray-950/60 border-b border-gray-850 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-lime-400 animate-bounce" />
            <span className="font-mono text-xs text-lime-400 font-extrabold tracking-wider uppercase">Benachrichtigungs-Center</span>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-[10px] uppercase font-mono text-lime-400 border border-lime-500/20 bg-lime-500/5 px-2.5 py-1 rounded-md cursor-pointer font-bold hover:bg-lime-500/10 transition-all flex items-center gap-1"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Alles lesen
            </button>
          )}
        </div>

        {/* Browser Permission Panel */}
        <div className="px-4 py-3 bg-gray-950/20 border-b border-gray-850 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-450">Browser-Erinnerungen:</span>
            {browserPermission === "granted" ? (
              <span className="text-[10px] uppercase font-mono font-extrabold text-[#22c55e] px-1.5 py-0.5 rounded bg-[#22c55e]/10 border border-[#22c55e]/20">Aktiviert</span>
            ) : browserPermission === "denied" ? (
              <span className="text-[10px] uppercase font-mono font-extrabold text-red-400 px-1.5 py-0.5 rounded bg-red-400/10 border border-red-500/25">Blockiert</span>
            ) : (
              <span className="text-[10px] uppercase font-mono font-extrabold text-amber-500 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">Deaktiviert</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {browserPermission !== "granted" && (
              <button
                onClick={requestBrowserPermission}
                className="px-2.5 py-1 text-[10px] font-bold font-mono uppercase bg-lime-500 hover:bg-lime-400 text-[#0d1117] rounded cursor-pointer transition-colors"
              >
                Erlaubnis anfordern
              </button>
            )}
            <button
              onClick={triggerTestNotification}
              className="px-2.5 py-1 text-[10px] font-bold font-mono uppercase border border-gray-850 hover:border-lime-500/30 text-gray-300 hover:text-white rounded cursor-pointer transition-colors"
            >
              Testen 🔔
            </button>
          </div>
        </div>

        {iframeWarning && (
          <div className="mx-4 mt-3 p-3.5 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-2">
            <p className="text-[10.5px] text-amber-300 leading-snug">
              ⚠️ <strong>Iframe-Inkompatibilität gemeldet:</strong> Da dieses Spiel in einem Sandbox-Container geladen ist, drosselt der Browser möglicherweise native System-Benachrichtigungen. Nutze den <strong>&quot;In neuem Tab öffnen&quot;-Button</strong> oben rechts für ungedrosselte Desktop-Meldungen!
            </p>
            <button 
              onClick={() => setIframeWarning(false)}
              className="text-[9.5px] text-gray-400 hover:text-white font-mono underline uppercase"
            >
              Schließen
            </button>
          </div>
        )}

        {/* Notifications Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#0d1117]/30">
          {notifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Bell className="w-10 h-10 text-gray-700 animate-pulse" />
              <div>
                <p className="text-gray-400 font-bold text-xs font-mono">Keine Benachrichtigungen</p>
                <p className="text-gray-500 text-[10.5px] max-w-xs mt-1">
                  Hier erfährst du alles über das Wachstum deines canna°gotshis, Pflege-Aufforderungen und freigeschaltete Erfolge.
                </p>
              </div>
            </div>
          ) : (
            notifications.map((item) => {
              const dateString = item.createdAt ? new Date(item.createdAt.seconds * 1000).toLocaleTimeString("de-DE", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
              }) : "Gerade eben";

              return (
                <div 
                  key={item.id}
                  className={`p-3.5 rounded-xl border flex items-start gap-3.5 transition-all relative group ${
                    item.isRead 
                      ? "bg-gray-950/20 border-gray-850" 
                      : "bg-lime-500/[0.012] border-lime-500/20 shadow-sm"
                  }`}
                >
                  {/* Category Class Icon */}
                  <div className={`p-2 rounded-lg cursor-default h-fit ${
                    item.type === "progress" 
                      ? "bg-emerald-500/10 text-emerald-400" 
                      : item.type === "task" 
                        ? "bg-blue-500/10 text-blue-400" 
                        : "bg-amber-500/10 text-amber-400"
                  }`}>
                    {item.type === "progress" ? <Sprout className="w-4 h-4" /> : item.type === "task" ? <Calendar className="w-4 h-4" /> : <Award className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className={`text-xs font-black tracking-tight ${item.isRead ? "text-gray-400" : "text-white"}`}>
                        {item.title}
                      </h4>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-lime-400 inline-block animate-ping" />
                      )}
                    </div>
                    <p className={`text-[11.5px] leading-relaxed ${item.isRead ? "text-gray-400" : "text-gray-300"}`}>
                      {item.message}
                    </p>
                    <span className="block text-[9.5px] text-gray-500 font-mono font-bold uppercase">{dateString}</span>
                  </div>

                  {/* Actions (Mark read, Delete) */}
                  <div className="flex gap-2 items-center text-gray-500">
                    <button
                      onClick={() => toggleReadStatus(item)}
                      title={item.isRead ? "Als ungelesen markieren" : "Als gelesen markieren"}
                      className="p-1 rounded hover:bg-gray-950 hover:text-lime-400 transition-colors cursor-pointer"
                    >
                      <Check className={`w-4.5 h-4.5 ${item.isRead ? "text-gray-600" : "text-lime-400"}`} />
                    </button>
                    <button
                      onClick={() => deleteNotification(item.id)}
                      title="Löschen"
                      className="p-1 rounded hover:bg-gray-950 hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Floating Popover UI (standard bell)
  return (
    <>
      {/* Toast Notification Alert (sliding pop) */}
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-[#161b22] border border-lime-500/30 rounded-2xl shadow-2xl p-4 flex items-start gap-3 animate-fade-in duration-300">
          <div className="p-2 bg-lime-400/10 text-lime-400 rounded-lg">
            {toastNotification.type === "progress" ? <Sprout className="w-4 h-4" /> : toastNotification.type === "task" ? <Calendar className="w-4 h-4" /> : <Award className="w-4 h-4" />}
          </div>
          <div className="flex-1 space-y-1">
            <h5 className="text-xs font-black text-white">{toastNotification.title}</h5>
            <p className="text-[11px] text-gray-300 leading-snug">{toastNotification.message}</p>
          </div>
          <button 
            onClick={() => setToastNotification(null)}
            className="text-gray-500 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Floating Trigger button bar */}
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative p-2 text-gray-400 hover:text-white hover:bg-gray-900 rounded-full transition-colors cursor-pointer"
        >
          {unreadCount > 0 ? (
            <BellRing className="w-5 h-5 text-lime-400 animate-pulse" />
          ) : (
            <Bell className="w-5 h-5" />
          )}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-lime-500 text-black font-extrabold text-[8px] font-mono w-4 h-4 rounded-full flex items-center justify-center border-2 border-gray-950">
              {unreadCount}
            </span>
          )}
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-2.5 z-40 w-80 bg-[#161b22] border border-gray-800 rounded-2xl shadow-2xl p-4 flex flex-col max-h-96">
            <div className="flex justify-between items-center border-b border-gray-850 pb-2 mb-3">
              <span className="text-[10px] font-black tracking-wider uppercase font-mono text-lime-400">PFLANZEN-ALARME</span>
              {unreadCount > 0 && (
                <button 
                  onClick={markAllAsRead}
                  className="text-[9px] font-mono font-bold text-gray-450 hover:text-white"
                >
                  Alle gelesen
                </button>
              )}
            </div>

            {/* Quick Toggle / Permission check inside popover */}
            <div className="mb-3 p-2 bg-gray-950/40 border border-gray-850 rounded-xl flex items-center justify-between text-[10px] font-sans">
              <span className="text-gray-400 font-bold">Browser-Meldungen:</span>
              <div className="flex gap-2">
                {browserPermission !== "granted" ? (
                  <button 
                    onClick={requestBrowserPermission}
                    className="text-lime-400 hover:text-lime-300 transition-colors uppercase font-mono font-extrabold cursor-pointer text-[9px]"
                  >
                    Aktivieren
                  </button>
                ) : (
                  <span className="text-[#22c55e] font-mono uppercase font-extrabold text-[9px]">Aktiv ✔</span>
                )}
                <button 
                  onClick={triggerTestNotification}
                  className="text-gray-400 hover:text-white transition-colors cursor-pointer font-mono font-bold text-[9px] border-l border-gray-800 pl-2 uppercase"
                >
                  Test 🔔
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {notifications.length === 0 ? (
                <p className="text-center py-8 text-gray-500 font-mono">Keine aktuellen Nachrichten</p>
              ) : (
                notifications.slice(0, 5).map(item => (
                  <div key={item.id} className={`p-2 rounded-lg border flex gap-2 items-start ${item.isRead ? "bg-gray-950/20 border-gray-850" : "bg-lime-500/[0.012] border-lime-500/10"}`}>
                    <div className="p-1 rounded bg-lime-400/5 text-lime-400 block h-fit mt-0.5">
                      {item.type === "progress" ? <Sprout className="w-3 h-3" /> : item.type === "task" ? <Calendar className="w-3 h-3" /> : <Award className="w-3 h-3" />}
                    </div>
                    <div className="flex-1 space-y-0.5">
                      <p className="font-extrabold text-[11px] text-white leading-tight">{item.title}</p>
                      <p className="text-[10px] text-gray-400 leading-normal">{item.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-gray-850 text-center mt-2.5">
              <span className="text-[9.5px] text-gray-500 font-mono">Letzte 5 Alarme</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
