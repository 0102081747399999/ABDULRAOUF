// ===== رؤوف ستور — تهيئة Firebase (ملف واحد لكل الإعدادات) =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, runTransaction, serverTimestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBAnLPOXzRUxwFGN9tAol_-DJlVKDedTbk",
  authDomain: "raouf66-edbe7.firebaseapp.com",
  projectId: "raouf66-edbe7",
  storageBucket: "raouf66-edbe7.firebasestorage.app",
  messagingSenderId: "572219769207",
  appId: "1:572219769207:web:ddcde0459ac4d028ec6172",
  measurementId: "G-BT2VX931SE"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Analytics يعمل فقط على المتصفحات المدعومة (لا يوقف الموقع لو فشل)
isSupported().then((ok) => { if (ok) getAnalytics(app); }).catch(() => {});

export {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, runTransaction, serverTimestamp, writeBatch
};
