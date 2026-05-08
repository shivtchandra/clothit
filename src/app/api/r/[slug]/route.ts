import { NextRequest, NextResponse } from 'next/server';
import { getBrandBySlug, trackBrandRedirect } from '@/lib/firebase-catalog';
import { generateFingerprint } from '@/lib/utils';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;

        // Get brand by slug
        const brand = await getBrandBySlug(slug);

        if (!brand) {
            return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
        }

        // Track redirect
        const userAgent = request.headers.get('user-agent') || '';
        const referrer = request.headers.get('referer') || '';
        const fingerprint = generateFingerprint(userAgent);

        // Get UTM parameters
        const searchParams = request.nextUrl.searchParams;
        const utmSource = searchParams.get('utm_source');
        const utmMedium = searchParams.get('utm_medium');
        const utmCampaign = searchParams.get('utm_campaign');

        // Insert redirect record
        await trackBrandRedirect({
            brandId: brand.id,
            userFingerprint: fingerprint,
            referrer,
            userAgent,
            utmSource,
            utmMedium,
            utmCampaign,
        });

        // Redirect to brand website
        return NextResponse.redirect(brand.website_url, 302);

    } catch (error: any) {
        console.error('Redirect error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
