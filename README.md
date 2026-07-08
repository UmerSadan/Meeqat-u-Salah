# 🕌 Meeqat-Us-Salah (Global Pray Time)

> A premium, immersive full-stack portal for tracking, registering, and synchronizing global congregation and prayer timings in real time.

---

## 🌟 Overview

**Meeqat-Us-Salah** (meaning *Times of Prayer*) is a high-fidelity platform designed to connect local communities with their local masajids. It consists of an interactive, reactive React frontend and a robust Python-based Flask backend. 

The application offers a public directory, real-time data-driven analytics on mosque distributions, interactive visualization plots, and a dynamic "Prayer Atmosphere" screen that alters its colors and layout to match the active prayer time (Fajr, Dhuhr, Asr, Maghrib, or Isha).

---

## 🚀 Key Features

*   **🌅 Dynamic Prayer Atmosphere:** Real-time, full-screen color gradients and interactive environmental rendering synced to the current prayer (Fajr, Dhuhr/Asr, Maghrib, Isha, and Night).
*   **🔒 Secure Admin Control Panel:** Allows masjid administrators to claim existing mosques, register new ones, manage multiple listings, and update timings securely.
*   **🔍 Fuzzy Search & Filtering:** Filter masajids by name, country, city, or address instantly.
*   **📱 Modern 3D Scroll Mechanics:** Sleek, modern UX featuring smooth 3D curved scroll transformations for mosque directory cards.

---

## 🛠️ Technology Stack

### Frontend
*   **Framework:** React 18 (TypeScript)
*   **Build Tool:** Vite
*   **Styling:** CSS3 (Premium glassmorphism, responsive grids, custom scroll animations)

### Backend
*   **Framework:** Flask (Python)
*   **Database:** SQLite3
*   **Data Analysis:** Pandas, NumPy
*   **Visualization:** Matplotlib
*   **Security:** In-memory session tracking & hashed credentials

---

## ⚙️ Installation & Setup

### Prerequisites
*   Node.js (v18+) & npm
*   Python (3.9+)

### 1. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Start the Vite dev server:
   ```bash
   npm run dev
   ```
   The frontend will be running on `http://localhost:5173` (or the next available port).

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install required packages:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the Flask server:
   ```bash
   python app.py
   ```
   The backend will be running on `http://localhost:5000` (and is accessible to other devices on the same local network).

---

## 📡 API Reference

### Admin & Registration Endpoints
*   - Create a new mosque and register its first administrator.
*   - Claim admin rights for an existing, unmanaged mosque.
*   - Sign in as a registered administrator to obtain a session token.
*   - Invalidate the active session token.
*   - Retrieve details of the primary mosque managed by the logged-in admin.
*   - List all mosques managed by the logged-in admin.
*   - Update prayer and congregation timings for the admin's mosque.
*   - Add additional mosque under the admin's management.

---

