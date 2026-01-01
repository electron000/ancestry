"""
Add database indexes for better query performance
Run this script to add indexes to the existing database
"""

import sqlite3
import os

db_path = "ancestry.db"

if not os.path.exists(db_path):
    print(f"Database {db_path} does not exist.")
    exit(1)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    print("Adding indexes to improve query performance...")
    
    # Index on parent_id for faster child lookups
    try:
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_persons_parent_id ON persons(parent_id)")
        print("✓ Added index on parent_id")
    except Exception as e:
        print(f"  Note: {e}")
    
    # Index on genealogy_id for faster genealogy queries
    try:
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_persons_genealogy_id ON persons(genealogy_id)")
        print("✓ Added index on genealogy_id")
    except Exception as e:
        print(f"  Note: {e}")
    
    # Composite index for common queries (genealogy + parent)
    try:
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_persons_genealogy_parent ON persons(genealogy_id, parent_id)")
        print("✓ Added composite index on genealogy_id + parent_id")
    except Exception as e:
        print(f"  Note: {e}")
    
    # Index on name for search operations
    try:
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_persons_name ON persons(name)")
        print("✓ Added index on name")
    except Exception as e:
        print(f"  Note: {e}")
    
    # Index on genealogies name for faster lookups
    try:
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_genealogies_name ON genealogies(name)")
        print("✓ Added index on genealogies.name")
    except Exception as e:
        print(f"  Note: {e}")
    
    conn.commit()
    print("\n✓ All indexes added successfully!")
    
    # Show current indexes
    cursor.execute("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%'")
    indexes = cursor.fetchall()
    print(f"\nCurrent indexes: {[idx[0] for idx in indexes]}")
    
except Exception as e:
    conn.rollback()
    print(f"Error: {e}")
    raise
finally:
    conn.close()

