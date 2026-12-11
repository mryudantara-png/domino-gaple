import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

export const firebaseConfig = {
  apiKey: "AIzaSyBisNwEyvKC-RfstCTV004R6QiDM7p5OWg",
  authDomain: "gaple-8b2cf.firebaseapp.com",
  databaseURL: "https://gaple-8b2cf-default-rtdb.asia-southeast1.firebasedatabase.app/",
  projectId: "gaple-8b2cf",
  storageBucket: "gaple-8b2cf.firebasestorage.app",
  messagingSenderId: "942056254384",
  appId: "1:942056254384:web:18c80806906aba50744475",
  measurementId: "G-JXKQCKVJB8"
};

export const isDatabaseConfigured =
  typeof firebaseConfig.databaseURL === "string" &&
  /^https:\/\/.+\.firebase(io\.com|database\.app)\/?$/i.test(
    firebaseConfig.databaseURL.trim()
  );

export const app = initializeApp(firebaseConfig);

let dbInstance = null;
if (isDatabaseConfigured) {
  try {
    dbInstance = getDatabase(app, firebaseConfig.databaseURL.trim());
  } catch (err) {
    console.error("[Firebase] Gagal menginisialisasi Realtime Database:", err);
  }
}

export const db = dbInstance;
