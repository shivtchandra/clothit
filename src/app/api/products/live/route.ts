import { NextRequest, NextResponse } from 'next/server';
import { getShopifyBrands } from '@/lib/firebase-catalog';

// Live fetch products from Shopify brands (no database, direct API)
export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const category = searchParams.get('category');
        const limit = parseInt(searchParams.get('limit') || '50');

        const brands = await getShopifyBrands(category);

        // Fetch products from each brand's Shopify API (parallel)
        const allProducts: any[] = [];

        const fetchPromises = brands.map(async (brand: any) => {
            try {
                const domain = extractDomain(brand.website_url);
                const url = `https://${domain}/products.json?limit=10`;

                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 5000);

                const response = await fetch(url, {
                    signal: controller.signal,
                    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)' }
                });

                clearTimeout(timeout);

                if (!response.ok) return [];

                const data = await response.json();
                if (!data.products) return [];

                return data.products.slice(0, 5).map((p: any) => ({
                    id: `${brand.id}-${p.id}`,
                    brand_id: brand.id,
                    brand_name: brand.name,
                    brand_category: brand.primary_category,
                    product_id: p.id.toString(),
                    product_name: p.title,
                    price: parseFloat(p.variants[0]?.price || '0'),
                    compare_at_price: p.variants[0]?.compare_at_price ? parseFloat(p.variants[0].compare_at_price) : null,
                    primary_image_url: p.images[0]?.src || '',
                    product_page_url: `https://${domain}/products/${p.handle}`,
                    in_stock: p.variants?.some((v: any) => v.available) ?? true,
                    source: 'live'
                }));
            } catch {
                return [];
            }
        });

        const results = await Promise.all(fetchPromises);
        results.forEach(products => allProducts.push(...products));

        // Shuffle and limit
        const shuffled = allProducts.sort(() => Math.random() - 0.5).slice(0, limit);

        return NextResponse.json({
            products: shuffled,
            total: shuffled.length,
            source: 'live_shopify',
            brands_fetched: brands.length,
            note: 'Live-fetched from Shopify APIs'
        });

    } catch (error: any) {
        console.error('Live fetch error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

function extractDomain(url: string): string {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname.replace('www.', '');
    } catch {
        return url;
    }
}
