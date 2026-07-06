import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Helper to extract project ID from various Firebase URL formats or direct project IDs
function extractProjectId(urlOrId) {
  if (!urlOrId) return "";
  const str = urlOrId.trim();

  // 1. Console URL format: https://console.firebase.google.com/project/project-id-123/firestore
  const consoleMatch = str.match(/firebase\.google\.com\/project\/([^/]+)/i);
  if (consoleMatch && consoleMatch[1]) return consoleMatch[1];

  // 2. Realtime Database URL format: https://project-id-123.firebaseio.com
  const ioMatch = str.match(/https?:\/\/([^.]+)\.firebaseio\.com/i);
  if (ioMatch && ioMatch[1]) return ioMatch[1];

  // 3. firebasedatabase.app URL format: https://project-id-123.europe-west1.firebasedatabase.app
  const appMatch = str.match(/https?:\/\/([^.]+)\.[^.]+\.firebasedatabase\.app/i);
  if (appMatch && appMatch[1]) return appMatch[1];

  // 4. Fallback URL parser for subdomains
  if (str.startsWith("http")) {
    try {
      const url = new URL(str);
      const hostParts = url.hostname.split('.');
      if (hostParts.length > 1) return hostParts[0];
    } catch (e) {}
  }

  // 5. If it doesn't look like a URL, treat it as the raw project ID itself
  if (!str.includes("/") && !str.includes(".")) return str;

  return "";
}

const firebaseURL = import.meta.env.VITE_FIREBASE_URL || "";
const parsedProjectId = extractProjectId(firebaseURL);

// Firebase Config initialized via Vite environment variables
// Operators can either configure VITE_FIREBASE_URL or specify credentials individually.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || parsedProjectId || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || (firebaseURL.includes("firebaseio.com") ? firebaseURL : "")
};

// Check if valid Firebase configuration is present (minimum required is projectId)
const isFirebaseEnabled = !!firebaseConfig.projectId;

let app = null;
let db = null;

if (isFirebaseEnabled) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    console.log(`FreshGuard: Real-time Firebase Firestore database initialized for project "${firebaseConfig.projectId}".`);
  } catch (error) {
    console.error("FreshGuard: Firebase database initialization failed:", error);
  }
} else {
  console.log("FreshGuard: Firebase config missing. Running in local standalone mode (LocalStorage cache active).");
}

export { db, isFirebaseEnabled };

