/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import LandingPage from "./components/LandingPage";
import { User } from "./types";
import { auth, db } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        // Retrieve ID token
        firebaseUser.getIdToken().then((idToken) => {
          setToken(idToken);
        }).catch((err) => {
          console.error("Error fetching ID Token:", err);
        });

        const userRef = doc(db, "users", firebaseUser.uid);
        // Real-time synchronization of state from Firestore
        const unsubDoc = onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists()) {
            setUser({ id: docSnap.id, ...docSnap.data() } as User);
          } else {
            // Document doesn't exist yet, we define default profile attributes
            setUser({
              id: firebaseUser.uid,
              email: firebaseUser.email || "",
              nickname: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Cultivator",
              favoriteStrain: "Northern Lights",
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
            });
          }
          setLoading(false);
        }, (error) => {
          console.error("Error listening to user document in Firestore:", error);
          setLoading(false);
        });

        return () => {
          unsubDoc();
        };
      } else {
        setUser(null);
        setToken(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const login = (userData: User, userToken: string) => {
    setUser(userData);
    setToken(userToken);
  };

  const logout = () => {
    signOut(auth).catch((err) => {
      console.error("Error signing out:", err);
    });
  };

  const updateProfile = (updatedUser: User) => {
    setUser(updatedUser);
  };

  return (
    <LandingPage 
      user={user} 
      token={token} 
      onLogin={login} 
      onLogout={logout} 
      onUpdateProfile={updateProfile} 
      loadingSession={loading}
    />
  );
}


