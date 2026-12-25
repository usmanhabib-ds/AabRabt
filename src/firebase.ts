import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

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

export function formatFriendlyFirebaseError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    raw.includes('operation-not-allowed') ||
    raw.includes('admin-restricted-operation')
  ) {
    return 'Firebase Anonymous Sign-In band hai. Firebase Console > Authentication > Sign-in method mein "Anonymous" enable karein aur page refresh karein.';
  }
  if (raw.includes('Quota exceeded') || raw.includes('Free daily')) {
    return 'Aaj ki database limit (quota) khatam ho gayi hai. Kal subah limit dobara khul jayegi.';
  }
  if (
    code === 'permission-denied' ||
    raw.includes('Missing or insufficient permissions') ||
    raw.includes('PERMISSION_DENIED')
  ) {
    return 'Is kaam ki ijazat nahi mili. Sirf apni reports delete ya close kar sakte hain, aur upvote sirf ek dafa ho sakta hai.';
  }
  if (
    code === 'unavailable' ||
    raw.includes('client is offline') ||
    raw.includes('network-request-failed') ||
    raw.includes('Failed to fetch')
  ) {
    return 'Internet ya Firebase se raabta nahi ho raha. Connection check kar ke dobara koshish karein.';
  }
  if (raw.includes('exceeds the maximum allowed size')) {
    return 'Photo ya report ka size zyada bara hai. Chhoti photo chunein.';
  }
  return 'Kuch masla aa gaya. Baraye meharbani dobara koshish karein.';
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
