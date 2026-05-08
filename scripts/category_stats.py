#!/usr/bin/env python3
"""
Quick Category Stats - Shows product distribution across categories
"""

import psycopg2
import getpass
import os

# Database connection
current_user = getpass.getuser()
DATABASE_URL = os.getenv('DATABASE_URL', f'postgresql://{current_user}@localhost:5432/fashion_discovery')

def main():
    try:
        conn = psycopg2.connect(DATABASE_URL)
        cursor = conn.cursor()
        
        # Get subcategory distribution
        cursor.execute("""
            SELECT subcategory, COUNT(*) as count
            FROM products
            GROUP BY subcategory
            ORDER BY count DESC
        """)
        
        subcats = cursor.fetchall()
        total = sum(count for _, count in subcats)
        
        print("\n" + "="*80)
        print("📊 PRODUCT CATEGORY DISTRIBUTION")
        print("="*80)
        print(f"\n{'Subcategory':<20} {'Count':>10} {'Percentage':>12}")
        print("-"*80)
        
        for subcat, count in subcats:
            percentage = (count / total * 100)
            print(f"{subcat:<20} {count:>10,} {percentage:>11.1f}%")
        
        print("-"*80)
        print(f"{'TOTAL':<20} {total:>10,} {100.0:>11.1f}%")
        print("="*80)
        
        # Show categorized vs uncategorized
        categorized = total - dict(subcats).get('other', 0)
        uncategorized = dict(subcats).get('other', 0)
        
        print(f"\n✅ Categorized: {categorized:,} products ({categorized/total*100:.1f}%)")
        print(f"⚠️  Uncategorized: {uncategorized:,} products ({uncategorized/total*100:.1f}%)")
        print(f"\n📦 Total Subcategories: {len(subcats)}")
        print()
        
        cursor.close()
        conn.close()
        
    except Exception as e:
        print(f"❌ Error: {e}")

if __name__ == "__main__":
    main()
