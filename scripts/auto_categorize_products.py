#!/usr/bin/env python3
"""
Auto-Categorization Script for Products
Scans all products with subcategory='other' and assigns proper subcategories
based on product name keywords.
"""

import psycopg2
import os
from collections import defaultdict

# Database connection
import getpass
current_user = getpass.getuser()
DATABASE_URL = os.getenv('DATABASE_URL', f'postgresql://{current_user}@localhost:5432/fashion_discovery')

# Subcategory mapping with keywords (order matters - more specific first)
SUBCATEGORY_RULES = [
    # Co-ord Sets (check before tops/skirts/dresses)
    {
        'subcategory': 'co-ords',
        'keywords': ['co-ord', 'coord', 'co ord', 'matching set', 'two piece set']
    },
    
    # Jumpsuits & Rompers
    {
        'subcategory': 'jumpsuits',
        'keywords': ['jumpsuit', 'romper', 'playsuit', 'overall']
    },
    
    # Women's Ethnic Wear
    {
        'subcategory': 'ethnic-wear',
        'keywords': ['saree', 'sari', 'lehenga', 'kurta', 'kurti', 'salwar', 'kameez', 
                     'anarkali', 'churidar', 'dupatta', 'palazzo', 'ethnic', 'traditional',
                     'indo-western', 'fusion wear']
    },
    
    # Dresses & Formal Women's Wear
    {
        'subcategory': 'dresses',
        'keywords': ['dress', 'gown', 'maxi', 'midi', 'mini dress', 'slip dress', 
                     'bodycon', 'a-line', 'wrap dress', 'shift dress', 'cocktail']
    },
    
    # Crop Tops (before general tops)
    {
        'subcategory': 'crop-tops',
        'keywords': ['crop top', 'cropped top', 'crop tee', 'bralette']
    },
    
    # Tank Tops & Vests
    {
        'subcategory': 'tanks-vests',
        'keywords': ['tank top', 'vest', 'sleeveless top', 'muscle tee', 'singlet']
    },
    
    # Tops & Blouses
    {
        'subcategory': 'tops',
        'keywords': ['top', 'blouse', 'halter', 'tube top', 'camisole',
                     'peplum', 'tunic', 'kaftan']
    },
    
    # Skirts
    {
        'subcategory': 'skirts',
        'keywords': ['skirt', 'pencil skirt', 'pleated', 'flared skirt', 'mini skirt']
    },
    
    # Sweatshirts (before hoodies)
    {
        'subcategory': 'sweatshirts',
        'keywords': ['sweatshirt', 'crewneck', 'crew neck']
    },
    
    # Trousers & Pants (check before jeans/cargos)
    {
        'subcategory': 'trousers',
        'keywords': ['trouser', 'pant', 'chino', 'slack', 'formal pant', 'dress pant',
                     'wide leg', 'straight fit', 'tapered']
    },
    
    # Blazers & Formal Jackets
    {
        'subcategory': 'blazers',
        'keywords': ['blazer', 'suit jacket', 'formal jacket', 'sports coat', 'coat']
    },
    
    # Sweaters & Cardigans
    {
        'subcategory': 'sweaters',
        'keywords': ['sweater', 'cardigan', 'pullover', 'knit', 'turtleneck', 'v-neck sweater']
    },
    
    # Bags & Backpacks
    {
        'subcategory': 'bags',
        'keywords': ['bag', 'backpack', 'tote', 'sling', 'messenger', 'duffel', 
                     'handbag', 'clutch', 'purse', 'satchel', 'crossbody']
    },
    
    # Footwear
    {
        'subcategory': 'footwear',
        'keywords': ['shoe', 'sneaker', 'boot', 'sandal', 'slipper', 'loafer',
                     'oxford', 'derby', 'monk', 'chelsea', 'ankle boot']
    },
    
    # Accessories
    {
        'subcategory': 'accessories',
        'keywords': ['cap', 'hat', 'beanie', 'scarf', 'belt', 'wallet', 'watch',
                     'sunglasses', 'jewelry', 'necklace', 'bracelet', 'ring', 'earring']
    },
    
    # Innerwear & Loungewear
    {
        'subcategory': 'innerwear',
        'keywords': ['bra', 'underwear', 'boxer', 'brief', 'trunk', 'lingerie',
                     'nightwear', 'pajama', 'loungewear', 'robe']
    },
    
    # Activewear (if not already categorized)
    {
        'subcategory': 'activewear',
        'keywords': ['tracksuit', 'track pant', 'sports bra', 'gym wear', 'yoga',
                     'legging', 'athletic', 'performance']
    }
]

def connect_db():
    """Connect to PostgreSQL database"""
    try:
        conn = psycopg2.connect(DATABASE_URL)
        return conn
    except Exception as e:
        print(f"❌ Database connection failed: {e}")
        return None

def categorize_product(product_name):
    """
    Categorize a product based on its name
    Returns the subcategory or 'other' if no match
    """
    product_lower = product_name.lower()
    
    for rule in SUBCATEGORY_RULES:
        for keyword in rule['keywords']:
            if keyword in product_lower:
                return rule['subcategory']
    
    return 'other'

def main():
    print("🚀 Starting Auto-Categorization Script...\n")
    
    conn = connect_db()
    if not conn:
        return
    
    cursor = conn.cursor()
    
    try:
        # Get all products with subcategory='other'
        print("📊 Fetching products with subcategory='other'...")
        cursor.execute("""
            SELECT id, product_name, subcategory 
            FROM products 
            WHERE subcategory = 'other' OR subcategory IS NULL
        """)
        
        products = cursor.fetchall()
        total_products = len(products)
        print(f"Found {total_products} products to categorize\n")
        
        if total_products == 0:
            print("✅ No products need categorization!")
            return
        
        # Categorize products
        updates = defaultdict(list)
        unchanged = 0
        
        for product_id, product_name, current_subcat in products:
            new_subcat = categorize_product(product_name)
            
            if new_subcat != 'other':
                updates[new_subcat].append((product_id, product_name))
            else:
                unchanged += 1
        
        # Show preview
        print("📋 Categorization Preview:")
        print("=" * 80)
        for subcat, items in sorted(updates.items()):
            print(f"\n{subcat.upper()} ({len(items)} products)")
            print("-" * 80)
            for _, name in items[:5]:  # Show first 5
                print(f"  • {name}")
            if len(items) > 5:
                print(f"  ... and {len(items) - 5} more")
        
        print(f"\n{'=' * 80}")
        print(f"📊 Summary:")
        print(f"  • Total products: {total_products}")
        print(f"  • Will be categorized: {sum(len(items) for items in updates.values())}")
        print(f"  • Remain as 'other': {unchanged}")
        print(f"{'=' * 80}\n")
        
        # Auto-apply updates without confirmation
        print("🔄 Applying updates automatically...")
        updated_count = 0
        
        for subcat, items in updates.items():
            product_ids = [str(item[0]) for item in items]
            
            # Update in batches to avoid issues
            batch_size = 100
            for i in range(0, len(product_ids), batch_size):
                batch = product_ids[i:i + batch_size]
                
                cursor.execute("""
                    UPDATE products 
                    SET subcategory = %s 
                    WHERE id::text = ANY(%s)
                """, (subcat, batch))
                
                updated_count += len(batch)
            
            print(f"  ✅ Updated {len(product_ids)} products to '{subcat}'")
        
        conn.commit()
        
        print(f"\n✅ Successfully categorized {updated_count} products!")
        print(f"📊 {unchanged} products remain as 'other' (no matching keywords)")
        
        # Show final statistics
        print("\n📈 Final Subcategory Distribution:")
        cursor.execute("""
            SELECT subcategory, COUNT(*) as count
            FROM products
            GROUP BY subcategory
            ORDER BY count DESC
        """)
        
        stats = cursor.fetchall()
        for subcat, count in stats:
            print(f"  {subcat}: {count}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        conn.rollback()
    
    finally:
        cursor.close()
        conn.close()
        print("\n✅ Done!")

if __name__ == "__main__":
    main()
