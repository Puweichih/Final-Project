import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyC3UliEx8lgvfF5w4UZFmt3JjIcC_3AGD0',
  authDomain: 'jiasa-restaurant-picker-2026.firebaseapp.com',
  projectId: 'jiasa-restaurant-picker-2026',
  storageBucket: 'jiasa-restaurant-picker-2026.firebasestorage.app',
  messagingSenderId: '1080008805356',
  appId: '1:1080008805356:web:323b3fbe1ec48444d70ec9',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
