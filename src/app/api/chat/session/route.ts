import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/firebase-sessions';

export async function GET(request: NextRequest) {
    const sessionId = request.nextUrl.searchParams.get('sessionId');
    if (!sessionId) return NextResponse.json({ messages: [] });

    const session = await getSession(sessionId);
    if (!session) return NextResponse.json({ messages: [] });

    return NextResponse.json({
        messages: session.messages || [],
        occasion: session.occasion || null,
        userProfile: session.userProfile || null,
    });
}
