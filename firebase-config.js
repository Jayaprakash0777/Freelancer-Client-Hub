// Your web app's Firebase configuration (Firebase SDK v8 style)
// IMPORTANT: REPLACE ALL "YOUR_ACTUAL_VALUE" WITH YOUR SPECIFIC VALUES FROM FIREBASE CONSOLE

const firebaseConfig = {
  apiKey: "AIzaSyBddGTVr98Eu3y9spziz6HejQR5g5ibPSk", // Your actual API Key
  authDomain: "client-freenlancer-hub.firebaseapp.com", // Your actual Auth Domain
  projectId: "client-freenlancer-hub", // Your actual Project ID
  storageBucket: "client-freenlancer-hub.firebasestorage.app", // Your actual Storage Bucket
  messagingSenderId: "207239407169", // Your actual Messaging Sender ID
  appId: "1:207239407169:web:c69f6e998b4ef4fe5888c0"     // Your actual App ID
  // measurementId is specific to Firebase Analytics (SDK v9+) and not needed here for v8.
};

// Initialize Firebase using the v8 global namespace
firebase.initializeApp(firebaseConfig);

// Get Auth, Firestore, and Storage instances from the global firebase object (v8 style)
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage(); // IMPORTANT: Added storage here!