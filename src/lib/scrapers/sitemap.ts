// Sitemap parser for extracting product URLs
export async function parseSitemap(url: string): Promise<string[]> {
    const sitemapUrl = `${url}/sitemap.xml`;

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(sitemapUrl, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; BrandDiscoveryBot/1.0)'
            }
        });

        clearTimeout(timeout);

        if (!response.ok) {
            console.log(`Sitemap not found at ${sitemapUrl}`);
            return [];
        }

        const xml = await response.text();

        // Parse XML to extract URLs
        const urlMatches = xml.match(/<loc>(.*?)<\/loc>/g) || [];
        const urls = urlMatches.map(match =>
            match.replace('<loc>', '').replace('</loc>', '').trim()
        );

        // Filter for product pages
        const productUrls = urls.filter(url => {
            const lowerUrl = url.toLowerCase();
            return (
                lowerUrl.includes('/products/') ||
                lowerUrl.includes('/product/') ||
                lowerUrl.includes('/p/') ||
                lowerUrl.includes('/shop/') ||
                lowerUrl.includes('/collections/')
            ) && !lowerUrl.includes('/cart') && !lowerUrl.includes('/checkout');
        });

        console.log(`Found ${productUrls.length} product URLs in sitemap`);

        // Return top 50
        return productUrls.slice(0, 50);

    } catch (error: any) {
        if (error.name === 'AbortError') {
            console.error('Sitemap fetch timeout');
        } else {
            console.error('Sitemap parsing failed:', error.message);
        }
        return [];
    }
}

// Try alternative sitemap locations
export async function findSitemap(baseUrl: string): Promise<string[]> {
    const sitemapLocations = [
        '/sitemap.xml',
        '/sitemap_index.xml',
        '/sitemap_products.xml',
        '/product-sitemap.xml',
        '/sitemap/products.xml'
    ];

    for (const location of sitemapLocations) {
        const urls = await parseSitemap(baseUrl + location);
        if (urls.length > 0) {
            console.log(`Found sitemap at ${location}`);
            return urls;
        }
    }

    console.log('No sitemap found');
    return [];
}
