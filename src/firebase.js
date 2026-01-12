// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Tu configuración de Firebase
const firebaseConfig = {
  apiKey: "AIzaSyA_k_ljAI82RH8TpEjlocfDfU4WDCOxfB8",
  authDomain: "movie-parejas.firebaseapp.com",
  projectId: "movie-parejas",
  storageBucket: "movie-parejas.firebasestorage.app",
  messagingSenderId: "599992011798",
  appId: "1:599992011798:web:beafb04dc9d721c3517937"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Inicializar servicios
export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;

