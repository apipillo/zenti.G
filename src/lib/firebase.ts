import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth, signInAnonymously, onAuthStateChanged, User } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, updateDoc } from "firebase/firestore";
import { UserProfile, UserCoords } from "../types";

// Firebase Config from env
const firebaseConfig = {
  apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY,
  authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: (import.meta as any).env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: (import.meta as any).env.VITE_FIREBASE_APP_ID,
};

// Check if we have at least apiKey and projectId to initialize real Firebase
const hasRealFirebase = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

let app: any = null;
let auth: any = null;
let db: any = null;

if (hasRealFirebase) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app);
    console.log("🔥 Real Firebase initialized successfully!");
  } catch (err) {
    console.error("Failed to initialize real Firebase, switching to Local-First engine:", err);
    app = null;
    auth = null;
    db = null;
  }
} else {
  console.log("⚡ Firebase env variables not found. Running in ultra-fast Local-First (LocalStorage) mode.");
}

// Local Storage Simulation Engine for full offline/offline-first experience in preview
const LOCAL_USERS_KEY = "zentinela_local_users";
const LOCAL_CURRENT_USER_KEY = "zentinela_current_uid";

function getLocalUsers(): Record<string, UserProfile> {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalUsers(users: Record<string, UserProfile>) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

// EXPORTED FUNCTIONS
export const isRealFirebaseActive = !!db;

export async function loginAnonymously(): Promise<string> {
  if (db && auth) {
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } else {
    // Generate simulated user UID if not logged in
    let uid = localStorage.getItem(LOCAL_CURRENT_USER_KEY);
    if (!uid) {
      uid = `zen_usr_${Math.random().toString(36).substring(2, 11)}`;
      localStorage.setItem(LOCAL_CURRENT_USER_KEY, uid);
    }
    return uid;
  }
}

export async function saveProfile(uid: string, profile: Omit<UserProfile, "uid" | "createdAt">): Promise<UserProfile> {
  const fullProfile: UserProfile = {
    uid,
    ...profile,
    createdAt: new Date().toISOString(),
  };

  if (db) {
    await setDoc(doc(db, "usuarios", uid), fullProfile);
  } else {
    const users = getLocalUsers();
    users[uid] = fullProfile;
    saveLocalUsers(users);
    localStorage.setItem(LOCAL_CURRENT_USER_KEY, uid);
  }

  return fullProfile;
}

export async function fetchProfile(uid: string): Promise<UserProfile | null> {
  if (db) {
    const docRef = doc(db, "usuarios", uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    return null;
  } else {
    const users = getLocalUsers();
    return users[uid] || null;
  }
}

export async function updateProfileFields(uid: string, fields: Partial<UserProfile>): Promise<void> {
  if (db) {
    const docRef = doc(db, "usuarios", uid);
    await updateDoc(docRef, fields);
  } else {
    const users = getLocalUsers();
    if (users[uid]) {
      users[uid] = { ...users[uid], ...fields };
      saveLocalUsers(users);
    }
  }
}

export function subscribeToAuthState(callback: (uid: string | null) => void) {
  if (auth && db) {
    return onAuthStateChanged(auth, (user: User | null) => {
      callback(user ? user.uid : null);
    });
  } else {
    const uid = localStorage.getItem(LOCAL_CURRENT_USER_KEY);
    callback(uid || null);
    return () => {}; // No-op unsubscribe
  }
}
