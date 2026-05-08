import { Product, ShopifyProduct, ShopifyProductsResponse } from '@/types/products';

function extractDomain(url: string): string {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname.replace('www.', '');
    } catch {
        return url;
    }
}

function stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '').trim().substring(0, 500);
}

function inferCategory(title: string, productType: string, tags: string[]): string {
    const text = `${title} ${productType} ${tags.join(' ')}`.toLowerCase();

    if (text.match(/\b(tee|t-shirt|tshirt)\b/)) return 'tee';
    if (text.match(/\b(hoodie|sweatshirt)\b/)) return 'hoodie';
    if (text.match(/\b(shirt|formal shirt)\b/)) return 'shirt';
    if (text.match(/\b(pant|trouser|chino|jean)\b/)) return 'pants';
    if (text.match(/\b(jacket|blazer|coat)\b/)) return 'outerwear';
    if (text.match(/\b(shoe|sneaker|footwear)\b/)) return 'footwear';
    if (text.match(/\b(accessory|bag|cap|hat)\b/)) return 'accessories';

    return 'other';
}

function inferTags(title: string, description: string, tags: string[]): string[] {
    const text = `${title} ${description} ${tags.join(' ')}`.toLowerCase();
    const autoTags: string[] = [];

    // Fit
    if (text.match(/\b(oversized|oversize)\b/)) autoTags.push('oversized');
    if (text.match(/\b(regular fit)\b/)) autoTags.push('regular');
    if (text.match(/\b(slim fit)\b/)) autoTags.push('slim');

    // Fabric/GSM
    if (text.match(/\b(220|240|gsm)\b/)) autoTags.push('220-240-gsm');
    if (text.match(/\b(260|280|gsm)\b/)) autoTags.push('260-280-gsm');
    if (text.match(/\b(300|gsm|heavyweight)\b/)) autoTags.push('300-plus-gsm');

    // Drop/Limited
    if (text.match(/\b(limited|drop|exclusive|restock)\b/)) autoTags.push('limited-drop');

    // Aesthetic
    if (text.match(/\b(graphic|print)\b/)) autoTags.push('graphic-heavy');
    if (text.match(/\b(minimal|plain|solid)\b/)) autoTags.push('minimal');

    return autoTags;
}

function transformShopifyProduct(
    sp: ShopifyProduct,
    brandId: string,
    domain: string
): Product {
    const primaryVariant = sp.variants[0];

    const sizes = [...new Set(sp.variants.map(v => v.option1).filter(Boolean))];
    const colors = [...new Set(sp.variants.map(v => v.option2).filter(Boolean))];

    const category = inferCategory(sp.title, sp.product_type, sp.tags);
    const autoTags = inferTags(sp.title, sp.body_html, sp.tags);

    return {
        brand_id: brandId,
        product_id: sp.id.toString(),
        product_name: sp.title,
        slug: sp.handle,
        price: parseFloat(primaryVariant.price),
        compare_at_price: primaryVariant.compare_at_price
            ? parseFloat(primaryVariant.compare_at_price)
            : null,
        currency: 'INR',
        description: stripHtml(sp.body_html),
        primary_image_url: sp.images[0]?.src || '',
        product_page_url: `https://${domain}/products/${sp.handle}`,
        in_stock: sp.variants.some(v => v.available),
        available_sizes: sizes as string[],
        available_colors: colors as string[],
        category,
        tags: autoTags,
        source_type: 'shopify',
        last_fetched_at: new Date(),
        is_stale: false,
    };
}

export async function scrapeShopifyProducts(
    brandDomain: string,
    brandId: string
): Promise<Product[]> {
    const products: Product[] = [];
    let page = 1;
    let hasMore = true;

    const domain = extractDomain(brandDomain);

    while (hasMore && page <= 10) { // Max 10 pages (2500 products)
        try {
            const url = `https://${domain}/products.json?limit=250&page=${page}`;

            console.log(`Fetching: ${url}`);

            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)',
                },
            });

            if (!response.ok) {
                if (response.status === 404) {
                    console.log(`No Shopify store found for ${domain}`);
                    return [];
                }
                throw new Error(`HTTP ${response.status}`);
            }

            const data: ShopifyProductsResponse = await response.json();

            if (!data.products || data.products.length === 0) {
                hasMore = false;
                break;
            }

            for (const shopifyProduct of data.products) {
                const product = transformShopifyProduct(shopifyProduct, brandId, domain);
                products.push(product);
            }

            console.log(`  ✓ Page ${page}: ${data.products.length} products`);

            if (data.products.length < 250) {
                hasMore = false;
            } else {
                page++;
                // Rate limiting: wait 500ms between pages
                await new Promise(resolve => setTimeout(resolve, 500));
            }

        } catch (error: any) {
            console.error(`Error scraping page ${page}:`, error.message);
            hasMore = false;
        }
    }

    return products;
}
