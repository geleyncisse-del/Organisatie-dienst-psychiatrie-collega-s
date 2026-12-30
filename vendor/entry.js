// Bron van vendor/firebase.js (gebundeld met "npm run build").
export { initializeApp } from 'firebase/app';
export {
  initializeAuth, connectAuthEmulator, onAuthStateChanged, setPersistence,
  indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, signOut,
} from 'firebase/auth';
export {
  initializeFirestore, connectFirestoreEmulator, collection, doc, query, where,
  onSnapshot, getDocFromServer, getDocs, setDoc, deleteDoc, deleteField, writeBatch, runTransaction,
} from 'firebase/firestore';
