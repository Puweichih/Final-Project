import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCVGe5UqcB9WVguFwAi3idy4hj3FnyHqYU',
  authDomain: 'jiasa-restaurant-picker-2026.firebaseapp.com',
  projectId: 'jiasa-restaurant-picker-2026',
  storageBucket: 'jiasa-restaurant-picker-2026.firebasestorage.app',
  messagingSenderId: '1080008805356',
  appId: '1:1080008805356:web:323b3fbe1ec48444d70ec9',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firestoreDb = getFirestore(firebaseApp);
