#!/usr/bin/env python3
"""
Savana Product Scraper
Scrapes product data from Savana India using their internal API
"""

import requests
import json
import time
from datetime import datetime
from typing import List, Dict, Optional

class SavanaScraper:
    def __init__(self):
        self.base_api_url = "https://api-shop-in.savana.com/n/api/buyer/guide/user/goods-flow/pageList"
        self.base_product_url = "https://www.savana.com/goods"
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'Origin': 'https://www.savana.com',
            'Referer': 'https://www.savana.com/'
        })
    
    def scrape_category(self, flow_id: str, flow_type: str = "ACTIVITY", max_pages: int = 10) -> List[Dict]:
        """
        Scrape products from a Savana category
        
        Args:
            flow_id: Category ID (e.g., "12023" for dresses)
            flow_type: Type of flow (default: "ACTIVITY")
            max_pages: Maximum pages to scrape
        
        Returns:
            List of product dictionaries
        """
        all_products = []
        visited_goods_ids = []
        page_index = 1
        
        print(f"🔄 Starting scrape for category {flow_id}...")
        
        while page_index <= max_pages:
            print(f"📄 Fetching page {page_index}...")
            
            payload = {
                "flowId": flow_id,
                "flowType": flow_type,
                "pageIndex": page_index,
                "pageSize": 20,
                "visitedGoodsIdList": visited_goods_ids,
                "screenParam": {},
                "multiTopGoodsIdList": []
            }
            
            try:
                response = self.session.post(self.base_api_url, json=payload, timeout=10)
                response.raise_for_status()
                data = response.json()
                
                if data.get('code') != 0:
                    print(f"❌ API error: {data.get('msg')}")
                    break
                
                goods_list = data.get('data', {}).get('goodsList', [])
                has_next_page = data.get('data', {}).get('hasNextPage', False)
                
                if not goods_list:
                    print("✅ No more products found")
                    break
                
                # Process products
                for product in goods_list:
                    product_data = self._parse_product(product)
                    all_products.append(product_data)
                    visited_goods_ids.append(product['goodsId'])
                
                print(f"  ✅ Found {len(goods_list)} products (Total: {len(all_products)})")
                
                if not has_next_page:
                    print("✅ Reached last page")
                    break
                
                page_index += 1
                time.sleep(1)  # Rate limiting
                
            except requests.exceptions.RequestException as e:
                print(f"❌ Request failed: {e}")
                break
        
        print(f"\n✅ Scraping complete! Total products: {len(all_products)}")
        return all_products
    
    def _parse_product(self, raw_product: Dict) -> Dict:
        """Parse raw product data into clean format"""
        goods_id = raw_product.get('goodsId')
        
        # Extract images
        images = []
        for img in raw_product.get('imageList', []):
            if isinstance(img, dict):
                images.append(img.get('url', ''))
            elif isinstance(img, str):
                images.append(img)
        
        return {
            'product_id': str(goods_id),
            'product_name': raw_product.get('goodsName', ''),
            'price': float(raw_product.get('promotePrice', 0)),
            'compare_at_price': float(raw_product.get('salePrice', 0)) if raw_product.get('salePrice') else None,
            'primary_image_url': images[0] if images else '',
            'images': images,
            'product_page_url': f"{self.base_product_url}/{goods_id}",
            'in_stock': True,  # Assume in stock if listed
            'subcategory': 'other',  # Will be categorized later
            'scraped_at': int(time.time())
        }
    
    def save_to_json(self, products: List[Dict], filename: Optional[str] = None):
        """Save products to JSON file"""
        if not filename:
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            filename = f'savana_products_{timestamp}.json'
        
        output = {
            'total_products': len(products),
            'scrape_timestamp': int(time.time()),
            'products': products
        }
        
        with open(filename, 'w', encoding='utf-8') as f:
            json.dump(output, f, indent=2, ensure_ascii=False)
        
        print(f"💾 Saved {len(products)} products to {filename}")
        return filename


def main():
    """Example usage"""
    scraper = SavanaScraper()
    
    # Example: Scrape dresses category
    # Category ID can be extracted from URL: https://www.savana.com/activity/dresses-12023
    products = scraper.scrape_category(
        flow_id="12023",  # Dresses
        flow_type="ACTIVITY",
        max_pages=5
    )
    
    # Save to JSON
    scraper.save_to_json(products)


if __name__ == "__main__":
    main()
