import sqlite3
import os

db_path = "ancestry.db"

if not os.path.exists(db_path):
    print(f"Database {db_path} does not exist. It will be created on first run.")
    exit(0)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    # Check if genealogy_id column exists
    cursor.execute("PRAGMA table_info(persons)")
    columns = [row[1] for row in cursor.fetchall()]
    
    if 'genealogy_id' not in columns:
        print("Adding genealogy_id column to persons table...")
        cursor.execute("ALTER TABLE persons ADD COLUMN genealogy_id INTEGER")
        print("✓ Added genealogy_id column")
    else:
        print("✓ genealogy_id column already exists")
    
    # Check if genealogies table exists
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='genealogies'")
    if not cursor.fetchone():
        print("Creating genealogies table...")
        cursor.execute("""
            CREATE TABLE genealogies (
                id INTEGER PRIMARY KEY,
                name VARCHAR NOT NULL,
                description TEXT,
                created_at DATETIME,
                updated_at DATETIME
            )
        """)
        print("✓ Created genealogies table")
    else:
        print("✓ genealogies table already exists")
    
    conn.commit()
    print("\nDatabase migration completed successfully!")
    
    # Verify
    cursor.execute("PRAGMA table_info(persons)")
    columns = [row[1] for row in cursor.fetchall()]
    print(f"\nPersons table columns: {', '.join(columns)}")
    
except Exception as e:
    conn.rollback()
    print(f"Error: {e}")
    raise
finally:
    conn.close()

