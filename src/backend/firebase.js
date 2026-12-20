// The only file that talks to Firebase. demo.js exports the same functions for `npm run demo`.
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth'
import { collection, doc, getFirestore, onSnapshot, runTransaction } from 'firebase/firestore'

const env = import.meta.env
const app = initializeApp({
  apiKey: env.FIREBASE_API_KEY,
  authDomain: env.FIREBASE_AUTH_DOMAIN,
  projectId: env.FIREBASE_PROJECT_ID,
  storageBucket: env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID,
  appId: env.FIREBASE_APP_ID,
})
const auth = getAuth(app)
const db = getFirestore(app)
const COLLECTION = 'nifty'

export const watchUser = (onUser) => onAuthStateChanged(auth, onUser)
export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider())
export const signOut = () => firebaseSignOut(auth)

export const watchTrades = (onTrades, onError) =>
  onSnapshot(
    collection(db, COLLECTION),
    (snapshot) => {
      // Offline with nothing cached looks like an empty journal; wait for the server instead.
      if (snapshot.empty && snapshot.metadata.fromCache) return
      onTrades(snapshot.docs.map((d) => ({ id: d.id, data: d.data() })))
    },
    onError,
  )

/** Fails instead of overwriting when the trade already exists. */
export const createTrade = (trade) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, COLLECTION, trade.trade_id)
    if ((await tx.get(ref)).exists()) throw Object.assign(new Error('exists'), { code: 'already-exists' })
    tx.set(ref, trade)
  })

/**
 * Resolves only after Firestore has stored the change. A transaction fails when offline, where
 * updateDoc would wait forever. With `loadedVersion`, it refuses to overwrite a newer version.
 */
export const updateTrade = (id, fields, loadedVersion) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, COLLECTION, id)
    const snapshot = await tx.get(ref)
    if (!snapshot.exists()) throw Object.assign(new Error('missing'), { code: 'not-found' })
    if (loadedVersion !== undefined && (snapshot.data().updated_at ?? null) !== loadedVersion) {
      throw Object.assign(new Error('changed'), { code: 'stale' })
    }
    tx.update(ref, fields)
  })
