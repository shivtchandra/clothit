#!/usr/bin/env python3
"""
Simple Python Shopify Scraper - No external dependencies except psycopg2
Uses built-in urllib instead of requests
"""

import urllib.request
import urllib.error
import json
import psycopg2
import time
import os
from datetime import datetime

# Database connection
DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': int(os.getenv('DB_PORT', '5432')),
    'database': os.getenv('DB_NAME', 'fashion_discovery'),
    'user': os.getenv('DB_USER', os.getenv('USER')),
    'password': os.getenv('DB_PASSWORD', '')
}

DELAY_BETWEEN_BRANDS = 2
PRODUCTS_PER_BRAND = 50

def fetch_shopify_products(domain, brand_id):
    """Fetch products using urllib"""
    url = f"https://{domain}/products.json?limit={PRODUCTS_PER_BRAND}"
    
    req = urllib.request.Request(url, headers={
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept': 'application/json',
    })
    
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode())
            products = []
            
            for p in data.get('products', []):
                variant = p.get('variants', [{}])[0]
                images = p.get('images', [])
                
                products.append({
                    'brand_id': brand_id,
                    'product_id': str(p['id']),
                    'product_name': p.get('title', ''),
                    'slug': p.get('handle', ''),
                    'price': float(variant.get('price', 0)),
                    'compare_at_price': float(variant['compare_at_price']) if variant.get('compare_at_price') else None,
                    'primary_image_url': images[0]['src'] if images else '',
                    'product_page_url': f"https://{domain}/products/{p.get('handle', '')}",
                    'in_stock': any(v.get('available', False) for v in p.get('variants', [])),
                    'subcategory': 'other'
                })
            
            return products
    except Exception as e:
        return []

def save_products(conn, products):
    """Save to database"""
    cursor = conn.cursor()
    inserted = updated = 0
    
    for p in products:
        try:
            cursor.execute("SELECT id FROM products WHERE brand_id = %s AND product_id = %s", 
                         (p['brand_id'], p['product_id']))
            
            if cursor.fetchone():
                cursor.execute("""UPDATE products SET product_name=%s, price=%s, compare_at_price=%s, 
                                 primary_image_url=%s, in_stock=%s, updated_at=NOW() 
                                 WHERE brand_id=%s AND product_id=%s""",
                             (p['product_name'], p['price'], p['compare_at_price'], 
                              p['primary_image_url'], p['in_stock'], p['brand_id'], p['product_id']))
                updated += 1
            else:
                cursor.execute("""INSERT INTO products (brand_id, product_id, product_name, slug, price, 
                                 compare_at_price, primary_image_url, product_page_url, in_stock, subcategory) 
                                 VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                             (p['brand_id'], p['product_id'], p['product_name'], p['slug'], p['price'],
                              p['compare_at_price'], p['primary_image_url'], p['product_page_url'], 
                              p['in_stock'], p['subcategory']))
                inserted += 1
        except:
            pass
    
    conn.commit()
    return inserted, updated

def main():
    print("\n" + "="*80)
    print("🐍 Python Shopify Scraper (urllib)")
    print("="*80 + "\n")
    
    conn = psycopg2.connect(**DB_CONFIG)
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, website_url FROM brands WHERE shopify_store = true ORDER BY name")
    brands = cursor.fetchall()
    
    print(f"📦 Scraping {len(brands)} brands\n")
    
    stats = {'total': 0, 'inserted': 0, 'updated': 0, 'success': 0, 'fail': 0}
    
    for i, (brand_id, name, url) in enumerate(brands, 1):
        print(f"[{i}/{len(brands)}] {name}...", end=" ")
        domain = url.replace('https://', '').replace('http://', '').rstrip('/')
        products = fetch_shopify_products(domain, brand_id)
        
        if products:
            ins, upd = save_products(conn, products)
            stats['total'] += len(products)
            stats['inserted'] += ins
            stats['updated'] += upd
            stats['success'] += 1
            print(f"✅ {len(products)} ({ins} new, {upd} updated)")
        else:
            stats['fail'] += 1
            print("❌")
        
        if i < len(brands):
            time.sleep(DELAY_BETWEEN_BRANDS)
    
    print("\n" + "="*80)
    print(f"✅ Done! Success: {stats['success']}/{len(brands)} | Products: {stats['total']} | New: {stats['inserted']}")
    print("="*80 + "\n")
    
    conn.close()

if __name__ == "__main__":
    main()
