import sqlite3
import os
from werkzeug.security import generate_password_hash, check_password_hash

DB_PATH = os.path.join(os.path.dirname(__file__), 'masjid.db')

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Create Mosques Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS mosques (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        address TEXT NOT NULL,
        city TEXT NOT NULL,
        country TEXT DEFAULT 'Pakistan',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    
    # 2. Create Prayer Timings Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS prayer_timings (
        mosque_id INTEGER PRIMARY KEY,
        fajr TEXT NOT NULL,
        dhuhr TEXT NOT NULL,
        asr TEXT NOT NULL,
        maghrib TEXT NOT NULL,
        isha TEXT NOT NULL,
        jummah TEXT NOT NULL,
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (mosque_id) REFERENCES mosques (id) ON DELETE CASCADE
    )
    ''')
    
    # 3. Create Admins Table
    # mosque_id has a UNIQUE constraint to ensure exactly one admin per mosque
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mosque_id INTEGER UNIQUE NOT NULL,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (mosque_id) REFERENCES mosques (id) ON DELETE CASCADE
    )
    ''')
    
    # Check if there are already mosques. If not, seed some default ones.
    cursor.execute("SELECT COUNT(*) as count FROM mosques")
    if cursor.fetchone()['count'] == 0:
        print("Seeding initial mosques...")
        # Seed 1: Faisal Mosque in Islamabad
        cursor.execute(
            "INSERT INTO mosques (name, address, city, country) VALUES (?, ?, ?, ?)",
            ("Faisal Mosque", "Shah Faisal Ave, E-8", "Islamabad", "Pakistan")
        )
        m1_id = cursor.lastrowid
        cursor.execute(
            "INSERT INTO prayer_timings (mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (m1_id, "04:30", "13:30", "17:15", "19:10", "20:45", "13:30")
        )
        # Create an admin for Faisal Mosque
        admin1_pwd = generate_password_hash("faisal123")
        cursor.execute(
            "INSERT INTO admins (mosque_id, username, password_hash) VALUES (?, ?, ?)",
            (m1_id, "faisal_admin", admin1_pwd)
        )
        
        # Seed 2: East London Mosque in London
        cursor.execute(
            "INSERT INTO mosques (name, address, city, country) VALUES (?, ?, ?, ?)",
            ("East London Mosque", "82-92 Whitechapel Rd", "London", "United Kingdom")
        )
        m2_id = cursor.lastrowid
        cursor.execute(
            "INSERT INTO prayer_timings (mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (m2_id, "03:45", "13:15", "18:00", "21:20", "22:45", "13:30")
        )
        # Create an admin for East London Mosque
        admin2_pwd = generate_password_hash("london123")
        cursor.execute(
            "INSERT INTO admins (mosque_id, username, password_hash) VALUES (?, ?, ?)",
            (m2_id, "london_admin", admin2_pwd)
        )
 
        # Seed 3: Islamic Center of New York in NYC
        cursor.execute(
            "INSERT INTO mosques (name, address, city, country) VALUES (?, ?, ?, ?)",
            ("Islamic Center of New York", "1711 3rd Ave", "New York", "United States")
        )
        m3_id = cursor.lastrowid
        cursor.execute(
            "INSERT INTO prayer_timings (mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (m3_id, "04:15", "13:00", "17:00", "20:30", "22:00", "13:15")
        )
        # Create an admin for Islamic Center of New York
        admin3_pwd = generate_password_hash("nyc123")
        cursor.execute(
            "INSERT INTO admins (mosque_id, username, password_hash) VALUES (?, ?, ?)",
            (m3_id, "nyc_admin", admin3_pwd)
        )
 
        # Seed 4: Al-Azhar Mosque in Cairo (Without admin to allow admin-claiming demonstration!)
        cursor.execute(
            "INSERT INTO mosques (name, address, city, country) VALUES (?, ?, ?, ?)",
            ("Al-Azhar Mosque", "El-Darb El-Ahmar", "Cairo", "Egypt")
        )
        m4_id = cursor.lastrowid
        cursor.execute(
            "INSERT INTO prayer_timings (mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (m4_id, "03:30", "12:00", "15:30", "18:45", "20:15", "12:30")
        )
 
    # Migration: add manager_admin_id column if it doesn't exist yet
    try:
        cursor.execute("ALTER TABLE mosques ADD COLUMN manager_admin_id INTEGER DEFAULT NULL")
        conn.commit()
    except Exception:
        pass  # Column already exists
 
    # Migration: add country column if it doesn't exist yet
    try:
        cursor.execute("ALTER TABLE mosques ADD COLUMN country TEXT DEFAULT 'Pakistan'")
        conn.commit()
    except Exception:
        pass  # Column already exists
 
    conn.commit()
    conn.close()
    print("Database initialized successfully.")

# Mosque Helpers
def get_all_mosques(search_query=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if search_query:
        q = f"%{search_query}%"
        cursor.execute('''
            SELECT m.*, p.fajr, p.dhuhr, p.asr, p.maghrib, p.isha, p.jummah, p.last_updated,
            (CASE WHEN a.id IS NOT NULL OR m.manager_admin_id IS NOT NULL THEN 1 ELSE 0 END) as has_admin
            FROM mosques m
            LEFT JOIN prayer_timings p ON m.id = p.mosque_id
            LEFT JOIN admins a ON m.id = a.mosque_id
            WHERE m.name LIKE ? OR m.city LIKE ? OR m.address LIKE ?
        ''', (q, q, q))
    else:
        cursor.execute('''
            SELECT m.*, p.fajr, p.dhuhr, p.asr, p.maghrib, p.isha, p.jummah, p.last_updated,
            (CASE WHEN a.id IS NOT NULL OR m.manager_admin_id IS NOT NULL THEN 1 ELSE 0 END) as has_admin
            FROM mosques m
            LEFT JOIN prayer_timings p ON m.id = p.mosque_id
            LEFT JOIN admins a ON m.id = a.mosque_id
        ''')
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def get_mosque_by_id(mosque_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT m.*, p.fajr, p.dhuhr, p.asr, p.maghrib, p.isha, p.jummah, p.last_updated,
        (CASE WHEN a.id IS NOT NULL OR m.manager_admin_id IS NOT NULL THEN 1 ELSE 0 END) as has_admin
        FROM mosques m
        LEFT JOIN prayer_timings p ON m.id = p.mosque_id
        LEFT JOIN admins a ON m.id = a.mosque_id
        WHERE m.id = ?
    ''', (mosque_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_mosques_managed_by_admin(admin_id, primary_mosque_id):
    """Returns all mosques this admin manages: their primary mosque + any they added."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT m.*, p.fajr, p.dhuhr, p.asr, p.maghrib, p.isha, p.jummah, p.last_updated,
        (CASE WHEN a.id IS NOT NULL OR m.manager_admin_id IS NOT NULL THEN 1 ELSE 0 END) as has_admin
        FROM mosques m
        LEFT JOIN prayer_timings p ON m.id = p.mosque_id
        LEFT JOIN admins a ON m.id = a.mosque_id
        WHERE m.id = ? OR m.manager_admin_id = ?
        ORDER BY m.id
    ''', (primary_mosque_id, admin_id))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def create_mosque(name, address, city, country="Pakistan", fajr="05:00", dhuhr="13:30", asr="17:00", maghrib="19:30", isha="21:00", jummah="13:30"):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Check if identical name + city exists
        cursor.execute("SELECT id FROM mosques WHERE name = ? AND city = ?", (name, city))
        if cursor.fetchone():
            return None, "A mosque with this name already exists in this city."
            
        cursor.execute(
            "INSERT INTO mosques (name, address, city, country) VALUES (?, ?, ?, ?)",
            (name, address, city, country)
        )
        mosque_id = cursor.lastrowid
        
        cursor.execute(
            "INSERT INTO prayer_timings (mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah)
        )
        conn.commit()
        return mosque_id, None
    except Exception as e:
        conn.rollback()
        return None, str(e)
    finally:
        conn.close()

# Admin Helpers
def register_admin(mosque_id, username, password):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Check if mosque already has an admin
        cursor.execute("SELECT id FROM admins WHERE mosque_id = ?", (mosque_id,))
        if cursor.fetchone():
            return None, "This mosque is already registered and has an admin. Another admin cannot be created for it."
            
        # Check if username is taken
        cursor.execute("SELECT id FROM admins WHERE username = ?", (username,))
        if cursor.fetchone():
            return None, "Username is already taken."
            
        hashed_pwd = generate_password_hash(password)
        cursor.execute(
            "INSERT INTO admins (mosque_id, username, password_hash) VALUES (?, ?, ?)",
            (mosque_id, username, hashed_pwd)
        )
        admin_id = cursor.lastrowid
        conn.commit()
        return admin_id, None
    except Exception as e:
        conn.rollback()
        return None, str(e)
    finally:
        conn.close()

def login_admin(username, password):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM admins WHERE username = ?", (username,))
    row = cursor.fetchone()
    conn.close()
    
    if row and check_password_hash(row['password_hash'], password):
        return {
            "id": row['id'],
            "mosque_id": row['mosque_id'],
            "username": row['username']
        }
    return None

def update_prayer_timings(mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute('''
            UPDATE prayer_timings
            SET fajr = ?, dhuhr = ?, asr = ?, maghrib = ?, isha = ?, jummah = ?, last_updated = CURRENT_TIMESTAMP
            WHERE mosque_id = ?
        ''', (fajr, dhuhr, asr, maghrib, isha, jummah, mosque_id))
        conn.commit()
        return True, None
    except Exception as e:
        conn.rollback()
        return False, str(e)
    finally:
        conn.close()

if __name__ == '__main__':
    init_db()
