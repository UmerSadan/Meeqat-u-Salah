import React, { useState, useEffect, useRef } from 'react';

// ─── Types ────────────────────────────────────────────────────────────
type Prayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

interface PrayerTimings {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah: string;
}

interface MosqueOption extends PrayerTimings {
  id: number;
  name: string;
  city: string;
}

interface PrayerAtmosphereProps {
  timings: PrayerTimings | null;
  mosqueName?: string;
  mosqueCity?: string;
  isOpen: boolean;
  onClose: () => void;
  /** When true, renders as a fixed background layer (no overlay, no close btn) */
  embedded?: boolean;
}

// ─── Atmospheric Theme Definitions ───────────────────────────────────
const THEMES = {
  fajr: {
    name: 'Fajr', arabic: 'الفجر', label: 'Dawn Prayer',
    bg: 'linear-gradient(180deg, #0a0118 0%, #1a0635 20%, #2d1055 40%, #5c2d8c 60%, #a0567c 75%, #d4896a 88%, #f2c48a 100%)',
    skyGlow: 'radial-gradient(ellipse 100% 50% at 50% 100%, rgba(242,196,138,0.45) 0%, rgba(160,86,124,0.25) 40%, transparent 70%)',
    starOpacity: 0.85, showMoon: true, moonPhase: 'crescent',
    moonPosition: { x: 75, y: 20 }, showSun: false,
    sunPosition: { x: 50, y: 105 }, sunColor: 'rgba(255,200,100,0.0)',
    sunGlow: 'transparent', horizonGlow: 'rgba(255,160,80,0.35)',
    textColor: '#f2c48a', accentColor: '#a0567c',
    time: '~04:30', description: 'Pre-dawn breaks into crisp morning light'
  },
  dhuhr: {
    name: 'Dhuhr', arabic: 'الظهر', label: 'Midday Prayer',
    bg: 'linear-gradient(180deg, #0a2a6e 0%, #1a4fa8 15%, #2b72d4 35%, #5499e8 55%, #87baf5 75%, #c8dffc 90%, #e8f3ff 100%)',
    skyGlow: 'radial-gradient(ellipse 60% 40% at 50% 5%, rgba(255,255,255,0.6) 0%, rgba(135,186,245,0.3) 40%, transparent 70%)',
    starOpacity: 0, showMoon: false, moonPhase: 'full',
    moonPosition: { x: 20, y: 80 }, showSun: true,
    sunPosition: { x: 50, y: 8 }, sunColor: 'rgba(255,248,200,1)',
    sunGlow: 'rgba(255,210,80,0.7)', horizonGlow: 'rgba(200,223,252,0.5)',
    textColor: '#1a4fa8', accentColor: '#2b72d4',
    time: '~13:00', description: 'Sun at its zenith — peak of illumination'
  },
  asr: {
    name: 'Asr', arabic: 'العصر', label: 'Afternoon Prayer',
    bg: 'linear-gradient(180deg, #1a2d6b 0%, #2d4a8e 15%, #4a6db5 30%, #8b7dd8 50%, #d4833b 70%, #f0a848 85%, #ffd080 100%)',
    skyGlow: 'radial-gradient(ellipse 70% 50% at 70% 80%, rgba(255,160,60,0.55) 0%, rgba(212,131,59,0.3) 45%, transparent 70%)',
    starOpacity: 0, showMoon: false, moonPhase: 'full',
    moonPosition: { x: 20, y: 80 }, showSun: true,
    sunPosition: { x: 72, y: 68 }, sunColor: 'rgba(255,165,50,1)',
    sunGlow: 'rgba(255,120,30,0.65)', horizonGlow: 'rgba(255,180,80,0.5)',
    textColor: '#ffd080', accentColor: '#f0a848',
    time: '~16:30', description: 'Golden hour — warm amber hues descend'
  },
  maghrib: {
    name: 'Maghrib', arabic: 'المغرب', label: 'Sunset Prayer',
    bg: 'linear-gradient(180deg, #080514 0%, #1a0a2e 15%, #3d1442 30%, #7a1f3d 48%, #c43528 62%, #e8621a 74%, #f59a3c 84%, #fbc96a 92%, #ffe0a0 100%)',
    skyGlow: 'radial-gradient(ellipse 90% 55% at 50% 100%, rgba(245,154,60,0.6) 0%, rgba(196,53,40,0.35) 40%, rgba(122,31,61,0.2) 60%, transparent 75%)',
    starOpacity: 0.15, showMoon: false, moonPhase: 'crescent',
    moonPosition: { x: 15, y: 25 }, showSun: true,
    sunPosition: { x: 50, y: 93 }, sunColor: 'rgba(255,100,20,1)',
    sunGlow: 'rgba(255,60,0,0.8)', horizonGlow: 'rgba(245,100,30,0.7)',
    textColor: '#fbc96a', accentColor: '#e8621a',
    time: '~19:20', description: 'Sun dips below — fiery twilight blooms'
  },
  isha: {
    name: 'Isha', arabic: 'العشاء', label: 'Night Prayer',
    bg: 'linear-gradient(180deg, #020408 0%, #050b14 20%, #080f1e 40%, #0c1528 60%, #101c33 80%, #141f38 100%)',
    skyGlow: 'radial-gradient(ellipse 80% 50% at 50% 20%, rgba(30,50,120,0.3) 0%, transparent 60%)',
    starOpacity: 1, showMoon: true, moonPhase: 'full',
    moonPosition: { x: 28, y: 22 }, showSun: false,
    sunPosition: { x: 50, y: 120 }, sunColor: 'transparent',
    sunGlow: 'transparent', horizonGlow: 'rgba(20,31,56,0.4)',
    textColor: '#8ca8d8', accentColor: '#5577b8',
    time: '~21:00', description: 'Night deepens into serene, velvety darkness'
  }
};

// ─── Star Field ───────────────────────────────────────────────────────
function StarField({ opacity }: { opacity: number }) {
  const stars = useRef<Array<{ x: number; y: number; r: number; twinkleDelay: number }>>([]);
  if (stars.current.length === 0) {
    for (let i = 0; i < 180; i++) {
      stars.current.push({
        x: Math.random() * 100, y: Math.random() * 72,
        r: Math.random() * 1.5 + 0.3, twinkleDelay: Math.random() * 5
      });
    }
  }
  return (
    <div className="atm-stars" style={{ opacity, transition: 'opacity 1.8s cubic-bezier(0.4, 0, 0.2, 1)' }}>
      {stars.current.map((s, i) => (
        <div key={i} className="atm-star" style={{
          left: `${s.x}%`, top: `${s.y}%`,
          width: `${s.r * 2}px`, height: `${s.r * 2}px`,
          animationDelay: `${s.twinkleDelay}s`
        }} />
      ))}
    </div>
  );
}

// ─── Moon ─────────────────────────────────────────────────────────────
function Moon({ phase, position, visible }: { phase: string; position: { x: number; y: number }; visible: boolean }) {
  return (
    <div className={`atm-moon atm-moon--${phase}`} style={{
      left: `${position.x}%`, top: `${position.y}%`,
      opacity: visible ? 1 : 0,
      transition: 'opacity 1.8s cubic-bezier(0.4, 0, 0.2, 1), left 1.8s, top 1.8s'
    }}>
      <div className="atm-moon__glow" />
      <div className="atm-moon__body">
        {phase === 'full' && (<>
          <div className="atm-moon__crater atm-moon__crater--1" />
          <div className="atm-moon__crater atm-moon__crater--2" />
          <div className="atm-moon__crater atm-moon__crater--3" />
          <div className="atm-moon__crater atm-moon__crater--4" />
        </>)}
        {phase === 'crescent' && <div className="atm-moon__crescent-shadow" />}
      </div>
    </div>
  );
}

// ─── Sun ──────────────────────────────────────────────────────────────
function Sun({ position, color, glow, visible }: { position: { x: number; y: number }; color: string; glow: string; visible: boolean }) {
  return (
    <div className="atm-sun" style={{
      left: `${position.x}%`, top: `${position.y}%`,
      opacity: visible ? 1 : 0,
      '--sun-color': color, '--sun-glow': glow,
      transition: 'opacity 1.8s cubic-bezier(0.4, 0, 0.2, 1), left 1.8s, top 1.8s'
    } as React.CSSProperties}>
      <div className="atm-sun__corona" />
      <div className="atm-sun__halo" />
      <div className="atm-sun__body" />
      <div className="atm-sun__ray atm-sun__ray--1" />
      <div className="atm-sun__ray atm-sun__ray--2" />
      <div className="atm-sun__ray atm-sun__ray--3" />
      <div className="atm-sun__ray atm-sun__ray--4" />
    </div>
  );
}

// ─── Horizon Glow ─────────────────────────────────────────────────────
function HorizonGlow({ color }: { color: string }) {
  return (
    <div className="atm-horizon-glow" style={{
      background: `radial-gradient(ellipse 100% 30% at 50% 100%, ${color} 0%, transparent 70%)`,
      transition: 'background 1.4s cubic-bezier(0.4, 0, 0.2, 1)'
    }} />
  );
}

// ─── Floating Clouds (embedded mode) ─────────────────────────────────
function FloatingClouds({ prayer }: { prayer: Prayer }) {
  const cloudOpacity = prayer === 'dhuhr' ? 0.18 : prayer === 'asr' ? 0.12 : 0.05;
  return (
    <div className="atm-clouds" style={{ opacity: cloudOpacity }}>
      <div className="atm-cloud atm-cloud--1" />
      <div className="atm-cloud atm-cloud--2" />
      <div className="atm-cloud atm-cloud--3" />
    </div>
  );
}

// ─── Prayer Slide Item ────────────────────────────────────────────────
function PrayerSlide({ prayer, time, isActive, onClick }: {
  prayer: Prayer; time: string; isActive: boolean; onClick: () => void;
}) {
  const theme = THEMES[prayer];
  return (
    <div className={`atm-prayer-slide ${isActive ? 'atm-prayer-slide--active' : ''}`}
      onClick={onClick} id={`prayer-slide-${prayer}`}>
      <div className="atm-slide-inner">
        <div className="atm-slide-arabic">{theme.arabic}</div>
        <div className="atm-slide-name">{theme.name}</div>
        <div className="atm-slide-label">{theme.label}</div>
        <div className="atm-slide-time">{time}</div>
      </div>
      <div className={`atm-slide-indicator ${isActive ? 'active' : ''}`} />
    </div>
  );
}

// ─── Helper: determine prayer from timings ────────────────────────────
function getPrayerFromTime(timings: PrayerTimings | null, now: Date): Prayer {
  if (!timings) return 'isha';
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const cur = now.getHours() * 60 + now.getMinutes();
  const schedule: Array<{ prayer: Prayer; minutes: number }> = [
    { prayer: 'fajr' as Prayer, minutes: toMin(timings.fajr) },
    { prayer: 'dhuhr' as Prayer, minutes: toMin(timings.dhuhr) },
    { prayer: 'asr' as Prayer, minutes: toMin(timings.asr) },
    { prayer: 'maghrib' as Prayer, minutes: toMin(timings.maghrib) },
    { prayer: 'isha' as Prayer, minutes: toMin(timings.isha) }
  ].sort((a, b) => a.minutes - b.minutes);
  let current: Prayer = 'isha';
  for (const item of schedule) {
    if (cur >= item.minutes) current = item.prayer;
  }
  return current;
}

// ─── EMBEDDED Atmosphere (always-on background) ───────────────────────
export function EmbeddedAtmosphere({ timings }: { timings: PrayerTimings | null }) {
  const [activePrayer, setActivePrayer] = useState<Prayer>(() => getPrayerFromTime(timings, new Date()));

  useEffect(() => {
    const update = () => setActivePrayer(getPrayerFromTime(timings, new Date()));
    update();
    const interval = setInterval(update, 60_000);
    return () => clearInterval(interval);
  }, [timings]);

  const theme = THEMES[activePrayer];

  return (
    <div className="atm-embedded" aria-hidden="true">
      <div className="atm-sky" style={{ background: theme.bg, transition: 'background 2s cubic-bezier(0.4,0,0.2,1)' }} />
      <div className="atm-sky-glow" style={{ background: theme.skyGlow, transition: 'background 2s cubic-bezier(0.4,0,0.2,1)' }} />
      <StarField opacity={theme.starOpacity} />
      <FloatingClouds prayer={activePrayer} />
      <HorizonGlow color={theme.horizonGlow} />
      <Sun position={theme.sunPosition} color={theme.sunColor} glow={theme.sunGlow} visible={theme.showSun} />
      <Moon phase={theme.moonPhase} position={theme.moonPosition} visible={theme.showMoon} />
      {/* Subtle dark vignette so content stays readable */}
      <div className="atm-embedded__vignette" />
    </div>
  );
}

// ─── OVERLAY Atmosphere (static UI + wheel-driven sky parallax) ──────────────
export function PrayerAtmosphere({ timings, mosqueName, mosqueCity, isOpen, onClose }: PrayerAtmosphereProps) {
  // progress: 0 = fajr, 1 = dhuhr, 2 = asr, 3 = maghrib, 4 = isha
  const [progress, setProgress] = useState(0);
  const [activePrayer, setActivePrayer] = useState<Prayer>('fajr');
  const [transitioning, setTransitioning] = useState(false);
  const progressRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prayers: Prayer[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

  // Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && isOpen) onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Lock body scroll while overlay open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  // Set initial prayer from timings
  useEffect(() => {
    if (isOpen && timings) {
      const p = getPrayerFromTime(timings, new Date());
      const idx = prayers.indexOf(p);
      progressRef.current = idx;
      setProgress(idx);
      setActivePrayer(p);
    }
  }, [isOpen, timings]);

  // Wheel handler — moves sky without scrolling content
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const speed = 0.12;
    const delta = e.deltaY > 0 ? speed : -speed;
    const newProg = Math.max(0, Math.min(4, progressRef.current + delta));
    progressRef.current = newProg;
    setProgress(newProg);

    // Update active prayer when crossing a threshold
    const nearest = Math.round(newProg);
    const clamped = Math.max(0, Math.min(4, nearest)) as 0|1|2|3|4;
    const newPrayer = prayers[clamped];
    if (newPrayer !== activePrayer) {
      setTransitioning(true);
      setActivePrayer(newPrayer);
      // Scroll carousel to active slide
      const el = document.getElementById(`prayer-slide-${newPrayer}`);
      if (el && scrollRef.current) el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      setTimeout(() => setTransitioning(false), 900);
    }
  };

  // Jump to prayer via carousel click
  const handlePrayerClick = (p: Prayer) => {
    if (transitioning) return;
    const idx = prayers.indexOf(p);
    progressRef.current = idx;
    setProgress(idx);
    setTransitioning(true);
    setActivePrayer(p);
    const el = document.getElementById(`prayer-slide-${p}`);
    if (el && scrollRef.current) el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    setTimeout(() => setTransitioning(false), 900);
  };

  const getTime = (p: Prayer) => timings ? (timings[p] || '--:--') : '--:--';

  // Determine which two themes to blend based on progress
  const lowerIdx = Math.max(0, Math.min(3, Math.floor(progress)));
  const upperIdx = Math.min(4, lowerIdx + 1);
  const fraction = progress - lowerIdx;
  // Use nearest theme (transitions handled by CSS)
  const theme = THEMES[prayers[fraction < 0.5 ? lowerIdx : upperIdx]];

  // Progress percentage for the track indicator
  const progressPct = (progress / 4) * 100;

  if (!isOpen) return null;

  return (
    <div
      className={`atm-overlay ${isOpen ? 'atm-overlay--open' : ''}`}
      id="prayer-atmosphere-overlay"
      onWheel={handleWheel}
    >
      {/* ── Sky layers — these shift as scroll progress changes ── */}
      <div
        className="atm-sky"
        style={{
          background: theme.bg,
          transition: 'background 1.1s cubic-bezier(0.4, 0, 0.2, 1)'
        }}
      />
      <div
        className="atm-sky-glow"
        style={{
          background: theme.skyGlow,
          transition: 'background 1.1s cubic-bezier(0.4, 0, 0.2, 1)'
        }}
      />
      <StarField opacity={theme.starOpacity} />
      <HorizonGlow color={theme.horizonGlow} />

      {/* Sun & Moon — CSS transitions on left/top create motion across sky */}
      <Sun
        position={theme.sunPosition}
        color={theme.sunColor}
        glow={theme.sunGlow}
        visible={theme.showSun}
      />
      <Moon
        phase={theme.moonPhase}
        position={theme.moonPosition}
        visible={theme.showMoon}
      />
      <FloatingClouds prayer={activePrayer} />
      <div className="atm-ground" />

      {/* ── Close button (static, top-right) ── */}
      <button className="atm-close-btn" onClick={onClose} aria-label="Close atmosphere view">
        <span className="atm-close-icon">×</span>
      </button>

      {/* ── Scroll progress track (right edge) ── */}
      <div className="atm-progress-track">
        <div className="atm-progress-fill" style={{ height: `${progressPct}%` }} />
        {prayers.map((p, i) => (
          <div
            key={p}
            className={`atm-progress-pip ${activePrayer === p ? 'active' : ''}`}
            style={{ top: `${(i / 4) * 100}%` }}
            onClick={() => handlePrayerClick(p)}
            title={THEMES[p].name}
          />
        ))}
      </div>

      {/* ── Scroll hint (fades out once user scrolls) ── */}
      <div className="atm-scroll-hint" style={{ opacity: progress < 0.1 ? 1 : 0 }}>
        <div className="atm-scroll-hint__text">Scroll to journey</div>
        <div className="atm-scroll-hint__arrow">↕</div>
      </div>

      {/* ── Info panel (static, centre-left) ── */}
      <div className="atm-info-panel">
        <div className="atm-mosque-info">
          {mosqueName && <div className="atm-mosque-name">{mosqueName}</div>}
          {mosqueCity && <div className="atm-mosque-city">📍 {mosqueCity}</div>}
        </div>
        <div className={`atm-active-prayer ${transitioning ? 'atm-transitioning' : ''}`}>
          <div className="atm-active-arabic" style={{ color: theme.textColor, transition: 'color 1.1s' }}>
            {theme.arabic}
          </div>
          <div className="atm-active-name" style={{ color: theme.textColor, transition: 'color 1.1s' }}>
            {theme.name}
          </div>
          <div className="atm-active-label">{theme.label}</div>
          <div className="atm-active-time" style={{ color: theme.textColor, transition: 'color 1.1s' }}>
            {getTime(activePrayer)}
          </div>
          <div className="atm-active-desc">{theme.description}</div>
        </div>
      </div>

      {/* ── Prayer carousel (static, bottom) ── */}
      <div className="atm-prayer-carousel-wrapper">
        <div className="atm-prayer-carousel" ref={scrollRef}>
          {prayers.map((p) => (
            <PrayerSlide
              key={p}
              prayer={p}
              time={getTime(p)}
              isActive={p === activePrayer}
              onClick={() => handlePrayerClick(p)}
            />
          ))}
        </div>
      </div>
      <div className="atm-instruction">Scroll up / down to shift the sky • Tap a prayer to jump</div>
    </div>
  );
}

// ─── User Bar Component ───────────────────────────────────────────────
interface UserBarProps {
  timings: PrayerTimings | null;
  mosqueName?: string;
  mosqueCity?: string;
  locationLabel?: string;
  onAtmosphereOpen: () => void;
  atmosphereOpen: boolean;
  mosques?: MosqueOption[];
  selectedMosqueId?: number | null;
  onMosqueSelect?: (mosque: MosqueOption) => void;
}

export function UserBar({
  timings, mosqueName, mosqueCity, locationLabel,
  onAtmosphereOpen, atmosphereOpen,
  mosques = [], selectedMosqueId, onMosqueSelect
}: UserBarProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [currentPrayerName, setCurrentPrayerName] = useState('');
  const [nextPrayer, setNextPrayer] = useState<{ name: string; time: string } | null>(null);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const selectorBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!timings) return;
    const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const cur = currentTime.getHours() * 60 + currentTime.getMinutes();
    const schedule = [
      { name: 'Fajr', key: 'fajr', time: timings.fajr },
      { name: 'Dhuhr', key: 'dhuhr', time: timings.dhuhr },
      { name: 'Asr', key: 'asr', time: timings.asr },
      { name: 'Maghrib', key: 'maghrib', time: timings.maghrib },
      { name: 'Isha', key: 'isha', time: timings.isha }
    ].map(p => ({ ...p, minutes: toMin(p.time) })).sort((a, b) => a.minutes - b.minutes);

    let current = schedule[schedule.length - 1];
    let next: typeof schedule[0] | null = null;
    for (let i = 0; i < schedule.length; i++) {
      if (cur >= schedule[i].minutes) { current = schedule[i]; next = schedule[i + 1] || schedule[0]; }
    }
    if (cur < schedule[0].minutes) { current = schedule[schedule.length - 1]; next = schedule[0]; }
    setCurrentPrayerName(current?.name || '');
    setNextPrayer(next ? { name: next.name, time: next.time } : null);
  }, [currentTime, timings]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!selectorOpen) return;
    const handle = (e: MouseEvent) => {
      const target = e.target as Node;
      const btn = selectorBtnRef.current;
      const dropdown = document.getElementById('mosque-selector-dropdown');
      if (!btn?.contains(target) && !dropdown?.contains(target)) {
        setSelectorOpen(false);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [selectorOpen]);

  const openDropdown = () => {
    if (selectorBtnRef.current) {
      const rect = selectorBtnRef.current.getBoundingClientRect();
      setDropdownPos({ top: rect.bottom + 8, left: rect.left });
    }
    setSelectorOpen(!selectorOpen);
  };

  const timeStr = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = currentTime.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <>
      <div className={`user-bar ${atmosphereOpen ? 'user-bar--hidden' : ''}`} id="global-user-bar">
      {/* Left: Location + Mosque Selector */}
      <div className="user-bar__left">
        <div className="user-bar__location">
          <span className="user-bar__loc-icon">📍</span>
          <span className="user-bar__loc-text">{locationLabel || mosqueCity || 'Global'}</span>
        </div>
        {mosqueName && <div className="user-bar__mosque">{mosqueName}</div>}

        {/* Mosque Selector — full-screen backdrop modal */}
        {mosques.length > 0 && (
          <div className="user-bar__selector">
            <button
              ref={selectorBtnRef}
              className="user-bar__selector-btn"
              onClick={() => setSelectorOpen(!selectorOpen)}
              title="Choose default mosque"
            >
              <span>🕌 Change Mosque</span>
              <span className="user-bar__selector-arrow">{selectorOpen ? '▲' : '▼'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Center: Live Clock + Prayer Info */}
      <div className="user-bar__center" onClick={onAtmosphereOpen}
        title="Open Full-Screen Atmosphere" role="button" tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onAtmosphereOpen()}>
        <div className="user-bar__clock">
          <span className="user-bar__time">{timeStr}</span>
          <span className="user-bar__date">{dateStr}</span>
        </div>
        {timings && (
          <div className="user-bar__prayer-info">
            <div className="user-bar__current-prayer">
              <span className="user-bar__prayer-dot" />
              <span className="user-bar__prayer-label">Now:</span>
              <span className="user-bar__prayer-name">{currentPrayerName}</span>
            </div>
            {nextPrayer && (
              <div className="user-bar__next-prayer">
                <span className="user-bar__next-label">Next:</span>
                <span className="user-bar__next-name">{nextPrayer.name}</span>
                <span className="user-bar__next-time">{nextPrayer.time}</span>
              </div>
            )}
          </div>
        )}
        <div className="user-bar__cta">
          <span>Full Sky View</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M7 17L17 7M17 7H7M17 7v10" />
          </svg>
        </div>
      </div>

      {/* Right: Mini timings */}
      {timings && (
        <div className="user-bar__right">
          {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map(p => (
            <div key={p} className={`user-bar__mini-time ${currentPrayerName.toLowerCase() === p ? 'user-bar__mini-time--active' : ''}`}>
              <span className="user-bar__mini-label">{p.charAt(0).toUpperCase() + p.slice(1)}</span>
              <span className="user-bar__mini-value">{timings[p]}</span>
            </div>
          ))}
        </div>
      )}
    </div>

    {/* ── Mosque Selector Full-Screen Modal (rendered outside user-bar) ── */}
    {selectorOpen && (
      <div
        className="mosque-modal-backdrop"
        onClick={() => setSelectorOpen(false)}
      >
        <div
          className="mosque-modal-panel"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="mosque-modal-header">
            <div className="mosque-modal-title">
              <span className="mosque-modal-icon">🕌</span>
              <div>
                <div className="mosque-modal-heading">Select Default Masjid</div>
                <div className="mosque-modal-sub">Prayer times will update to match your selection</div>
              </div>
            </div>
            <button className="mosque-modal-close" onClick={() => setSelectorOpen(false)}>×</button>
          </div>

          {/* Mosque List */}
          <div className="mosque-modal-list">
            {mosques.map(m => {
              const isActive = Number(selectedMosqueId) === Number(m.id);
              return (
                <div
                  key={m.id}
                  className={`mosque-modal-item ${isActive ? 'mosque-modal-item--active' : ''}`}
                  onClick={() => {
                    onMosqueSelect?.(m);
                    setSelectorOpen(false);
                  }}
                >
                  <div className="mosque-modal-item-info">
                    <span className="mosque-modal-item-name">{m.name}</span>
                    <span className="mosque-modal-item-location">📍 {m.city}</span>
                  </div>
                  {isActive && (
                    <span className="mosque-modal-item-check">✓</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    )}
  </>
  );
}
