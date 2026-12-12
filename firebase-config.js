// Firebase project for family sharing and voting (design mode, step 8). These values identify the
// project; they are meant to be public. Who may read or change the family design is decided by the
// Firestore security rules in the Firebase console (see docs/FAMILY_SHARING.md), which list the
// family's Google accounts.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBMH4YrTPyN9fY8OT7tQqHgqxWyc9I2yXw',
  authDomain: 'kukade-villa.firebaseapp.com',
  projectId: 'kukade-villa',
  storageBucket: 'kukade-villa.firebasestorage.app',
  messagingSenderId: '721451846858',
  appId: '1:721451846858:web:41ff6e671ed8c6645cf833',
};
export const FIREBASE_SDK = '13.5.0';
// One shared home: the family design, its history and everyone's votes live under this document.
export const HOME_DOC = ['homes', 'kukade'];
