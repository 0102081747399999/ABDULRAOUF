// ===== أدوات لوحة التحكم فقط: تسجيل الدخول ورفع الصور =====
import { app } from "./firebase.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getStorage, ref, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";

export const auth = getAuth(app);
export const storage = getStorage(app);

export {
  signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail,
  ref, uploadBytes, getDownloadURL
};
