import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Tus credenciales reales extraídas de la consola
const firebaseConfig = {
  apiKey: "AIzaSyDrEgQY2zhoBStpMh9ccE18_uZvF7Hp6dY",
  authDomain: "ruta-facil-a1d81.firebaseapp.com",
  projectId: "ruta-facil-a1d81",
  storageBucket: "ruta-facil-a1d81.firebasestorage.app",
  messagingSenderId: "330801207377",
  appId: "1:330801207377:web:48d9a962f3f7f896a60070",
  measurementId: "G-4VG9WMK1F9",
};

// Inicializamos la conexión
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app); // Esta es la base de datos que usaremos
