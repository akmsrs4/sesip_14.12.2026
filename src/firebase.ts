import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 1800);
}

export async function loginWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function loginWithMobileAndPassword(mobileOrEmail: string, password: string) {
  const cleaned = mobileOrEmail.trim();
  const authEmail = cleaned.includes('@') ? cleaned : `${cleaned}@sesip-welfare.app`;
  return signInWithEmailAndPassword(auth, authEmail, password);
}

export async function logoutUser() {
  return signOut(auth);
}

/**
 * Creates a Firebase Auth credential for a staff user without signing out the current Admin,
 * and rolls back the newly created Auth account if the Firestore write callback fails.
 */
export async function createStaffAuthWithCommit<T>(
  mobile: string,
  password: string,
  customEmail: string | undefined,
  onPersist: (cred: { uid: string; email: string }) => Promise<T>
): Promise<T> {
  const secondaryName = `StaffCreator_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  const authEmail =
    customEmail && customEmail.includes('@') ? customEmail.trim() : `${mobile}@sesip-welfare.app`;
  let createdUser: import('firebase/auth').User | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, password);
    createdUser = cred.user;
    const result = await onPersist({ uid: cred.user.uid, email: authEmail });
    await signOut(secondaryAuth);
    return result;
  } catch (err) {
    if (createdUser) {
      await createdUser.delete().catch(() => undefined);
    }
    throw err;
  } finally {
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}

export async function sendStaffPasswordResetEmail(email: string): Promise<void> {
  const cleaned = email.trim();
  if (!cleaned || cleaned.endsWith('@sesip-welfare.app')) {
    throw new Error(
      'এই অ্যাকাউন্টে প্রকৃত ইমেইল (যেমন Gmail) যুক্ত নেই, তাই ইমেইল রিসেট লিংক পাঠানো যাবে না। নতুন মোবাইল/ইমেইলে হস্তান্তর করুন অথবা পাসওয়ার্ড রিসেট পদ্ধতি অনুসরণ করুন।'
    );
  }
  await sendPasswordResetEmail(auth, cleaned);
}

export async function changeOwnAuthPassword(newPassword: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('আগে লগইন করুন।');
  }
  if (newPassword.trim().length < 6) {
    throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  }
  try {
    await updatePassword(user, newPassword.trim());
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('requires-recent-login')) {
      throw new Error(
        'নিরাপত্তার স্বার্থে পাসওয়ার্ড পরিবর্তনের আগে অনুগ্রহ করে একবার লগআউট করে পুনরায় লগইন করুন।'
      );
    }
    throw err;
  }
}

