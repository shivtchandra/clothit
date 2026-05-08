import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

let adminApp: App | null = null;
let adminDb: Firestore | null = null;

function getPrivateKey(): string | undefined {
    const raw = process.env.FIREBASE_PRIVATE_KEY;
    return raw ? raw.replace(/\\n/g, '\n') : undefined;
}

export function getAdminFirestore(): Firestore | null {
    if (adminDb) return adminDb;

    try {
        if (!adminApp) {
            const existingApp = getApps()[0];

            if (existingApp) {
                adminApp = existingApp;
            } else if (
                process.env.FIREBASE_PROJECT_ID &&
                process.env.FIREBASE_CLIENT_EMAIL &&
                getPrivateKey()
            ) {
                adminApp = initializeApp({
                    credential: cert({
                        projectId: process.env.FIREBASE_PROJECT_ID,
                        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                        privateKey: getPrivateKey(),
                    }),
                });
            } else {
                // Falls back to application default credentials when available.
                adminApp = initializeApp();
            }
        }

        adminDb = getFirestore(adminApp);
        return adminDb;
    } catch (error) {
        console.error('Firebase Admin initialization failed:', error);
        return null;
    }
}
