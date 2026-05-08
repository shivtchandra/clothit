import { FieldValue } from 'firebase-admin/firestore';
import { getAdminFirestore } from '@/lib/firebase-admin';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

type SessionData = {
    occasion: string | null;
    userProfile: {
        bodyType: string | null;
        budget: string | null;
        styleVibe: string | null;
        colorsToAvoid: string | null;
        gender: string | null;
    };
    messages: ChatMessage[];
};

export async function saveSession(sessionId: string, data: SessionData): Promise<void> {
    try {
        const db = getAdminFirestore();
        if (!db) return;
        await db.collection('styling_sessions').doc(sessionId).set({
            ...data,
            messages: data.messages.slice(-20),
            updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
    } catch (error) {
        console.error('Failed to save styling session:', error);
    }
}

export async function getSession(sessionId: string): Promise<SessionData | null> {
    try {
        const db = getAdminFirestore();
        if (!db) return null;
        const doc = await db.collection('styling_sessions').doc(sessionId).get();
        if (!doc.exists) return null;
        return doc.data() as SessionData;
    } catch (error) {
        console.error('Failed to get styling session:', error);
        return null;
    }
}
