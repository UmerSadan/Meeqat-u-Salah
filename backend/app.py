import io
import os
import base64
import uuid
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use('Agg')  # Set non-GUI backend for matplotlib before importing pyplot
import matplotlib.pyplot as plt

# Import database helpers
from database import (
    init_db, get_all_mosques, get_mosque_by_id, create_mosque,
    register_admin, login_admin, update_prayer_timings, get_db_connection,
    get_mosques_managed_by_admin
)
from werkzeug.security import check_password_hash

app = Flask(__name__)
# Enable CORS for all domains, specifically to allow the React app (on another port) to communicate
CORS(app, resources={r"/api/*": {"origins": "*"}})

# In-memory session store (token -> admin_info)
# In production, this could be stored in Redis or using secure JWTs,
# but an in-memory store is highly reliable, robust, and zero-dependency for this app.
SESSIONS = {}

# Initialize database on startup
init_db()

# --- HELPER DECORATORS ---
def require_admin(f):
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({"error": "Unauthorized. Please login as admin."}), 401
        
        token = auth_header.split(' ')[1]
        if token not in SESSIONS:
            return jsonify({"error": "Invalid or expired session. Please login again."}), 401
            
        request.admin = SESSIONS[token]
        return f(*args, **kwargs)
    # Rename for Flask routing to avoid endpoint naming collision
    decorated_function.__name__ = f.__name__
    return decorated_function

# --- ANALYTICS HELPERS (using pandas & numpy) ---
def time_to_minutes(t_str):
    if not t_str:
        return np.nan
    try:
        parts = t_str.split(':')
        h = int(parts[0])
        m = int(parts[1])
        return h * 60 + m
    except Exception:
        return np.nan

def minutes_to_time(mins):
    if pd.isna(mins):
        return "N/A"
    total_mins = int(round(mins))
    h = (total_mins // 60) % 24
    m = total_mins % 60
    return f"{h:02d}:{m:02d}"

# --- API ENDPOINTS ---

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        "status": "healthy",
        "message": "Masjid Prayer Timings Backend is running.",
        "ip_address": request.remote_addr,
        "direct_hit": True
    })

# Get all mosques with search and statistics
@app.route('/api/mosques', methods=['GET'])
def list_mosques():
    search_query = request.args.get('search')
    mosques = get_all_mosques(search_query)
    return jsonify(mosques)

# Get specific mosque details
@app.route('/api/mosques/<int:mosque_id>', methods=['GET'])
def get_mosque(mosque_id):
    mosque = get_mosque_by_id(mosque_id)
    if not mosque:
        return jsonify({"error": "Mosque not found."}), 404
    return jsonify(mosque)

# Create a new mosque along with registering its admin (one-step registration)
@app.route('/api/mosques/register', methods=['POST'])
def register_new_mosque_and_admin():
    data = request.json or {}
    name = data.get('name', '').strip()
    address = data.get('address', '').strip()
    city = data.get('city', '').strip()
    country = data.get('country', 'Pakistan').strip()
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    
    # Custom initial timings (optional, else defaults apply)
    timings = data.get('timings', {})
    fajr = timings.get('fajr', '05:00')
    dhuhr = timings.get('dhuhr', '13:30')
    asr = timings.get('asr', '17:00')
    maghrib = timings.get('maghrib', '19:30')
    isha = timings.get('isha', '21:00')
    jummah = timings.get('jummah', '13:30')

    if not name or not address or not city or not username or not password:
        return jsonify({"error": "All fields (mosque name, address, city, admin username, and password) are required."}), 400

    # Check if admin already exists
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM admins WHERE username = ?", (username,))
    existing_admin = cursor.fetchone()
    conn.close()

    if existing_admin:
        # Verify password for the existing admin
        if not check_password_hash(existing_admin['password_hash'], password):
            return jsonify({"error": "Admin username already exists and password incorrect."}), 400
        
        # Step 1: Create the mosque
        mosque_id, error = create_mosque(name, address, city, country, fajr, dhuhr, asr, maghrib, isha, jummah)
        if error:
            return jsonify({"error": error}), 400

        # Step 2: Set manager_admin_id to the existing admin
        conn = get_db_connection()
        conn.execute("UPDATE mosques SET manager_admin_id = ? WHERE id = ?", (existing_admin['id'], mosque_id))
        conn.commit()
        conn.close()

        return jsonify({
            "success": True,
            "message": "Mosque registered successfully under your existing admin account!",
            "mosque_id": mosque_id,
            "admin_id": existing_admin['id']
        }), 201

    # Step 1: Create the mosque (new admin path)
    mosque_id, error = create_mosque(name, address, city, country, fajr, dhuhr, asr, maghrib, isha, jummah)
    if error:
        return jsonify({"error": error}), 400

    # Step 2: Register the admin for this brand new mosque
    admin_id, admin_error = register_admin(mosque_id, username, password)
    if admin_error:
        # Rollback mosque creation if admin registration fails (to preserve integrity)
        conn = get_db_connection()
        conn.execute("DELETE FROM mosques WHERE id = ?", (mosque_id,))
        conn.commit()
        conn.close()
        return jsonify({"error": admin_error}), 400

    return jsonify({
        "success": True,
        "message": "Mosque and Admin successfully registered!",
        "mosque_id": mosque_id,
        "admin_id": admin_id
    }), 201

# Register admin for an EXISTING mosque that currently does NOT have an admin (claiming a mosque)
@app.route('/api/mosques/<int:mosque_id>/register-admin', methods=['POST'])
def claim_mosque_admin(mosque_id):
    mosque = get_mosque_by_id(mosque_id)
    if not mosque:
        return jsonify({"error": "Mosque not found."}), 404
        
    if mosque.get('has_admin'):
        return jsonify({"error": "This mosque already has a registered admin. You cannot register another admin."}), 400

    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    admin_id, error = register_admin(mosque_id, username, password)
    if error:
        return jsonify({"error": error}), 400

    return jsonify({
        "success": True,
        "message": "Admin successfully registered for the mosque!",
        "mosque_id": mosque_id,
        "admin_id": admin_id
    }), 201

# Admin Login
@app.route('/api/admin/login', methods=['POST'])
def login():
    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    admin_info = login_admin(username, password)
    if not admin_info:
        return jsonify({"error": "Invalid username or password."}), 401

    # Generate a unique secure token
    token = str(uuid.uuid4())
    SESSIONS[token] = admin_info

    # Fetch corresponding mosque details
    mosque = get_mosque_by_id(admin_info['mosque_id'])

    return jsonify({
        "success": True,
        "token": token,
        "username": admin_info['username'],
        "mosque": mosque
    })

# Admin Logout
@app.route('/api/admin/logout', methods=['POST'])
@require_admin
def logout():
    auth_header = request.headers.get('Authorization')
    token = auth_header.split(' ')[1]
    SESSIONS.pop(token, None)
    return jsonify({"success": True, "message": "Successfully logged out."})

# Get details of the mosque owned by the logged-in admin
@app.route('/api/admin/my-mosque', methods=['GET'])
@require_admin
def get_my_mosque():
    mosque_id = request.admin['mosque_id']
    mosque = get_mosque_by_id(mosque_id)
    return jsonify(mosque)

# Get ALL mosques managed by this admin (primary + any they added)
@app.route('/api/admin/my-managed-mosques', methods=['GET'])
@require_admin
def get_my_managed_mosques():
    admin   = request.admin
    mosques = get_mosques_managed_by_admin(admin['id'], admin['mosque_id'])
    return jsonify(mosques)

# Update timings for the admin's mosque
@app.route('/api/admin/my-mosque/update', methods=['PUT', 'POST'])
@require_admin
def update_my_mosque_timings():
    mosque_id = request.admin['mosque_id']
    data = request.json or {}
    
    fajr = data.get('fajr', '').strip()
    dhuhr = data.get('dhuhr', '').strip()
    asr = data.get('asr', '').strip()
    maghrib = data.get('maghrib', '').strip()
    isha = data.get('isha', '').strip()
    jummah = data.get('jummah', '').strip()

    if not all([fajr, dhuhr, asr, maghrib, isha, jummah]):
        return jsonify({"error": "All prayer timings are required."}), 400

    # Simple timing format validation (HH:MM)
    for p_name, t_val in [('Fajr', fajr), ('Dhuhr', dhuhr), ('Asr', asr), ('Maghrib', maghrib), ('Isha', isha), ('Jummah', jummah)]:
        try:
            parts = t_val.split(':')
            if len(parts) != 2 or not (0 <= int(parts[0]) <= 23) or not (0 <= int(parts[1]) <= 59):
                raise ValueError
        except Exception:
            return jsonify({"error": f"Invalid time format for {p_name}. Expected HH:MM (24-hour format)."}), 400

    success, error = update_prayer_timings(mosque_id, fajr, dhuhr, asr, maghrib, isha, jummah)
    if not success:
        return jsonify({"error": error}), 500

    updated_mosque = get_mosque_by_id(mosque_id)
    return jsonify({
        "success": True,
        "message": "Prayer timings updated successfully!",
        "mosque": updated_mosque
    })

# Add a new mosque (admin-only, no new admin account required for the new mosque)
@app.route('/api/admin/add-mosque', methods=['POST'])
@require_admin
def admin_add_mosque():
    data = request.json or {}
    name    = data.get('name', '').strip()
    address = data.get('address', '').strip()
    city    = data.get('city', '').strip()
    country = data.get('country', 'Pakistan').strip()
    timings = data.get('timings', {})

    fajr    = timings.get('fajr',    '05:00')
    dhuhr   = timings.get('dhuhr',   '13:30')
    asr     = timings.get('asr',     '17:00')
    maghrib = timings.get('maghrib', '19:30')
    isha    = timings.get('isha',    '21:00')
    jummah  = timings.get('jummah',  '13:30')

    if not name or not address or not city:
        return jsonify({"error": "Mosque name, address, and city are all required."}), 400

    # Time format validation (HH:MM) for all provided timings
    for label, val in [('Fajr', fajr), ('Dhuhr', dhuhr), ('Asr', asr),
                       ('Maghrib', maghrib), ('Isha', isha), ('Jummah', jummah)]:
        try:
            parts = val.split(':')
            if len(parts) != 2 or not (0 <= int(parts[0]) <= 23) or not (0 <= int(parts[1]) <= 59):
                raise ValueError
        except Exception:
            return jsonify({"error": f"Invalid time format for {label}. Use HH:MM (24-hour)."}), 400

    mosque_id, error = create_mosque(name, address, city, country, fajr, dhuhr, asr, maghrib, isha, jummah)
    if error:
        return jsonify({"error": error}), 400

    # Stamp the creating admin's id so this mosque shows as "Admin Verified"
    conn = get_db_connection()
    conn.execute("UPDATE mosques SET manager_admin_id = ? WHERE id = ?",
                 (request.admin['id'], mosque_id))
    conn.commit()
    conn.close()

    new_mosque = get_mosque_by_id(mosque_id)
    return jsonify({
        "success": True,
        "message": f"Mosque '{name}' added to the directory successfully!",
        "mosque": new_mosque
    }), 201

# --- DATA SCIENCE & ANALYTICS ENDPOINTS (Using pandas, numpy, and matplotlib) ---

@app.route('/api/analytics', methods=['GET'])
def get_analytics():
    # 1. Fetch all mosque data
    mosques = get_all_mosques()
    if not mosques:
        return jsonify({
            "total_mosques": 0,
            "cities_represented": 0,
            "average_timings": {},
            "city_distribution": {}
        })

    # Convert to Pandas DataFrame
    df = pd.DataFrame(mosques)

    # 2. General counts
    total_mosques = len(df)
    cities_represented = int(df['city'].nunique())
    
    # Calculate how many mosques have registered admins
    admins_count = int(df['has_admin'].sum())

    # 3. Compute Averages using pandas and numpy
    prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jummah']
    avg_timings = {}
    
    for p in prayers:
        # Convert times to minutes from midnight using pandas and numpy
        minutes_series = df[p].apply(time_to_minutes)
        # Compute mean using numpy, ignoring NaNs
        mean_mins = np.nanmean(minutes_series)
        # Convert back to readable time format
        avg_timings[p] = minutes_to_time(mean_mins)

    # 4. Distribution of mosques by city
    city_counts = df['city'].value_counts()
    city_distribution = {city: int(count) for city, count in city_counts.items()}

    return jsonify({
        "total_mosques": total_mosques,
        "total_admins": admins_count,
        "cities_represented": cities_represented,
        "average_timings": avg_timings,
        "city_distribution": city_distribution
    })

@app.route('/api/analytics/plot', methods=['GET'])
def get_analytics_plot():
    mosques = get_all_mosques()
    if not mosques:
        # Return an empty transparent image if no data
        return jsonify({"plot_url": ""})

    # Use Pandas to load mosques
    df = pd.DataFrame(mosques)
    prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
    
    # Create minutes columns for plotting
    for p in prayers:
        df[p + '_mins'] = df[p].apply(time_to_minutes)

    # Create the Matplotlib plot
    fig, ax = plt.subplots(figsize=(10, 5))
    
    # Customize style
    fig.patch.set_facecolor('#ffffff')
    ax.set_facecolor('#fdfefe')
    
    x = np.arange(len(df))
    width = 0.15
    colors = ['#1abc9c', '#3498db', '#9b59b6', '#e67e22', '#c0392b']
    
    for i, p in enumerate(prayers):
        ax.bar(x + i*width, df[p + '_mins'], width, label=p.capitalize(), color=colors[i], edgecolor='black', linewidth=0.5)

    ax.set_xlabel('Mosque Name', fontweight='bold', fontsize=11, color='#2c3e50')
    ax.set_ylabel('Time of Day (24-Hour Format)', fontweight='bold', fontsize=11, color='#2c3e50')
    ax.set_title('Comparison of Prayer Timings Across Registered Mosques', fontweight='bold', fontsize=13, pad=15, color='#2c3e50')
    
    ax.set_xticks(x + width * 2)
    ax.set_xticklabels(df['name'], rotation=10, ha='right', fontsize=9, color='#34495e')
    
    # Format Y-axis ticks to represent actual times
    y_ticks = [180, 360, 540, 720, 900, 1080, 1260, 1380] # intervals of time
    y_labels = [minutes_to_time(t) for t in y_ticks]
    ax.set_yticks(y_ticks)
    ax.set_yticklabels(y_labels, fontsize=9, color='#34495e')
    
    ax.grid(True, which='both', linestyle='--', linewidth=0.5, color='#e2e8f0', zorder=0)
    ax.set_axisbelow(True)
    
    ax.legend(title="Prayers", loc='upper left', bbox_to_anchor=(1, 1), frameon=True, facecolor='white', edgecolor='#cbd5e1')
    
    plt.tight_layout()

    # Save to buffer and convert to base64
    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=180, bbox_inches='tight')
    buf.seek(0)
    img_base64 = base64.b64encode(buf.getvalue()).decode('utf-8')
    plt.close(fig)

    return jsonify({
        "plot_image": f"data:image/png;base64,{img_base64}"
    })

if __name__ == '__main__':
    # Run the server on all interfaces (0.0.0.0) so it's accessible directly via IP
    app.run(host='0.0.0.0', port=5000, debug=True)
