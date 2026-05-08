import { NextRequest, NextResponse } from 'next/server';
import { fetchBrands } from '@/lib/supabase-catalog';

export async function GET(request: NextRequest) {
    try {
        const sp = request.nextUrl.searchParams;
        const limit = parseInt(sp.get('limit') || '200');
        const sort = (sp.get('sort') as 'popular' | 'new' | 'relevance') || 'relevance';
        const category = sp.get('category') || undefined;
        const tags = sp.get('tags')?.split(',').filter(Boolean);
        const search = sp.get('search') || undefined;

        const brands = await fetchBrands({ limit, sort, category, tags, search });

        return NextResponse.json({ brands, total: brands.length }, {
            headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
        });
    } catch (error: any) {
        console.error('[brands API]', error);
        return NextResponse.json({ error: error.message, brands: [] }, { status: 500 });
    }
}
