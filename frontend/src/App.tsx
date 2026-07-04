import React, { useState, useEffect } from 'react';
import './App.css';
import './PrayerAtmosphere.css';
import { PrayerAtmosphere, UserBar, EmbeddedAtmosphere } from './PrayerAtmosphere';

// Dynamic API Base URL to allow direct IP hit across local network automatically
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:5000/api'
  : `http://${window.location.hostname}:5000/api`;

interface PrayerTimings {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah: string;
  last_updated: string;
}

interface Mosque extends PrayerTimings {
  id: number;
  name: string;
  address: string;
  city: string;
  country?: string;
  has_admin: number;
}

interface Analytics {
  total_mosques: number;
  total_admins: number;
  cities_represented: number;
  average_timings: { [key: string]: string };
  city_distribution: { [key: string]: number };
}

export default function App() {
  // Navigation & Portal states
  const [portal, setPortal] = useState<'choice' | 'user' | 'admin'>('choice');
  const [adminTab, setAdminTab] = useState<'login' | 'register' | 'claim'>('login');
  const [showMenu, setShowMenu] = useState(false);

  // Data states
  const [mosques, setMosques] = useState<Mosque[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [plotImage, setPlotImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPlot, setShowPlot] = useState(false);

  // Atmosphere viewer state
  const [atmosphereOpen, setAtmosphereOpen] = useState(false);
  const [atmosphereMosque, setAtmosphereMosque] = useState<Mosque | null>(null);

  // Default selected mosque state for user view
  const [defaultMosqueId, setDefaultMosqueId] = useState<number | null>(() => {
    const id = localStorage.getItem('defaultMosqueId');
    return id ? Number(id) : null;
  });

  // Collapsed countries tracking state
  const [collapsedCountries, setCollapsedCountries] = useState<{ [country: string]: boolean }>({});

  // Auth states
  const [token, setToken] = useState<string | null>(localStorage.getItem('adminToken'));
  const [adminUser, setAdminUser] = useState<string | null>(localStorage.getItem('adminUser'));
  const [myMosque, setMyMosque] = useState<Mosque | null>(null);
  const [myManagedMosques, setMyManagedMosques] = useState<Mosque[]>([]);

  // Forms state
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [regForm, setRegForm] = useState({
    name: '', address: '', city: '', country: 'Pakistan', username: '', password: '',
    fajr: '05:00', dhuhr: '13:30', asr: '17:00', maghrib: '19:30', isha: '21:00', jummah: '13:30'
  });
  const [claimForm, setClaimForm] = useState({ mosqueId: '', username: '', password: '' });
  const [editForm, setEditForm] = useState<PrayerTimings>({
    fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '', jummah: '', last_updated: ''
  });
  const [addMosqueForm, setAddMosqueForm] = useState({
    name: '', address: '', city: '', country: 'Pakistan',
    fajr: '05:00', dhuhr: '13:30', asr: '17:00', maghrib: '19:30', isha: '21:00', jummah: '13:30'
  });
  const [showAddMosque, setShowAddMosque] = useState(false);

  // Active default mosque timings
  const selectedDefaultMosque = mosques.find(m => Number(m.id) === Number(defaultMosqueId)) || mosques[0] || null;

  // Alert Notification
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Auto-clear alert after 5 seconds
  useEffect(() => {
    if (alert) {
      const timer = setTimeout(() => setAlert(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [alert]);

  // Fetch initial data for user view
  useEffect(() => {
    if (portal === 'user' || portal === 'choice') {
      fetchMosques();
      fetchAnalytics();
    }
  }, [portal]);

  // Fetch admin's mosque details if logged in
  useEffect(() => {
    if (token) {
      fetchMyMosque();
      fetchMyManagedMosques();
    } else {
      setMyMosque(null);
      setMyManagedMosques([]);
    }
  }, [token]);

  // Handle auto-login detection
  useEffect(() => {
    if (token && portal === 'admin') {
      fetchMyMosque();
    }
  }, [portal, token]);

  // Close atmosphere overlay whenever the user leaves the user portal
  useEffect(() => {
    if (portal !== 'user') {
      setAtmosphereOpen(false);
      setAtmosphereMosque(null);
    }
  }, [portal]);

  // Intersection Observer for scroll-reveal animations
  useEffect(() => {
    let observerRef: IntersectionObserver | null = null;

    const initObserver = () => {
      observerRef = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
            }
          });
        },
        { threshold: 0.05, rootMargin: '0px 0px -40px 0px' }
      );

      const elements = document.querySelectorAll('.reveal-on-scroll:not(.is-visible)');
      elements.forEach((el) => observerRef!.observe(el));
    };

    // Use rAF to ensure the DOM has painted before querying
    const rafId = requestAnimationFrame(initObserver);

    return () => {
      cancelAnimationFrame(rafId);
      if (observerRef) observerRef.disconnect();
    };
  }, [portal, token, adminTab, mosques, searchQuery, showPlot, collapsedCountries, showAddMosque, myMosque, myManagedMosques]);

  // Faux-Dimensional Scrolling 3D Effect
  useEffect(() => {
    const handleScroll = () => {
      // Apply 3D scroll effect ONLY to user portal mosque cards and portal selection cards.
      // Avoid applying to admin forms or dashboard blocks to prevent slanted input/distortion.
      const items = document.querySelectorAll('.portal-card, .mosque-card');
      const viewportHeight = window.innerHeight;

      items.forEach((item) => {
        const rect = (item as HTMLElement).getBoundingClientRect();
        const elementCenter = rect.top + rect.height / 2;
        const distanceFromCenter = elementCenter - viewportHeight / 2;

        // Calculate tilt based on scroll position in the viewport
        const maxDistance = viewportHeight / 2 + 100;
        let percentage = distanceFromCenter / maxDistance;
        percentage = Math.max(-1, Math.min(1, percentage)); // Clamp nicely

        // Cylindrical scroll tunnel effect
        const rotateX = percentage * -28; // Curved towards the viewport center
        const translateZ = Math.abs(percentage) * -120; // Pushed back for depth curve
        // Horizontal parallax
        const rotateY = ((rect.left + rect.width / 2) - window.innerWidth / 2) / window.innerWidth * -10;
        const scale = 1 - Math.abs(percentage) * 0.12; // Scale down at top/bottom edges
        const opacity = 1 - Math.abs(percentage) * 0.22; // Soft fade out at extremes

        (item as HTMLElement).style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(${translateZ}px) scale(${scale})`;
        (item as HTMLElement).style.opacity = `${opacity}`;
        (item as HTMLElement).style.transition = 'transform 0.08s ease-out, opacity 0.1s ease-out';
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);

    // Initial compute
    const timer = setTimeout(handleScroll, 150);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [portal, mosques]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
  };

  const fetchMosques = async (search = '') => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/mosques?search=${encodeURIComponent(search)}`);
      if (res.ok) {
        const data = await res.json();
        setMosques(data);
        // Initialize default mosque selection if not set
        if (data.length > 0 && !localStorage.getItem('defaultMosqueId')) {
          localStorage.setItem('defaultMosqueId', String(data[0].id));
          setDefaultMosqueId(data[0].id);
        }
      } else {
        showNotification('error', 'Failed to fetch mosques.');
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the backend server.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`${API_BASE}/analytics`);
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }

      const plotRes = await fetch(`${API_BASE}/analytics/plot`);
      if (plotRes.ok) {
        const plotData = await plotRes.json();
        setPlotImage(plotData.plot_image);
      }
    } catch (err) {
      console.error('Error fetching analytics:', err);
    }
  };

  const fetchMyMosque = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/admin/my-mosque`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyMosque(data);
        setEditForm({
          fajr: data.fajr,
          dhuhr: data.dhuhr,
          asr: data.asr,
          maghrib: data.maghrib,
          isha: data.isha,
          jummah: data.jummah,
          last_updated: data.last_updated
        });
      } else {
        handleLogout();
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the admin portal.');
    }
  };

  const fetchMyManagedMosques = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/admin/my-managed-mosques`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyManagedMosques(data);
      }
    } catch (err) { /* silent */ }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    fetchMosques(val);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginForm.username || !loginForm.password) {
      showNotification('error', 'Please fill in all fields.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm)
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('adminToken', data.token);
        localStorage.setItem('adminUser', data.username);
        setToken(data.token);
        setAdminUser(data.username);
        showNotification('success', `Welcome back, admin ${data.username}!`);
        setLoginForm({ username: '', password: '' });
      } else {
        showNotification('error', data.error || 'Login failed.');
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the backend server.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { name, address, city, country, username, password } = regForm;
    if (!name || !address || !city || !country || !username || !password) {
      showNotification('error', 'All fields are required.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/mosques/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, address, city, country, username, password,
          timings: {
            fajr: regForm.fajr,
            dhuhr: regForm.dhuhr,
            asr: regForm.asr,
            maghrib: regForm.maghrib,
            isha: regForm.isha,
            jummah: regForm.jummah
          }
        })
      });
      const data = await res.json();
      if (res.ok) {
        showNotification('success', data.message || 'Mosque and Admin registered successfully!');
        setAdminTab('login');
        setRegForm({
          name: '', address: '', city: '', country: 'Pakistan', username: '', password: '',
          fajr: '05:00', dhuhr: '13:30', asr: '17:00', maghrib: '19:30', isha: '21:00', jummah: '13:30'
        });
      } else {
        showNotification('error', data.error || 'Registration failed.');
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the backend server.');
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { mosqueId, username, password } = claimForm;
    if (!mosqueId || !username || !password) {
      showNotification('error', 'All fields are required.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/mosques/${mosqueId}/register-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (res.ok) {
        showNotification('success', 'Mosque admin claimed successfully! Please login.');
        setAdminTab('login');
        setClaimForm({ mosqueId: '', username: '', password: '' });
      } else {
        showNotification('error', data.error || 'Claiming mosque admin failed.');
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the backend server.');
    }
  };

  const handleUpdateTimings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/admin/my-mosque/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(editForm)
      });
      const data = await res.json();
      if (res.ok) {
        showNotification('success', 'Prayer timings updated successfully!');
        setMyMosque(data.mosque);
      } else {
        showNotification('error', data.error || 'Failed to update timings.');
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the backend server.');
    }
  };

  const handleAddMosqueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const { name, address, city, country, fajr, dhuhr, asr, maghrib, isha, jummah } = addMosqueForm;
    if (!name || !address || !city || !country) {
      showNotification('error', 'Mosque name, address, city, and country are required.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/admin/add-mosque`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name, address, city, country, timings: { fajr, dhuhr, asr, maghrib, isha, jummah } })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification('success', data.message);
        setAddMosqueForm({ name: '', address: '', city: '', country: 'Pakistan', fajr: '05:00', dhuhr: '13:30', asr: '17:00', maghrib: '19:30', isha: '21:00', jummah: '13:30' });
        setShowAddMosque(false);
        fetchMosques();
        fetchAnalytics();
        fetchMyManagedMosques();
      } else {
        showNotification('error', data.error || 'Failed to add mosque.');
      }
    } catch (err) {
      showNotification('error', 'Error connecting to the backend server.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    setToken(null);
    setAdminUser(null);
    setMyMosque(null);
    showNotification('success', 'Successfully logged out.');
  };

  const formatLastUpdated = (ts: string) => {
    if (!ts) return '';
    try {
      const date = new Date(ts + ' UTC');
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + date.toLocaleDateString();
    } catch (e) {
      return ts;
    }
  };

  const handleLogoClick = () => {
    if (portal === 'user') {
      setSearchQuery('');
      fetchMosques();
      fetchAnalytics();
    } else if (portal === 'admin') {
      if (token) {
        fetchMyMosque();
        fetchMyManagedMosques();
        fetchAnalytics();
      } else {
        setAdminTab('login');
      }
    } else {
      setPortal('choice');
    }
  };

  return (
    <div className={`app-container ${portal === 'user' ? 'portal-user-active' : ''}`}>
      {portal === 'user' && <EmbeddedAtmosphere timings={selectedDefaultMosque} />}
      {/* Alert Banner */}
      {alert && (
        <div className={`alert-banner ${alert.type}`}>
          <div className="alert-content">
            <span className="alert-icon">{alert.type === 'success' ? '✓' : '⚠'}</span>
            <span>{alert.message}</span>
          </div>
        </div>
      )}

      {/* Main Header */}
      <header className="main-header">
        <div className="header-inner">
          <div className="logo-group" onClick={handleLogoClick} style={{ cursor: 'pointer' }}>
            <div className="logo-animated-container">
              <span className="logo-inner-icon">🕌</span>
            </div>
            <div>
              <h1>Global Pray Time</h1>
              <p className="subtitle">Premium Masjid Timings & Directory Portal</p>
            </div>
          </div>

          {/* Right Header Navigation/Actions Container */}
          <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {/* Header search bar (only in public user view) */}
            {portal === 'user' && (
              <div className="header-search-container">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search name or city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="header-search-input"
                />
              </div>
            )}

            {/* Header 'Add Mosque' button (only in admin panel when logged in) */}
            {portal === 'admin' && token && (
              <button
                onClick={() => {
                  setShowAddMosque(true);
                  setTimeout(() => {
                    const el = document.querySelector('.add-mosque-panel');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className="btn btn-primary btn-header-add"
                style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
              >
                ➕ Add Mosque
              </button>
            )}

            {/* Hamburger menu for portal selection when on choice screen */}
            {portal === 'choice' && (
              <div className="hamburger-menu-container">
                <button className="hamburger-btn" onClick={() => setShowMenu(!showMenu)}>
                  ☰
                </button>
                {showMenu && (
                  <div className="hamburger-dropdown">
                    <div className="dropdown-item" onClick={() => { setPortal('user'); setShowMenu(false); }}>
                      📖 Public User Portal
                    </div>
                    <div className="dropdown-item" onClick={() => { setPortal('admin'); setShowMenu(false); }}>
                      ⚙️ Masjid Admin Portal
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Header exit portal button */}
            {portal !== 'choice' && (
              <button
                className="btn btn-back btn-header-exit"
                style={{ padding: '0.5rem 0.85rem', fontSize: '0.78rem' }}
                onClick={() => setPortal('choice')}
              >
                Exit Portal
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Portal Router */}
      <main className="main-content">

        {/* CHAPTER 1: PORTAL SELECTION */}
        {portal === 'choice' && (
          <section className="portal-choice-section animate-fade-in">
            <div className="choice-hero reveal-on-scroll">
              <div className="logo-animated-container" style={{ width: '96px', height: '96px', margin: '0 auto 1.5rem' }}>
                <span className="logo-inner-icon" style={{ fontSize: '3rem' }}>🕌</span>
              </div>
              <h2 className="choice-heading">
                Welcome to <span className="text-highlight">Global Pray Time</span>
              </h2>
              <p className="choice-subheading">A modern, responsive platform for locating, claiming, and synchronizing congregation and prayer times globally.</p>
            </div>

            <div className="portal-grid reveal-stagger">
              {/* User Portal Card */}
              <div
                className="portal-card user-card reveal-on-scroll"
                onClick={() => setPortal('user')}
              >
                <div className="card-decor"></div>
                <div className="portal-icon">📖</div>
                <h3>Public User Portal</h3>
                <p>Lookup and search prayer and congregation timings for all registered masajids. Purely read-only access.</p>
                <button className="btn btn-user">Enter User Portal</button>
              </div>

              {/* Admin Portal Card */}
              <div
                className="portal-card admin-card reveal-on-scroll"
                onClick={() => setPortal('admin')}
              >
                <div className="card-decor"></div>
                <div className="portal-icon">⚙️</div>
                <h3>Masjid Admin Portal</h3>
                <p>Register your masjid, claim vacant admin listings, or log in to manage, update, and publish prayer timings.</p>
                <button className="btn btn-admin">Enter Admin Portal</button>
              </div>
            </div>

            {/* General Quick Stats Display */}
            {analytics && (
              <div className="quick-stats-bar reveal-on-scroll reveal-stagger">
                <div className="stat-pill reveal-on-scroll">
                  <span className="stat-num">{analytics.total_mosques}</span>
                  <span className="stat-label">Masajids</span>
                </div>
                <div className="stat-pill reveal-on-scroll">
                  <span className="stat-num">{analytics.cities_represented}</span>
                  <span className="stat-label">Cities</span>
                </div>
                <div className="stat-pill reveal-on-scroll">
                  <span className="stat-num">{analytics.total_admins}</span>
                  <span className="stat-label">Active Admins</span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* CHAPTER 2: USER PORTAL */}
        {portal === 'user' && (() => {
          // Group and sort mosques by country
          const mosquesByCountry: { [country: string]: Mosque[] } = {};
          mosques.forEach(mosque => {
            const country = mosque.country || 'Pakistan';
            if (!mosquesByCountry[country]) {
              mosquesByCountry[country] = [];
            }
            mosquesByCountry[country].push(mosque);
          });

          // Sort countries so Pakistan is first, followed by others alphabetically
          const sortedCountries = Object.keys(mosquesByCountry).sort((a, b) => {
            if (a.toLowerCase() === 'pakistan') return -1;
            if (b.toLowerCase() === 'pakistan') return 1;
            return a.localeCompare(b);
          });

          // Sort mosques within each country city-wise alphabetically
          sortedCountries.forEach(country => {
            mosquesByCountry[country].sort((a, b) => {
              const cityA = a.city.toLowerCase();
              const cityB = b.city.toLowerCase();
              if (cityA < cityB) return -1;
              if (cityA > cityB) return 1;
              return a.name.localeCompare(b.name);
            });
          });

          const getCountryFlag = (country: string) => {
            const c = country.toLowerCase();
            if (c === 'pakistan') return '🇵🇰';
            if (c === 'united kingdom' || c === 'uk' || c === 'england') return '🇬🇧';
            if (c === 'united states' || c === 'us' || c === 'usa') return '🇺🇸';
            if (c === 'egypt') return '🇪🇬';
            if (c === 'canada') return '🇨🇦';
            if (c === 'saudi arabia') return '🇸🇦';
            return '🕌';
          };

          return (
            <section className="user-portal-section animate-fade-in" style={{ position: 'relative', minHeight: '80vh' }}>

              {/* Foreground interactive content with high z-index */}
              <div style={{ position: 'relative', zIndex: 10, pointerEvents: 'auto' }}>

                {/* ─── Global User Bar with default mosque selector ─── */}
                <UserBar
                  timings={selectedDefaultMosque}
                  mosqueName={selectedDefaultMosque?.name}
                  mosqueCity={selectedDefaultMosque?.city}
                  locationLabel={selectedDefaultMosque?.city || 'Global'}
                  onAtmosphereOpen={() => setAtmosphereOpen(true)}
                  atmosphereOpen={atmosphereOpen}
                  mosques={mosques}
                  selectedMosqueId={selectedDefaultMosque?.id}
                  onMosqueSelect={(m) => {
                    localStorage.setItem('defaultMosqueId', String(m.id));
                    setDefaultMosqueId(m.id);
                  }}
                />

                {/* ─── Full-Screen Atmospheric Prayer Viewer (Overlay) ─── */}
                <PrayerAtmosphere
                  timings={atmosphereMosque || selectedDefaultMosque}
                  mosqueName={atmosphereMosque?.name || selectedDefaultMosque?.name}
                  mosqueCity={atmosphereMosque?.city || selectedDefaultMosque?.city}
                  isOpen={atmosphereOpen}
                  onClose={() => setAtmosphereOpen(false)}
                />

                <div className="section-header">
                  <button className="btn btn-back" onClick={() => setPortal('choice')}>
                    ← Back to Selection
                  </button>
                  <h2>Masjid Directory & Prayer Times</h2>
                </div>

                {/* Pandas and Numpy Calculated Analytics Dashboard */}
                {analytics && (
                  <div className="analytics-container reveal-on-scroll">
                    <h3 className="dashboard-title">📈 Automated Data Science Dashboard</h3>
                    <p className="dashboard-desc">
                      This panel computes real-time statistics of registered masajids globally, computed instantly using Python's NumPy and Pandas libraries.
                    </p>

                    <div className="analytics-grid reveal-stagger">
                      <div className="analytics-card reveal-on-scroll">
                        <h4>Average Timings (Global)</h4>
                        <ul className="avg-timings-list">
                          <li><span>Fajr:</span> <strong>{analytics.average_timings.fajr}</strong></li>
                          <li><span>Dhuhr:</span> <strong>{analytics.average_timings.dhuhr}</strong></li>
                          <li><span>Asr:</span> <strong>{analytics.average_timings.asr}</strong></li>
                          <li><span>Maghrib:</span> <strong>{analytics.average_timings.maghrib}</strong></li>
                          <li><span>Isha:</span> <strong>{analytics.average_timings.isha}</strong></li>
                          <li><span>Jummah:</span> <strong>{analytics.average_timings.jummah}</strong></li>
                        </ul>
                      </div>

                      <div className="analytics-card reveal-on-scroll">
                        <h4>Mosque Distribution by City</h4>
                        <div className="city-distribution-chart">
                          {Object.keys(analytics.city_distribution).map(city => (
                            <div className="city-bar-row" key={city}>
                              <span className="city-name">{city}</span>
                              <div className="bar-wrapper">
                                <div
                                  className="city-bar"
                                  style={{ width: `${(analytics.city_distribution[city] / analytics.total_mosques) * 100}%` }}
                                ></div>
                              </div>
                              <span className="city-count">{analytics.city_distribution[city]}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Matplotlib Visualization Toggle */}
                    {plotImage && (
                      <div className="plot-toggle-container reveal-on-scroll">
                        <button className="btn btn-outline" onClick={() => setShowPlot(!showPlot)}>
                          📊 Comparative Plot {showPlot ? '▲ Hide' : '▼ Show'}
                        </button>

                        {showPlot && (
                          <div className="plot-display animate-fade-in">
                            <img src={plotImage} alt="Masjid Prayer Timings Plot" className="matplotlib-img" />
                            <p className="plot-caption">
                              This chart compares the daily prayer schedule across all registered masajids. Generated dynamically on the Flask server using Matplotlib.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Search and Listing Section */}
                <div className="search-control reveal-on-scroll">
                  <input
                    type="text"
                    placeholder="🔍 Search masajids by name, address, or city..."
                    value={searchQuery}
                    onChange={handleSearchChange}
                    className="search-input"
                  />
                  {searchQuery && (
                    <button className="btn-clear" onClick={() => { setSearchQuery(''); fetchMosques(''); }}>
                      ✕ Clear
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="loader">Loading Masajids...</div>
                ) : mosques.length === 0 ? (
                  <div className="no-results reveal-on-scroll">
                    <h3>No Masajids Found</h3>
                    <p>Try searching for another name or location, or switch to the Admin Portal to register a new mosque!</p>
                  </div>
                ) : (
                  <div className="country-directory-container reveal-stagger">
                    {sortedCountries.map(country => {
                      const countryMosques = mosquesByCountry[country];
                      const isCollapsed = !!collapsedCountries[country];

                      return (
                        <div className="country-column reveal-on-scroll" key={country}>
                          <div className="country-header" onClick={() => {
                            setCollapsedCountries(prev => ({ ...prev, [country]: !prev[country] }));
                          }}>
                            <div className="country-title">
                              <span className="country-flag">{getCountryFlag(country)}</span>
                              <span>{country}</span>
                              <span className="country-badge">{countryMosques.length}</span>
                            </div>
                            <span className={`country-collapse-indicator ${isCollapsed ? 'collapsed' : ''}`}>
                              ▼
                            </span>
                          </div>

                          <div className={`country-dropdown-panel ${isCollapsed ? 'collapsed' : ''}`}>
                            {(() => {
                              let lastCity = '';
                              return countryMosques.map(mosque => {
                                const showCityDivider = mosque.city.toLowerCase() !== lastCity.toLowerCase();
                                lastCity = mosque.city;

                                return (
                                  <React.Fragment key={mosque.id}>
                                    {showCityDivider && (
                                      <div className="city-group-divider">
                                        📍 {mosque.city}
                                      </div>
                                    )}

                                    <div className="mosque-card-wrapper">
                                      <div className="mosque-card">
                                        <div className="mosque-card-header">
                                          <h3>{mosque.name}</h3>
                                          <p className="mosque-location">📍 {mosque.address}, {mosque.city}</p>
                                        </div>

                                        <div className="timings-grid">
                                          <div className="time-box">
                                            <span className="time-label">FAJR</span>
                                            <span className="time-value">{mosque.fajr}</span>
                                          </div>
                                          <div className="time-box">
                                            <span className="time-label">DHUHR</span>
                                            <span className="time-value">{mosque.dhuhr}</span>
                                          </div>
                                          <div className="time-box">
                                            <span className="time-label">ASR</span>
                                            <span className="time-value">{mosque.asr}</span>
                                          </div>
                                          <div className="time-box">
                                            <span className="time-label">MAGHRIB</span>
                                            <span className="time-value">{mosque.maghrib}</span>
                                          </div>
                                          <div className="time-box">
                                            <span className="time-label">ISHA</span>
                                            <span className="time-value">{mosque.isha}</span>
                                          </div>
                                          <div className="time-box jummah-box">
                                            <span className="time-label">JUMMAH</span>
                                            <span className="time-value">{mosque.jummah}</span>
                                          </div>
                                        </div>

                                        <div className="mosque-card-footer">
                                          <span className="updated-time">🕒 Updated: {formatLastUpdated(mosque.last_updated)}</span>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <button
                                              className="btn-atm-trigger"
                                              title="View atmospheric prayer times"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setAtmosphereMosque(mosque);
                                                setAtmosphereOpen(true);
                                              }}
                                            >
                                              🌅 View Sky
                                            </button>
                                            {mosque.has_admin === 0 ? (
                                              <span className="badge badge-vacant" title="This mosque does not have an admin registered to manage it. You can register as its admin in the Admin Portal.">
                                                Vacant Admin Slot
                                              </span>
                                            ) : (
                                              <span className="badge badge-managed" title="Managed by a verified mosque administrator.">
                                                Admin Verified
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </React.Fragment>
                                );
                              });
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          );
        })()}

        {/* CHAPTER 3: ADMIN PORTAL */}
        {portal === 'admin' && (
          <section className="admin-portal-section animate-fade-in">
            <div className="section-header">
              <button className="btn btn-back" onClick={() => setPortal('choice')}>
                ← Back to Selection
              </button>
              <h2>Masjid Administrator Portal</h2>
            </div>

            {/* SECTION A: ADMIN IS NOT LOGGED IN */}
            {!token ? (
              <div className="google-auth-card reveal-on-scroll">
                <div className="google-auth-header">
                  <div className="logo-animated-container google-auth-logo-circle">
                    <span className="logo-inner-icon">🕌</span>
                  </div>
                  <h3>Global Pray Time</h3>
                  <p>to continue to Administrator Portal</p>
                </div>

                <div className="google-tab-container">
                  <button
                    type="button"
                    className={`google-tab-btn ${adminTab === 'login' ? 'active' : ''}`}
                    onClick={() => setAdminTab('login')}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className={`google-tab-btn ${adminTab === 'register' ? 'active' : ''}`}
                    onClick={() => setAdminTab('register')}
                  >
                    Register Masjid
                  </button>
                  <button
                    type="button"
                    className={`google-tab-btn ${adminTab === 'claim' ? 'active' : ''}`}
                    onClick={() => setAdminTab('claim')}
                  >
                    Claim Listing
                  </button>
                </div>

                <div className="auth-body-google">
                  {/* Sub-form: LOGIN */}
                  {adminTab === 'login' && (
                    <form className="auth-form animate-fade-in" onSubmit={handleLoginSubmit}>
                      <p className="form-tip">Log in using your registered admin username and password to modify prayer timings.</p>

                      <div className="google-input-group">
                        <input
                          type="text"
                          required
                          placeholder=" "
                          value={loginForm.username}
                          onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                        />
                        <label>Admin Username</label>
                      </div>

                      <div className="google-input-group">
                        <input
                          type="password"
                          required
                          placeholder=" "
                          value={loginForm.password}
                          onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                        />
                        <label>Password</label>
                      </div>

                      <button type="submit" className="btn btn-primary btn-block mt-4">Log In to Dashboard</button>
                    </form>
                  )}

                  {/* Sub-form: REGISTER NEW MOSQUE + ADMIN */}
                  {adminTab === 'register' && (
                    <form className="auth-form register-form animate-fade-in" onSubmit={handleRegisterSubmit}>
                      <p className="form-tip">Registering creates both a new mosque listing AND your master administrator account together.</p>

                      <div className="form-section-card">
                        <h4 style={{ marginBottom: '1rem', color: 'var(--green)' }}>1. Masjid Identity</h4>

                        <div className="google-input-group">
                          <input
                            type="text"
                            required
                            placeholder=" "
                            value={regForm.name}
                            onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                          />
                          <label>Masjid Name</label>
                        </div>

                        <div className="google-input-group">
                          <input
                            type="text"
                            required
                            placeholder=" "
                            value={regForm.address}
                            onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                          />
                          <label>Street Address</label>
                        </div>

                        <div className="google-input-group">
                          <input
                            type="text"
                            required
                            placeholder=" "
                            value={regForm.city}
                            onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                          />
                          <label>City</label>
                        </div>

                        <div className="google-input-group">
                          <input
                            type="text"
                            required
                            placeholder=" "
                            value={regForm.country}
                            onChange={(e) => setRegForm({ ...regForm, country: e.target.value })}
                          />
                          <label>Country</label>
                        </div>
                      </div>

                      <div className="form-section-card mt-4">
                        <h4 style={{ marginBottom: '1rem', color: 'var(--green)' }}>2. Create Admin Account</h4>
                        <p className="note-text" style={{ marginBottom: '1.25rem' }}>
                          <strong>Note:</strong> Once registered, you will be the sole administrator.
                        </p>

                        <div className="google-input-group">
                          <input
                            type="text"
                            required
                            placeholder=" "
                            value={regForm.username}
                            onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                          />
                          <label>Admin Username</label>
                        </div>

                        <div className="google-input-group">
                          <input
                            type="password"
                            required
                            placeholder=" "
                            value={regForm.password}
                            onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                          />
                          <label>Choose Password</label>
                        </div>
                      </div>

                      <div className="form-section-card mt-4">
                        <h4 style={{ marginBottom: '1rem', color: 'var(--green)' }}>3. Initial Prayer Timings</h4>
                        <div className="timings-input-row">
                          <div className="google-input-group inline" style={{ flex: 1, minWidth: '90px' }}>
                            <input type="text" placeholder=" " required value={regForm.fajr} onChange={e => setRegForm({ ...regForm, fajr: e.target.value })} />
                            <label>Fajr</label>
                          </div>
                          <div className="google-input-group inline" style={{ flex: 1, minWidth: '90px' }}>
                            <input type="text" placeholder=" " required value={regForm.dhuhr} onChange={e => setRegForm({ ...regForm, dhuhr: e.target.value })} />
                            <label>Dhuhr</label>
                          </div>
                          <div className="google-input-group inline" style={{ flex: 1, minWidth: '90px' }}>
                            <input type="text" placeholder=" " required value={regForm.asr} onChange={e => setRegForm({ ...regForm, asr: e.target.value })} />
                            <label>Asr</label>
                          </div>
                          <div className="google-input-group inline" style={{ flex: 1, minWidth: '90px' }}>
                            <input type="text" placeholder=" " required value={regForm.maghrib} onChange={e => setRegForm({ ...regForm, maghrib: e.target.value })} />
                            <label>Maghrib</label>
                          </div>
                          <div className="google-input-group inline" style={{ flex: 1, minWidth: '90px' }}>
                            <input type="text" placeholder=" " required value={regForm.isha} onChange={e => setRegForm({ ...regForm, isha: e.target.value })} />
                            <label>Isha</label>
                          </div>
                          <div className="google-input-group inline" style={{ flex: 1, minWidth: '90px' }}>
                            <input type="text" placeholder=" " required value={regForm.jummah} onChange={e => setRegForm({ ...regForm, jummah: e.target.value })} />
                            <label>Jummah</label>
                          </div>
                        </div>
                      </div>

                      <button type="submit" className="btn btn-primary btn-block mt-4">Create Masjid & Admin Profile</button>
                    </form>
                  )}

                  {/* Sub-form: CLAIM VACANT LISTING */}
                  {adminTab === 'claim' && (
                    <form className="auth-form animate-fade-in" onSubmit={handleClaimSubmit}>
                      <p className="form-tip">
                        If your masjid is already listed in the database but currently has no admin assigned, claim its vacant listing and register as its admin.
                      </p>

                      <div className="google-input-group">
                        <select
                          required
                          value={claimForm.mosqueId}
                          onChange={(e) => setClaimForm({ ...claimForm, mosqueId: e.target.value })}
                        >
                          <option value=""></option>
                          {mosques.filter(m => m.has_admin === 0).map(m => (
                            <option key={m.id} value={m.id}>{m.name} ({m.city})</option>
                          ))}
                        </select>
                        <label>Select Unmanaged Mosque</label>
                        {mosques.filter(m => m.has_admin === 0).length === 0 && (
                          <p className="form-warning-info">⚠️ No unmanaged mosques found in database.</p>
                        )}
                      </div>

                      <div className="google-input-group">
                        <input
                          type="text"
                          required
                          placeholder=" "
                          value={claimForm.username}
                          onChange={(e) => setClaimForm({ ...claimForm, username: e.target.value })}
                        />
                        <label>Create Admin Username</label>
                      </div>

                      <div className="google-input-group">
                        <input
                          type="password"
                          required
                          placeholder=" "
                          value={claimForm.password}
                          onChange={(e) => setClaimForm({ ...claimForm, password: e.target.value })}
                        />
                        <label>Password</label>
                      </div>

                      <button
                        type="submit"
                        className="btn btn-primary btn-block mt-4"
                        disabled={mosques.filter(m => m.has_admin === 0).length === 0}
                      >
                        Claim Admin Status
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              /* SECTION B: ADMIN IS LOGGED IN (DASHBOARD) */
              <div className="admin-dashboard-container animate-fade-in">

                {/* Dashboard Sub-Header */}
                <div className="dashboard-header">
                  <div className="welcome-banner reveal-on-scroll">
                    <span className="badge badge-online">ACTIVE SESSION</span>
                    <h3>Salam, {adminUser}!</h3>
                    <p>Logged in as verified administrator for your Masjid.</p>
                  </div>
                  <button className="btn btn-danger" onClick={handleLogout}>
                    🚪 Log Out
                  </button>
                </div>

                {myMosque ? (
                  <div className="dashboard-grid">
                    {/* Column 1: Current Info Panel */}
                    <div className="dashboard-column">
                      <div className="my-mosque-card reveal-on-scroll">
                        <div className="card-header-decor"></div>
                        <h3>{myMosque.name}</h3>
                        <p className="mosque-location">📍 {myMosque.address}, {myMosque.city}</p>

                        <h4 className="mt-4">Active Schedules (Public)</h4>
                        <div className="timings-grid small">
                          <div className="time-box">
                            <span className="time-label">FAJR</span>
                            <span className="time-value">{myMosque.fajr}</span>
                          </div>
                          <div className="time-box">
                            <span className="time-label">DHUHR</span>
                            <span className="time-value">{myMosque.dhuhr}</span>
                          </div>
                          <div className="time-box">
                            <span className="time-label">ASR</span>
                            <span className="time-value">{myMosque.asr}</span>
                          </div>
                          <div className="time-box">
                            <span className="time-label">MAGHRIB</span>
                            <span className="time-value">{myMosque.maghrib}</span>
                          </div>
                          <div className="time-box">
                            <span className="time-label">ISHA</span>
                            <span className="time-value">{myMosque.isha}</span>
                          </div>
                          <div className="time-box jummah-box">
                            <span className="time-label">JUMMAH</span>
                            <span className="time-value">{myMosque.jummah}</span>
                          </div>
                        </div>
                        <p className="updated-timestamp">Last Updated: {formatLastUpdated(myMosque.last_updated)}</p>
                      </div>
                    </div>

                    {/* Column 2: Editor Form Panel */}
                    <div className="dashboard-column">
                      <form className="edit-timings-form reveal-on-scroll" onSubmit={handleUpdateTimings}>
                        <h3>✏️ Edit Prayer Timings</h3>
                        <p className="form-tip">Modify timings below in 24-hour format (HH:MM) to update the public directory instantly.</p>

                        <div className="editor-grid">
                          <div className="form-group">
                            <label>Fajr Time</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 05:00"
                              value={editForm.fajr}
                              onChange={(e) => setEditForm({ ...editForm, fajr: e.target.value })}
                            />
                          </div>
                          <div className="form-group">
                            <label>Dhuhr Time</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 13:30"
                              value={editForm.dhuhr}
                              onChange={(e) => setEditForm({ ...editForm, dhuhr: e.target.value })}
                            />
                          </div>
                          <div className="form-group">
                            <label>Asr Time</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 17:00"
                              value={editForm.asr}
                              onChange={(e) => setEditForm({ ...editForm, asr: e.target.value })}
                            />
                          </div>
                          <div className="form-group">
                            <label>Maghrib Time</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 19:30"
                              value={editForm.maghrib}
                              onChange={(e) => setEditForm({ ...editForm, maghrib: e.target.value })}
                            />
                          </div>
                          <div className="form-group">
                            <label>Isha Time</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 21:00"
                              value={editForm.isha}
                              onChange={(e) => setEditForm({ ...editForm, isha: e.target.value })}
                            />
                          </div>
                          <div className="form-group">
                            <label>Jummah Khutbah</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 13:30"
                              value={editForm.jummah}
                              onChange={(e) => setEditForm({ ...editForm, jummah: e.target.value })}
                            />
                          </div>
                        </div>

                        <button type="submit" className="btn btn-success btn-block mt-4">Save and Publish Timings</button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="loader">Synchronizing admin masjid details...</div>
                )}

                {/* ── ADD NEW MASJID PANEL ── */}
                <div className="add-mosque-panel reveal-on-scroll">
                  <div className="add-mosque-header" onClick={() => setShowAddMosque(!showAddMosque)}>
                    <div>
                      <h3>➕ Add New Masjid to Directory</h3>
                      <p>Register an additional mosque. Name must be unique in its city.</p>
                    </div>
                    <span className="toggle-arrow">{showAddMosque ? '▲' : '▼'}</span>
                  </div>

                  {showAddMosque && (
                    <form className="add-mosque-form animate-fade-in" onSubmit={handleAddMosqueSubmit}>
                      <div className="form-grid-3">
                        <div className="form-group">
                          <label>Masjid Name</label>
                          <input type="text" required placeholder="e.g. Masjid Al-Noor" value={addMosqueForm.name}
                            onChange={e => setAddMosqueForm({ ...addMosqueForm, name: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label>Street Address</label>
                          <input type="text" required placeholder="e.g. 45 High Street" value={addMosqueForm.address}
                            onChange={e => setAddMosqueForm({ ...addMosqueForm, address: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label>City</label>
                          <input type="text" required placeholder="e.g. Birmingham" value={addMosqueForm.city}
                            onChange={e => setAddMosqueForm({ ...addMosqueForm, city: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label>Country</label>
                          <input type="text" required placeholder="e.g. Pakistan" value={addMosqueForm.country}
                            onChange={e => setAddMosqueForm({ ...addMosqueForm, country: e.target.value })} />
                        </div>
                      </div>

                      <p className="timings-section-label">Prayer Timings (24-Hour HH:MM)</p>
                      <div className="timings-input-row">
                        {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jummah'] as const).map(p => (
                          <div className="form-group inline" key={p}>
                            <label>{p.charAt(0).toUpperCase() + p.slice(1)}</label>
                            <input type="text" placeholder="HH:MM" value={addMosqueForm[p]}
                              onChange={e => setAddMosqueForm({ ...addMosqueForm, [p]: e.target.value })} />
                          </div>
                        ))}
                      </div>

                      <div className="add-mosque-actions">
                        <button type="submit" className="btn btn-primary">Add Masjid to Directory</button>
                        <button type="button" className="btn btn-back" onClick={() => setShowAddMosque(false)}>Cancel</button>
                      </div>
                    </form>
                  )}
                </div>

                {/* ── MY MOSQUE DIRECTORY ── */}
                {myManagedMosques.length > 0 && (
                  <div className="managed-mosques-panel reveal-on-scroll">
                    <div className="managed-mosques-header">
                      <h3>🕌 My Mosque Directory ({myManagedMosques.length})</h3>
                      <p>All mosques linked to your admin account</p>
                    </div>
                    <div className="managed-mosques-list">
                      {myManagedMosques.map(m => (
                        <div className="managed-mosque-row" key={m.id}>
                          <div className="managed-mosque-info">
                            <strong>{m.name}</strong>
                            <span className="mosque-location">📍 {m.address}, {m.city}</span>
                          </div>
                          <div className="managed-mosque-timings">
                            {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jummah'] as const).map(p => (
                              <div className="mini-time" key={p}>
                                <span className="mini-label">{p.charAt(0).toUpperCase()}</span>
                                <span className="mini-value">{m[p]}</span>
                              </div>
                            ))}
                          </div>
                          <span className="badge badge-managed">Admin Verified</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <p>&copy; 2026 Sadan's Formulation. Built with Flask, SQLite, Pandas, NumPy, Matplotlib & React TS.</p>

      </footer>
    </div>
  );
}
