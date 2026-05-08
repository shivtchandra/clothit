import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: 'AIzaSyBWxFButejeH_hx3ZoJJOc8FXxMCkfsSAU',
    authDomain: 'loth-dce26.firebaseapp.com',
    projectId: 'loth-dce26',
    storageBucket: 'loth-dce26.firebasestorage.app',
    messagingSenderId: '1059382011550',
    appId: '1:1059382011550:web:e13aee87c2da377a7ffd8f',
    measurementId: 'G-MEQ10B0KN1'
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firestore = getFirestore(firebaseApp);
