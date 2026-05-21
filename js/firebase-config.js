import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getDatabase } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const firebaseConfig = {
    apiKey: 'AIzaSyBdqLW-DkxNArcN_I_4MNoh6M2Ye9N389Q',
    authDomain: 'stock-19041.firebaseapp.com',
    databaseURL: 'https://stock-19041-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'stock-19041',
    storageBucket: 'stock-19041.firebasestorage.app',
    messagingSenderId: '797653746964',
    appId: '1:797653746964:web:cd5b2b8a61e7fe3ad4ae01',
    measurementId: 'G-QPGXVQY234'
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

export const STOCK_PATHS = {
    box: 'stock/box',
    board: 'stock/board',
    reel: 'stock/reel'
};
