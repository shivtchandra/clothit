/**
 * Savana Product Scraper
 * Scrapes product data from Savana India using their internal API
 */

const https = require('https');
const fs = require('fs');

class SavanaScraper {
    constructor() {
        this.baseApiUrl = 'api-shop-in.savana.com';
        this.baseProductUrl = 'https://www.savana.com/goods';
    }

    async scrapeCategory(flowId, flowType = 'ACTIVITY', maxPages = 10) {
        const allProducts = [];
        const visitedGoodsIds = [];
        let pageIndex = 1;

        console.log(`🔄 Starting scrape for category ${flowId}...`);

        while (pageIndex <= maxPages) {
            console.log(`📄 Fetching page ${pageIndex}...`);

            const payload = {
                flowId,
                flowType,
                pageIndex,
                pageSize: 20,
                visitedGoodsIdList: visitedGoodsIds,
                screenParam: {},
                multiTopGoodsIdList: []
            };

            try {
                const data = await this.makeRequest(payload);

                if (data.ret !== 200) {
                    console.log(`❌ API error: ${data.msg}`);
                    break;
                }

                const goodsList = data.data?.goodsList || [];
                const hasNextPage = data.data?.hasNextPage || false;

                if (goodsList.length === 0) {
                    console.log('✅ No more products found');
                    break;
                }

                // Process products
                for (const product of goodsList) {
                    const productData = this.parseProduct(product);
                    allProducts.push(productData);
                    visitedGoodsIds.push(product.goodsId);
                }

                console.log(`  ✅ Found ${goodsList.length} products (Total: ${allProducts.length})`);

                if (!hasNextPage) {
                    console.log('✅ Reached last page');
                    break;
                }

                pageIndex++;
                await this.sleep(1000); // Rate limiting

            } catch (error) {
                console.log(`❌ Request failed: ${error.message}`);
                break;
            }
        }

        console.log(`\n✅ Scraping complete! Total products: ${allProducts.length}`);
        return allProducts;
    }

    makeRequest(payload) {
        return new Promise((resolve, reject) => {
            const postData = JSON.stringify(payload);

            const options = {
                hostname: this.baseApiUrl,
                path: '/n/api/buyer/guide/user/goods-flow/pageList',
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(postData),
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                    'Accept': 'application/json',
                    'Origin': 'https://www.savana.com',
                    'Referer': 'https://www.savana.com/'
                }
            };

            const req = https.request(options, (res) => {
                let data = '';

                res.on('data', (chunk) => {
                    data += chunk;
                });

                res.on('end', () => {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(new Error('Failed to parse JSON response'));
                    }
                });
            });

            req.on('error', (error) => {
                reject(error);
            });

            req.write(postData);
            req.end();
        });
    }

    parseProduct(rawProduct) {
        const goodsId = rawProduct.goodsId;

        // Extract images
        const images = (rawProduct.imageList || []).map(img => {
            if (typeof img === 'object') return img.url || '';
            return img;
        }).filter(Boolean);

        return {
            product_id: String(goodsId),
            product_name: rawProduct.goodsName || '',
            price: parseFloat(rawProduct.promotePrice || 0),
            compare_at_price: rawProduct.salePrice ? parseFloat(rawProduct.salePrice) : null,
            primary_image_url: images[0] || '',
            images,
            product_page_url: `${this.baseProductUrl}/${goodsId}`,
            in_stock: true,
            subcategory: 'other',
            scraped_at: Math.floor(Date.now() / 1000)
        };
    }

    saveToJson(products, filename) {
        if (!filename) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
            filename = `savana_products_${timestamp}.json`;
        }

        const output = {
            total_products: products.length,
            scrape_timestamp: Math.floor(Date.now() / 1000),
            products
        };

        fs.writeFileSync(filename, JSON.stringify(output, null, 2));
        console.log(`💾 Saved ${products.length} products to ${filename}`);
        return filename;
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Main execution
async function main() {
    const scraper = new SavanaScraper();

    // Example: Scrape dresses category
    // Category ID from URL: https://www.savana.com/activity/dresses-12023
    const products = await scraper.scrapeCategory('12023', 'ACTIVITY', 5);

    // Save to JSON
    scraper.saveToJson(products);
}

main().catch(console.error);
