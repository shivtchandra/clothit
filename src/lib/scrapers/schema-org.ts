// Schema.org JSON-LD parser for product data
export interface SchemaProduct {
    name: string;
    price: number;
    currency: string;
    description: string;
    image: string[];
    url: string;
    availability: string;
    brand?: string;
    sku?: string;
}

export async function parseSchemaOrg(url: string): Promise<SchemaProduct | null> {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; BrandDiscoveryBot/1.0)'
            }
        });

        clearTimeout(timeout);

        if (!response.ok) {
            return null;
        }

        const html = await response.text();

        // Extract all JSON-LD scripts
        const scriptRegex = /<script type="application\/ld\+json">([^]*?)<\/script>/gi;
        const scripts: string[] = [];
        let match;

        while ((match = scriptRegex.exec(html)) !== null) {
            scripts.push(match[1]);
        }

        for (const scriptContent of scripts) {
            try {
                const jsonLd = JSON.parse(scriptContent);

                // Handle both single product and array
                let product = null;

                if (Array.isArray(jsonLd)) {
                    product = jsonLd.find(item => item['@type'] === 'Product');
                } else if (jsonLd['@type'] === 'Product') {
                    product = jsonLd;
                } else if (jsonLd['@graph']) {
                    product = jsonLd['@graph'].find((item: any) => item['@type'] === 'Product');
                }

                if (!product) continue;

                // Extract price from offers
                let price = 0;
                let currency = 'INR';
                let availability = 'InStock';

                if (product.offers) {
                    const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
                    price = parseFloat(offer.price || offer.lowPrice || 0);
                    currency = offer.priceCurrency || 'INR';
                    availability = offer.availability || 'InStock';
                }

                // Extract images
                let images: string[] = [];
                if (product.image) {
                    if (typeof product.image === 'string') {
                        images = [product.image];
                    } else if (Array.isArray(product.image)) {
                        images = product.image.map((img: any) =>
                            typeof img === 'string' ? img : img.url || img['@id']
                        );
                    } else if (product.image.url) {
                        images = [product.image.url];
                    }
                }

                // Return parsed product
                return {
                    name: product.name || '',
                    price,
                    currency,
                    description: product.description || '',
                    image: images.filter(Boolean),
                    url: url,
                    availability: availability.includes('InStock') ? 'InStock' : 'OutOfStock',
                    brand: product.brand?.name || product.brand,
                    sku: product.sku
                };

            } catch (parseError) {
                // Try next JSON-LD block
                continue;
            }
        }

        return null;

    } catch (error: any) {
        if (error.name === 'AbortError') {
            console.error('Schema.org fetch timeout');
        } else {
            console.error('Schema.org parsing failed:', error.message);
        }
        return null;
    }
}

// Fallback: Try to extract product data from meta tags
export async function parseMetaTags(url: string): Promise<Partial<SchemaProduct> | null> {
    try {
        const response = await fetch(url);
        const html = await response.text();

        const product: Partial<SchemaProduct> = {
            url,
            image: []
        };

        // Extract Open Graph tags
        const ogTitle = html.match(/<meta property="og:title" content="(.*?)"/);
        const ogDescription = html.match(/<meta property="og:description" content="(.*?)"/);
        const ogImage = html.match(/<meta property="og:image" content="(.*?)"/);
        const ogPrice = html.match(/<meta property="product:price:amount" content="(.*?)"/);

        if (ogTitle) product.name = ogTitle[1];
        if (ogDescription) product.description = ogDescription[1];
        if (ogImage) product.image = [ogImage[1]];
        if (ogPrice) product.price = parseFloat(ogPrice[1]);

        return product.name ? product : null;

    } catch (error) {
        return null;
    }
}
