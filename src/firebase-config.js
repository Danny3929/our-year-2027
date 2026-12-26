// =====================================================================================
//  THE ONLY FIREBASE CONFIG FILE.
//  This is the public web config of the real project "our-year-2027-ff00b"
//  (copied from firebase-live/firebase-config.js). A Firebase web config is NOT a secret:
//  it only names the project. Access is controlled by firestore.rules + Auth.
//
//  To go back to demo-only mode, set apiKey to 'PASTE_YOUR_API_KEY' (then isPlaceholder = true
//  and the app runs on this device only, with the seeded demo family).
// =====================================================================================
export const firebaseConfig = {
  apiKey: 'AIzaSyB5HRHQh-B0nlXLqz4UO9GBzs04h5EPaeA',
  authDomain: 'our-year-2027-ff00b.firebaseapp.com',
  projectId: 'our-year-2027-ff00b',
  storageBucket: 'our-year-2027-ff00b.firebasestorage.app',
  messagingSenderId: '789534035535',
  appId: '1:789534035535:web:1fad6baedb861481cc243a',
};

export const isPlaceholder = firebaseConfig.apiKey.startsWith('PASTE_');
