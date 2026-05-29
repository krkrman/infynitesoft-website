import React, {
  useEffect, useRef, useState, useMemo, useCallback,
  Suspense, createContext, useContext,
} from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Float, Sparkles } from '@react-three/drei';
import {
  motion, AnimatePresence,
  useInView, animate,
} from 'framer-motion';

/* =========================================================
   UTILITIES
   ========================================================= */
const useReducedMotion = () => {
  const [r, setR] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return r;
};

const useIsMobile = () => {
  const [m, setM] = useState(false);
  useEffect(() => {
    const on = () => setM(window.innerWidth < 768);
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return m;
};

const ThemeCtx = createContext({ dark: false, setDark: () => {} });
const TweakCtx = createContext({ mood: 'iridescent', voice: 'editorial', geom: 'knot', accent: '#C9B6E4' });

/* =========================================================
   TWEAKS
   ========================================================= */
const TWEAK_DEFAULTS = { mood: 'iridescent', voice: 'editorial', geom: 'knot' };

const MOODS = {
  iridescent: { name: 'Iridescent', colors: ['#9BB7E8', '#C9B6E4', '#E8C6B0'] },
  aurora:     { name: 'Aurora',     colors: ['#7BD7B3', '#8BC5E8', '#A6B9E0'] },
  ember:      { name: 'Ember',      colors: ['#F5B68C', '#E89A8E', '#D4A88C'] },
  mono:       { name: 'Mono',       colors: ['#3a3a3d', '#8b8b8e', '#cfcfd1'] },
};

function useTweaks(defaults) {
  const [t, setT] = useState(defaults);
  const setTweak = useCallback((key, value) => {
    if (typeof key === 'object') {
      setT(prev => ({ ...prev, ...key }));
    } else {
      setT(prev => ({ ...prev, [key]: value }));
    }
  }, []);
  return [t, setTweak];
}

function TweaksPanel({ children }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onMsg = (e) => {
      const d = e.data || {};
      if (d.type === '__activate_edit_mode') setOpen(true);
      else if (d.type === '__deactivate_edit_mode') setOpen(false);
    };
    window.addEventListener('message', onMsg);
    window.parent?.postMessage({ type: '__edit_mode_available' }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, []);
  if (!open) return null;
  return (
    <div className="twk-panel" role="dialog" aria-label="Tweaks">
      <div className="twk-hd">
        <b>Tweaks</b>
        <button
          className="twk-x"
          onClick={() => {
            setOpen(false);
            window.parent?.postMessage({ type: '__edit_mode_dismissed' }, '*');
          }}
          aria-label="Close"
        >×</button>
      </div>
      <div className="twk-body">{children}</div>
      <style>{`
        .twk-panel {
          position: fixed; right: 18px; bottom: 18px; z-index: 2147483646;
          width: 280px; max-height: calc(100vh - 36px);
          display: flex; flex-direction: column;
          background: rgba(250,250,247,0.86);
          color: #0A0A0B;
          -webkit-backdrop-filter: blur(20px) saturate(160%);
          backdrop-filter: blur(20px) saturate(160%);
          border: 1px solid rgba(230,228,221,0.9);
          border-radius: 14px;
          box-shadow: 0 1px 0 rgba(255,255,255,.6) inset, 0 12px 36px rgba(0,0,0,0.14);
          font: 12px/1.4 'Inter', system-ui, sans-serif;
          overflow: hidden;
          cursor: auto;
        }
        html.dark .twk-panel { background: rgba(18,18,20,0.86); color: #F2F1EC; border-color: rgba(40,40,42,0.9); }
        .twk-hd { display: flex; align-items: center; justify-content: space-between; padding: 12px 10px 10px 16px; }
        .twk-hd b { font-size: 12.5px; font-weight: 600; letter-spacing: 0.01em; }
        .twk-x { width: 24px; height: 24px; border-radius: 6px; border: 0; background: transparent; cursor: pointer; color: inherit; opacity: 0.55; font-size: 16px; line-height: 1; }
        .twk-x:hover { background: rgba(0,0,0,0.06); opacity: 1; }
        html.dark .twk-x:hover { background: rgba(255,255,255,0.08); }
        .twk-body { padding: 4px 16px 18px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; }
        .twk-section { font-size: 10px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.55; margin-top: 4px; }
        .twk-row { display: flex; flex-direction: column; gap: 6px; }
        .twk-label { font-size: 11.5px; opacity: 0.75; display: flex; justify-content: space-between; }
        .twk-label em { font-style: normal; opacity: 0.65; font-weight: 500; }
        .twk-seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3px; padding: 3px; border-radius: 9px; background: rgba(0,0,0,0.05); }
        html.dark .twk-seg { background: rgba(255,255,255,0.07); }
        .twk-seg button { appearance: none; border: 0; background: transparent; color: inherit; font: 500 11.5px/1 'Inter', system-ui, sans-serif; padding: 7px 6px; border-radius: 7px; cursor: pointer; transition: all .2s ease-out; }
        .twk-seg button:hover { background: rgba(0,0,0,0.05); }
        html.dark .twk-seg button:hover { background: rgba(255,255,255,0.06); }
        .twk-seg button[data-on="1"] { background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
        html.dark .twk-seg button[data-on="1"] { background: #2a2a2c; }
        .twk-swatches { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
        .twk-sw { aspect-ratio: 1.6/1; border-radius: 9px; cursor: pointer; padding: 0; border: 1.5px solid transparent; position: relative; overflow: hidden; transition: transform .2s ease-out, border-color .2s ease-out; }
        .twk-sw:hover { transform: translateY(-1px); }
        .twk-sw[data-on="1"] { border-color: #0A0A0B; }
        html.dark .twk-sw[data-on="1"] { border-color: #F2F1EC; }
        .twk-sw .sw-name { position: absolute; left: 6px; bottom: 4px; font-size: 9.5px; font-weight: 600; letter-spacing: 0.04em; mix-blend-mode: difference; color: #fff; }
        .twk-geom { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .twk-geom button { aspect-ratio: 1/1; border-radius: 10px; border: 1px solid rgba(0,0,0,0.08); background: rgba(255,255,255,0.6); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all .2s ease-out; padding: 0; }
        html.dark .twk-geom button { background: rgba(255,255,255,0.04); border-color: rgba(255,255,255,0.08); }
        .twk-geom button:hover { transform: translateY(-1px); }
        .twk-geom button[data-on="1"] { border-color: currentColor; background: rgba(0,0,0,0.04); }
        html.dark .twk-geom button[data-on="1"] { background: rgba(255,255,255,0.08); }
        .twk-geom span { font-size: 9.5px; opacity: 0.7; margin-top: 4px; }
      `}</style>
    </div>
  );
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="twk-seg">
      {options.map(o => (
        <button key={o.value} data-on={value === o.value ? '1' : '0'} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

function MoodSwatches({ value, onChange }) {
  return (
    <div className="twk-swatches">
      {Object.entries(MOODS).map(([k, v]) => (
        <button
          key={k}
          className="twk-sw"
          data-on={value === k ? '1' : '0'}
          onClick={() => onChange(k)}
          aria-label={v.name}
          style={{ background: `linear-gradient(110deg, ${v.colors[0]}, ${v.colors[1]} 50%, ${v.colors[2]})` }}
          title={v.name}
        >
          <span className="sw-name">{v.name}</span>
        </button>
      ))}
    </div>
  );
}

function GeomPicker({ value, onChange }) {
  const opts = [
    {
      v: 'knot', label: 'Knot',
      svg: (<svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 20c0-6 5-10 12-10s12 4 12 10-5 10-12 10S8 26 8 20zM12 14c4 6 12 8 16 12M28 14c-4 6-12 8-16 12"/></svg>),
    },
    {
      v: 'ribbon', label: 'Ribbon',
      svg: (<svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M6 20c0-5 4-8 8-8s6 3 6 8-2 8-6 8-8-3-8-8zM34 20c0-5-4-8-8-8s-6 3-6 8 2 8 6 8 8-3 8-8z"/></svg>),
    },
    {
      v: 'crystal', label: 'Crystal',
      svg: (<svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M20 6l12 8v12L20 34 8 26V14L20 6zM8 14l12 8 12-8M20 22v12"/></svg>),
    },
  ];
  return (
    <div className="twk-geom">
      {opts.map(o => (
        <button key={o.v} data-on={value === o.v ? '1' : '0'} onClick={() => onChange(o.v)} title={o.label}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {o.svg}
            <span>{o.label}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

/* =========================================================
   CUSTOM CURSOR
   ========================================================= */
function useCursor() {
  useEffect(() => {
    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (!dot || !ring) return;
    let x = window.innerWidth / 2, y = window.innerHeight / 2;
    let rx = x, ry = y;
    let raf;
    const onMove = (e) => {
      x = e.clientX; y = e.clientY;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    };
    const tick = () => {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };
    const over = (e) => {
      if (e.target.closest('a, button, [data-cursor="hover"], input, select, textarea, [role="button"]')) {
        ring.classList.add('is-hover');
      }
    };
    const out = (e) => {
      if (!e.relatedTarget || !e.relatedTarget.closest?.('a, button, [data-cursor="hover"], input, select, textarea, [role="button"]')) {
        ring.classList.remove('is-hover');
      }
    };
    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseover', over);
    document.addEventListener('mouseout', out);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseover', over);
      document.removeEventListener('mouseout', out);
      cancelAnimationFrame(raf);
    };
  }, []);
}

/* =========================================================
   MAGNETIC BUTTON
   ========================================================= */
function Magnetic({ children, strength = 0.35, className = '', as: As = 'button', ...rest }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const el = ref.current;
    if (!el) return;
    const on = (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * strength;
      const dy = (e.clientY - (r.top + r.height / 2)) * strength;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const off = () => { el.style.transform = ''; };
    el.addEventListener('mousemove', on);
    el.addEventListener('mouseleave', off);
    return () => { el.removeEventListener('mousemove', on); el.removeEventListener('mouseleave', off); };
  }, [strength, reduced]);
  return <As ref={ref} className={`transition-transform duration-300 ease-out ${className}`} {...rest}>{children}</As>;
}

/* =========================================================
   NAV
   ========================================================= */
function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const { dark, setDark } = useContext(ThemeCtx);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${scrolled ? 'glass' : ''}`}>
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 h-[68px] flex items-center justify-between">
        <a href="#top" className="flex items-center gap-2 group" data-cursor="hover">
          <span className="iridescent-text text-2xl leading-none transition-transform duration-700 ease-out group-hover:rotate-180 inline-block">∞</span>
          <span className="text-[15px] tracking-tight font-medium">infynitesoft</span>
        </a>
        <div className="hidden md:flex items-center gap-8 text-[13.5px] text-neutral-700 dark:text-neutral-300">
          {['Services', 'Work', 'Process', 'About', 'Contact'].map(l => (
            <a key={l} href={`#${l.toLowerCase()}`} className="relative hover:text-ink dark:hover:text-paper transition-colors" data-cursor="hover">
              {l}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setDark(d => !d)}
            className="w-9 h-9 rounded-full hairline flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Toggle dark mode"
            data-cursor="hover"
          >
            {dark ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>
          <Magnetic
            as="a"
            href="#contact"
            className="hidden sm:inline-flex items-center gap-2 h-9 px-4 rounded-full bg-ink text-paper dark:bg-paper dark:text-ink text-[13px] font-medium hover:opacity-90"
            data-cursor="hover"
          >
            Start a project
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
          </Magnetic>
        </div>
      </div>
    </nav>
  );
}

/* =========================================================
   HERO 3D
   ========================================================= */
function IridescentKnot({ scrollRef, geom = 'knot' }) {
  const ref = useRef();
  const { mouse } = useThree();
  const reduced = useReducedMotion();

  const ribbonGeo = useMemo(() => {
    const pts = [];
    const N = 220;
    const a = 1.35;
    for (let i = 0; i < N; i++) {
      const tt = (i / N) * Math.PI * 2;
      const denom = 1 + Math.sin(tt) * Math.sin(tt);
      const x = (a * Math.cos(tt)) / denom;
      const y = (a * Math.sin(tt) * Math.cos(tt)) / denom;
      pts.push(new THREE.Vector3(x, y, Math.sin(tt * 2) * 0.2));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    return new THREE.TubeGeometry(curve, 380, 0.13, 16, true);
  }, []);

  useFrame((state, dt) => {
    if (!ref.current) return;
    const t = state.clock.getElapsedTime();
    const sc = scrollRef?.current ?? 0;
    const targetX = reduced ? 0 : mouse.y * 0.25;
    const targetY = reduced ? 0 : mouse.x * 0.35 + t * 0.12;
    ref.current.rotation.x += (targetX - ref.current.rotation.x) * Math.min(1, dt * 2.4);
    ref.current.rotation.y += (targetY - ref.current.rotation.y) * Math.min(1, dt * 2.4);
    const sShrink = 1 - Math.min(0.55, sc * 0.9);
    ref.current.scale.setScalar(sShrink);
    ref.current.position.x = sc * 1.4;
    ref.current.position.y = -sc * 0.4;
  });

  const material = (
    <meshPhysicalMaterial
      color="#f0eef0"
      roughness={0.12}
      metalness={0.35}
      clearcoat={1}
      clearcoatRoughness={0.08}
      iridescence={1}
      iridescenceIOR={1.4}
      iridescenceThicknessRange={[100, 800]}
      envMapIntensity={1.1}
    />
  );

  return (
    <group ref={ref}>
      {geom === 'knot' && (
        <mesh castShadow>
          <torusKnotGeometry args={[1, 0.32, 220, 28, 2, 3]} />
          {material}
        </mesh>
      )}
      {geom === 'ribbon' && (
        <mesh geometry={ribbonGeo} castShadow>
          {material}
        </mesh>
      )}
      {geom === 'crystal' && (
        <mesh castShadow rotation={[0.2, 0.4, 0]}>
          <icosahedronGeometry args={[1.25, 0]} />
          {material}
        </mesh>
      )}
    </group>
  );
}

function FloatingShapes({ mobile }) {
  const reduced = useReducedMotion();
  if (mobile) return null;
  return (
    <group>
      <Float speed={reduced ? 0 : 1.1} rotationIntensity={0.4} floatIntensity={0.6}>
        <mesh position={[-3.2, 1.2, -2]}>
          <icosahedronGeometry args={[0.6, 0]} />
          <meshBasicMaterial color="#9BB7E8" wireframe transparent opacity={0.18} />
        </mesh>
      </Float>
      <Float speed={reduced ? 0 : 0.9} rotationIntensity={0.3} floatIntensity={0.7}>
        <mesh position={[3.5, -1.4, -3]} rotation={[0.5, 0.7, 0]}>
          <torusGeometry args={[0.7, 0.04, 16, 64]} />
          <meshBasicMaterial color="#C9B6E4" transparent opacity={0.25} />
        </mesh>
      </Float>
      <Float speed={reduced ? 0 : 1.3} rotationIntensity={0.5} floatIntensity={0.5}>
        <mesh position={[2.4, 1.8, -2.5]} rotation={[0.4, 0.4, 0.4]}>
          <boxGeometry args={[0.45, 0.45, 0.45]} />
          <meshBasicMaterial color="#E8C6B0" wireframe transparent opacity={0.22} />
        </mesh>
      </Float>
      <Float speed={reduced ? 0 : 1.0} rotationIntensity={0.3} floatIntensity={0.5}>
        <mesh position={[-3.8, -1.6, -1.5]}>
          <sphereGeometry args={[0.5, 12, 8]} />
          <meshBasicMaterial color="#9BB7E8" wireframe transparent opacity={0.14} />
        </mesh>
      </Float>
    </group>
  );
}

function HeroScene({ scrollRef, mobile, geom, accent }) {
  return (
    <Canvas
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 4.2], fov: 42 }}
    >
      <color attach="background" args={['transparent']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1.2} />
      <directionalLight position={[-5, -3, -2]} intensity={0.45} color={accent} />
      <Suspense fallback={null}>
        <Environment preset="studio" />
        <IridescentKnot scrollRef={scrollRef} geom={geom} />
        <FloatingShapes mobile={mobile} />
        <Sparkles count={mobile ? 80 : 320} size={2} scale={[8, 5, 4]} speed={0.25} opacity={0.55} color={accent} />
      </Suspense>
    </Canvas>
  );
}

/* =========================================================
   HERO SECTION
   ========================================================= */
function Hero() {
  const scrollRef = useRef(0);
  const mobile = useIsMobile();
  const { geom, accent } = useContext(TweakCtx);
  useEffect(() => {
    const on = () => {
      const h = window.innerHeight;
      scrollRef.current = Math.min(1, Math.max(0, window.scrollY / h));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <section id="top" className="relative pt-32 md:pt-40 pb-24 md:pb-32 overflow-hidden">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 grid grid-cols-1 md:grid-cols-12 gap-10 items-center relative">
        <div className="md:col-span-7 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
            className="inline-flex items-center gap-2 mono text-[11px] tracking-[0.18em] uppercase text-mute mb-6"
          >
            <span className="w-1.5 h-1.5 rounded-full iridescent-bg"></span>
            Software studio — est. 2018
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1], delay: 0.05 }}
            className="serif text-[clamp(3rem,7.5vw,7rem)] leading-[0.95] tracking-tight"
          >
            We build the <em className="not-italic iridescent-text">software</em> that builds the future.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1], delay: 0.18 }}
            className="mt-6 md:mt-8 max-w-xl text-[15px] md:text-[16.5px] leading-relaxed text-neutral-700 dark:text-neutral-300"
          >
            Web · Mobile · IoT · Embedded · 3D Experiences — engineered with restraint, shipped with intent.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1], delay: 0.28 }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <Magnetic as="a" href="#work" className="relative inline-flex items-center gap-2 h-11 px-5 rounded-full text-[13.5px] font-medium text-ink overflow-hidden iridescent-bg" data-cursor="hover">
              <span className="relative z-10">See our work</span>
              <svg className="relative z-10" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
            </Magnetic>
            <Magnetic as="a" href="#contact" className="inline-flex items-center gap-2 h-11 px-5 rounded-full hairline text-[13.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10" data-cursor="hover">
              Book a call
            </Magnetic>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
            className="mt-14 flex items-center gap-6 mono text-[11px] uppercase tracking-[0.18em] text-mute"
          >
            <span>Trusted by</span>
            <span className="opacity-70">Helios</span>
            <span className="opacity-70">Northwind</span>
            <span className="opacity-70">Atlas</span>
            <span className="opacity-70 hidden md:inline">Vantage</span>
          </motion.div>
        </div>
        <div className="md:col-span-5 relative h-[420px] md:h-[560px]">
          <div className="absolute inset-0 -mr-10 md:-mr-32">
            <HeroScene scrollRef={scrollRef} mobile={mobile} geom={geom} accent={accent} />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-[20%] -left-20 w-96 h-96 rounded-full blur-3xl opacity-[0.08]" style={{ background: 'radial-gradient(circle, #9BB7E8, transparent 70%)' }}></div>
        <div className="absolute bottom-[10%] right-[10%] w-[28rem] h-[28rem] rounded-full blur-3xl opacity-[0.07]" style={{ background: 'radial-gradient(circle, #E8C6B0, transparent 70%)' }}></div>
      </div>
    </section>
  );
}

/* =========================================================
   SERVICES
   ========================================================= */
const SERVICES = [
  {
    id: 'web', title: 'Web Development',
    blurb: 'Performant, accessible web experiences built on a modern stack.',
    bullets: ['SSR & edge-first architecture', 'Design-systems & component libraries', 'Headless CMS integrations'],
    stack: ['Next.js', 'React', 'TypeScript', 'Tailwind'],
  },
  {
    id: 'mobile', title: 'Mobile Development',
    blurb: 'Native-feel apps across iOS, Android and the web from one codebase.',
    bullets: ['React Native & Swift / Kotlin', 'Offline-first sync engines', 'App Store / Play release pipelines'],
    stack: ['React Native', 'Swift', 'Kotlin', 'Expo'],
  },
  {
    id: 'embedded', title: 'Embedded Systems',
    blurb: 'Firmware and low-level software for purpose-built hardware.',
    bullets: ['ARM Cortex, ESP32, RISC-V', 'RTOS & bare-metal drivers', 'Power-budget engineering'],
    stack: ['C/C++', 'Rust', 'Zephyr', 'FreeRTOS'],
  },
  {
    id: 'iot', title: 'IoT Solutions',
    blurb: 'End-to-end fleets — device, gateway, cloud, and ops.',
    bullets: ['MQTT / LoRaWAN telemetry', 'OTA update infrastructure', 'Edge analytics'],
    stack: ['AWS IoT', 'Azure IoT', 'MQTT', 'InfluxDB'],
  },
  {
    id: 'smart', title: 'Smart Systems',
    blurb: 'On-device intelligence: vision, anomaly detection, automation.',
    bullets: ['Edge ML & TinyML', 'Computer vision pipelines', 'Sensor fusion'],
    stack: ['PyTorch', 'ONNX', 'OpenCV', 'TensorRT'],
  },
  {
    id: '3d', title: '3D Web Experiences',
    blurb: 'Real-time 3D for product, marketing and configurators.',
    bullets: ['WebGL / WebGPU pipelines', 'Custom shaders & post-FX', 'GLTF authoring & optimization'],
    stack: ['Three.js', 'R3F', 'GLSL', 'Blender'],
  },
];

function ServiceIcon({ id, className = 'w-7 h-7' }) {
  const stroke = 'currentColor';
  switch (id) {
    case 'web': return (
      <svg className={className} viewBox="0 0 32 32" fill="none" stroke={stroke} strokeWidth="1.2">
        <rect x="3" y="6" width="26" height="20" rx="2"/><path d="M3 11h26"/>
        <circle cx="6.5" cy="8.5" r="0.6" fill={stroke}/><circle cx="9" cy="8.5" r="0.6" fill={stroke}/>
        <path d="M9 16h7M9 20h11M9 24h5"/>
      </svg>
    );
    case 'mobile': return (
      <svg className={className} viewBox="0 0 32 32" fill="none" stroke={stroke} strokeWidth="1.2">
        <rect x="10" y="3" width="12" height="26" rx="2.5"/><path d="M14 6h4"/>
        <circle cx="16" cy="25" r="0.8" fill={stroke}/><path d="M13 10h6M13 13h4"/>
      </svg>
    );
    case 'embedded': return (
      <svg className={className} viewBox="0 0 32 32" fill="none" stroke={stroke} strokeWidth="1.2">
        <rect x="8" y="8" width="16" height="16" rx="1.5"/><rect x="12" y="12" width="8" height="8" rx="0.5"/>
        <path d="M11 5v3M14 5v3M18 5v3M21 5v3M11 24v3M14 24v3M18 24v3M21 24v3M5 11h3M5 14h3M5 18h3M5 21h3M24 11h3M24 14h3M24 18h3M24 21h3"/>
      </svg>
    );
    case 'iot': return (
      <svg className={className} viewBox="0 0 32 32" fill="none" stroke={stroke} strokeWidth="1.2">
        <circle cx="16" cy="16" r="2"/><path d="M11 16a5 5 0 0 1 10 0"/>
        <path d="M7 16a9 9 0 0 1 18 0"/><path d="M3 16a13 13 0 0 1 26 0"/>
      </svg>
    );
    case 'smart': return (
      <svg className={className} viewBox="0 0 32 32" fill="none" stroke={stroke} strokeWidth="1.2">
        <circle cx="16" cy="14" r="6"/><circle cx="16" cy="14" r="2" fill={stroke}/>
        <path d="M10 20l-3 8M22 20l3 8M16 20v8"/>
      </svg>
    );
    case '3d': return (
      <svg className={className} viewBox="0 0 32 32" fill="none" stroke={stroke} strokeWidth="1.2">
        <path d="M16 4l11 6.5v11L16 28 5 21.5v-11L16 4z"/>
        <path d="M5 10.5L16 17l11-6.5M16 17v11"/>
      </svg>
    );
    default: return null;
  }
}

function ServiceCard({ s, i }) {
  const ref = useRef(null);
  const [flipped, setFlipped] = useState(false);
  const reduced = useReducedMotion();
  const onMove = (e) => {
    if (reduced) return;
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 8}deg) rotateY(${(px - 0.5) * 8}deg)`;
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  };
  const onLeave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6, delay: i * 0.05, ease: [0.2, 0.7, 0.2, 1] }}
      className="relative"
    >
      <div className="tilt-wrap" style={{ perspective: 900 }}>
        <div
          ref={ref}
          onMouseMove={onMove}
          onMouseLeave={onLeave}
          className="tilt-card relative bg-card dark:bg-[#121214] hairline rounded-2xl p-7 md:p-8 h-full overflow-hidden"
          data-cursor="hover"
        >
          <div className="gloss"></div>
          {!flipped ? (
            <div className="relative">
              <div className="flex items-start justify-between mb-12">
                <div className="w-12 h-12 rounded-xl hairline flex items-center justify-center text-ink dark:text-paper">
                  <ServiceIcon id={s.id} className="w-6 h-6" />
                </div>
                <span className="mono text-[10.5px] uppercase tracking-[0.18em] text-mute">0{i + 1}</span>
              </div>
              <h3 className="text-[20px] md:text-[22px] tracking-tight font-medium">{s.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-mute dark:text-neutral-400 max-w-[28ch]">{s.blurb}</p>
              <button
                onClick={() => setFlipped(true)}
                className="mt-8 inline-flex items-center gap-2 text-[13px] font-medium group/btn"
                data-cursor="hover"
              >
                Learn more
                <span className="inline-block transition-transform duration-300 group-hover/btn:translate-x-1">→</span>
              </button>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="relative">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-[18px] tracking-tight font-medium">{s.title}</h3>
                <button onClick={() => setFlipped(false)} className="text-mute hover:text-ink dark:hover:text-paper text-[12px]" data-cursor="hover">← back</button>
              </div>
              <ul className="space-y-2 text-[13.5px]">
                {s.bullets.map((b, j) => (
                  <li key={j} className="flex items-start gap-2 text-neutral-700 dark:text-neutral-300">
                    <span className="mt-2 w-1 h-1 rounded-full iridescent-bg shrink-0"></span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 pt-5 border-t border-hair dark:border-[#1e1e20]">
                <div className="mono text-[10px] uppercase tracking-[0.18em] text-mute mb-3">Tech</div>
                <div className="flex flex-wrap gap-1.5">
                  {s.stack.map(t => (
                    <span key={t} className="px-2.5 py-1 rounded-full hairline text-[11.5px] text-neutral-700 dark:text-neutral-300">{t}</span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function Services() {
  return (
    <section id="services" className="relative py-24 md:py-32">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10">
        <div className="flex items-end justify-between flex-wrap gap-6 mb-14 md:mb-20">
          <div>
            <div className="mono text-[11px] uppercase tracking-[0.18em] text-mute mb-4">— Services</div>
            <h2 className="serif text-[clamp(2.2rem,5vw,4.2rem)] leading-[1.02] tracking-tight max-w-[14ch]">
              What we craft.
            </h2>
          </div>
          <p className="max-w-sm text-[14.5px] leading-relaxed text-neutral-700 dark:text-neutral-300">
            Six disciplines, one studio. We engineer software that holds up — from silicon to screen.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SERVICES.map((s, i) => <ServiceCard key={s.id} s={s} i={i} />)}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   PROCESS — scroll-driven 3D sequence
   ========================================================= */
const STAGES = [
  { title: 'Discover', body: 'We dig in. Research, audits, stakeholder workshops, an honest roadmap.' },
  { title: 'Design', body: 'Architecture and interface, in lockstep. Prototypes you can actually feel.' },
  { title: 'Build', body: 'Ship small, ship often. Tested, observable, on-budget engineering.' },
  { title: 'Launch', body: 'Release, measure, iterate. We stay on the line long after go-live.' },
];

function ProcessShape({ progress }) {
  const grpRef = useRef();
  const wireRef = useRef();
  const meshRef = useRef();
  const partsRef = useRef();
  const reduced = useReducedMotion();
  useFrame((state, dt) => {
    const t = state.clock.getElapsedTime();
    const p = progress.current;
    if (grpRef.current && !reduced) {
      grpRef.current.rotation.y += dt * 0.15;
      grpRef.current.rotation.x = Math.sin(t * 0.3) * 0.1;
    }
    const s0 = THREE.MathUtils.clamp(1 - Math.abs(p - 0), 0, 1);
    const s1 = THREE.MathUtils.clamp(1 - Math.abs(p - 1), 0, 1);
    const s2 = THREE.MathUtils.clamp(1 - Math.abs(p - 2), 0, 1);
    const s3 = THREE.MathUtils.clamp(1 - Math.abs(p - 3), 0, 1);
    if (wireRef.current) {
      wireRef.current.scale.setScalar(Math.max(0.001, s0 * 1 + s1 * 0.7));
      wireRef.current.material.opacity = (s0 + s1) * 0.85;
    }
    if (meshRef.current) {
      meshRef.current.scale.setScalar(Math.max(0.001, s1 * 0.4 + s2 * 1.05 + s3 * 0.8));
      meshRef.current.material.opacity = s2 + s3 * 0.9;
    }
    if (partsRef.current) {
      partsRef.current.scale.setScalar(1 + s3 * 1.6);
      partsRef.current.material.opacity = s3 * 0.9;
    }
  });
  return (
    <group ref={grpRef}>
      <mesh ref={wireRef}>
        <icosahedronGeometry args={[1.2, 2]} />
        <meshBasicMaterial color="#9BB7E8" wireframe transparent opacity={0.85} />
      </mesh>
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[1.05, 3]} />
        <meshPhysicalMaterial color="#f0eef0" roughness={0.1} metalness={0.4} clearcoat={1} iridescence={1} iridescenceIOR={1.35} iridescenceThicknessRange={[100, 700]} transparent opacity={0} />
      </mesh>
      <points ref={partsRef}>
        <sphereGeometry args={[1.3, 24, 24]} />
        <pointsMaterial color="#E8C6B0" size={0.04} sizeAttenuation transparent opacity={0} />
      </points>
    </group>
  );
}

function ProcessScene({ progressRef }) {
  return (
    <Canvas gl={{ antialias: true, alpha: true }} dpr={[1, 1.5]} camera={{ position: [0, 0, 3.6], fov: 42 }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 4, 4]} intensity={1.1} />
      <directionalLight position={[-3, -2, -2]} intensity={0.4} color="#C9B6E4" />
      <Suspense fallback={null}>
        <Environment preset="studio" />
        <ProcessShape progress={progressRef} />
      </Suspense>
    </Canvas>
  );
}

function Process() {
  const wrapRef = useRef(null);
  const progressRef = useRef(0);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = wrapRef.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const passed = Math.min(total, Math.max(0, -r.top));
      const p = total > 0 ? passed / total : 0;
      progressRef.current = p * 3;
      setActive(Math.min(3, Math.max(0, Math.round(p * 3))));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);
  return (
    <section id="process" className="relative">
      <div ref={wrapRef} className="relative" style={{ height: '320vh' }}>
        <div className="sticky top-0 h-screen flex items-center overflow-hidden">
          <div className="max-w-[1200px] mx-auto px-6 md:px-10 w-full grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
            <div className="md:col-span-6 order-2 md:order-1">
              <div className="mono text-[11px] uppercase tracking-[0.18em] text-mute mb-4">— Process</div>
              <h2 className="serif text-[clamp(2rem,4.5vw,3.6rem)] leading-[1.02] tracking-tight mb-10">
                From discovery to launch, one continuous shape.
              </h2>
              <ol className="space-y-5">
                {STAGES.map((s, i) => (
                  <li key={s.title} className="relative flex gap-5 items-start">
                    <div className="mono text-[11px] text-mute w-8 pt-1">0{i + 1}</div>
                    <motion.div
                      animate={{ opacity: active === i ? 1 : 0.32 }}
                      transition={{ duration: 0.4 }}
                      className="flex-1"
                    >
                      <div className="text-[18px] md:text-[20px] tracking-tight font-medium">{s.title}</div>
                      <div className="text-[13.5px] md:text-[14px] text-neutral-700 dark:text-neutral-300 mt-1 max-w-md leading-relaxed">{s.body}</div>
                    </motion.div>
                    <div className="w-12 h-px self-center bg-hair dark:bg-[#1e1e20] relative overflow-hidden">
                      <motion.div
                        animate={{ scaleX: active === i ? 1 : 0 }}
                        transition={{ duration: 0.5 }}
                        style={{ originX: 0 }}
                        className="absolute inset-0 iridescent-bg"
                      />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="md:col-span-6 order-1 md:order-2 relative h-[360px] md:h-[560px]">
              <ProcessScene progressRef={progressRef} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   WORK / PORTFOLIO
   ========================================================= */
const WORK = [
  { name: 'Helios IoT', outcome: 'Solar fleet telemetry across 14 sites — 99.97% device uptime.', tags: ['IoT', 'Edge', 'Dashboards'], hue: 215 },
  { name: 'Northwind Mobile', outcome: 'Cross-platform field-ops app shipped in 11 weeks.', tags: ['Mobile', 'Offline-first'], hue: 270 },
  { name: 'Atlas 3D Configurator', outcome: '+38% conversion on a real-time furniture configurator.', tags: ['3D', 'WebGPU'], hue: 25 },
  { name: 'Vantage Embedded', outcome: 'Custom Zephyr firmware for a precision agriculture sensor.', tags: ['Embedded', 'Rust'], hue: 145 },
  { name: 'Lumen Smart Home', outcome: 'On-device vision for ambient lighting that learns rooms.', tags: ['Edge ML', 'TinyML'], hue: 195 },
  { name: 'Orion Web Platform', outcome: 'Rebuilt a SaaS frontend — TTI down 4.2s → 0.8s.', tags: ['Web', 'Perf'], hue: 305 },
];

function WorkCard({ w, i }) {
  const imgRef = useRef(null);
  const onMove = (e) => {
    const el = imgRef.current; if (!el) return;
    const r = el.parentElement.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translate(${px * 14}px, ${py * 10}px) scale(1.05)`;
  };
  const onLeave = () => { if (imgRef.current) imgRef.current.style.transform = ''; };
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay: i * 0.04, ease: [0.2, 0.7, 0.2, 1] }}
      className="shrink-0 w-[78vw] sm:w-[420px] md:w-[460px] snap-start"
    >
      <div
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        className="group bg-card dark:bg-[#121214] hairline rounded-2xl overflow-hidden hover:-translate-y-1 transition-transform duration-500"
        data-cursor="hover"
      >
        <div className="relative aspect-[4/3] overflow-hidden">
          <div
            ref={imgRef}
            className="absolute inset-0 transition-transform duration-500 ease-out"
            style={{ background: `linear-gradient(135deg, hsl(${w.hue} 45% 78%), hsl(${(w.hue + 40) % 360} 35% 88%) 60%, hsl(${(w.hue + 80) % 360} 40% 80%))` }}
          >
            <svg className="absolute inset-0 w-full h-full opacity-30 mix-blend-overlay" viewBox="0 0 400 300" preserveAspectRatio="none">
              <defs>
                <pattern id={`g-${i}`} width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.6"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#g-${i})`} />
            </svg>
            <div className="absolute inset-0 flex items-end p-5">
              <div className="mono text-[10px] uppercase tracking-[0.2em] text-white/85">case study · 0{i + 1}</div>
            </div>
          </div>
        </div>
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-[17px] font-medium tracking-tight">{w.name}</h3>
            <span className="text-mute group-hover:translate-x-1 transition-transform duration-300">↗</span>
          </div>
          <p className="mt-1.5 text-[13.5px] text-neutral-700 dark:text-neutral-300 leading-relaxed">{w.outcome}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {w.tags.map(t => (
              <span key={t} className="px-2.5 py-1 rounded-full hairline text-[11px] text-mute">{t}</span>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function Work() {
  return (
    <section id="work" className="relative py-24 md:py-32 overflow-hidden">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 mb-12 md:mb-16">
        <div className="flex items-end justify-between flex-wrap gap-6">
          <div>
            <div className="mono text-[11px] uppercase tracking-[0.18em] text-mute mb-4">— Selected work</div>
            <h2 className="serif text-[clamp(2.2rem,5vw,4.2rem)] leading-[1.02] tracking-tight max-w-[18ch]">
              A small studio. <em className="iridescent-text not-italic">Big</em> outcomes.
            </h2>
          </div>
          <a href="#contact" className="text-[13px] font-medium hairline rounded-full h-10 px-4 inline-flex items-center hover:bg-black/5 dark:hover:bg-white/10" data-cursor="hover">All projects →</a>
        </div>
      </div>
      <div className="relative">
        <div className="overflow-x-auto no-scrollbar snap-x snap-mandatory">
          <div className="flex gap-5 px-6 md:px-10 pb-4" style={{ width: 'max-content' }}>
            {WORK.map((w, i) => <WorkCard key={w.name} w={w} i={i} />)}
            <div className="shrink-0 w-6"></div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   ABOUT
   ========================================================= */
function InfinityRibbon() {
  const ref = useRef();
  const reduced = useReducedMotion();
  const geometry = useMemo(() => {
    const pts = [];
    const N = 280;
    const a = 1.2;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const x = (a * Math.cos(t)) / denom;
      const y = (a * Math.sin(t) * Math.cos(t)) / denom;
      pts.push(new THREE.Vector3(x, y, Math.sin(t * 2) * 0.18));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    return new THREE.TubeGeometry(curve, 480, 0.07, 16, true);
  }, []);
  useFrame((state, dt) => {
    if (!ref.current) return;
    if (!reduced) {
      ref.current.rotation.y += dt * 0.25;
      ref.current.rotation.x = Math.sin(state.clock.getElapsedTime() * 0.4) * 0.15;
    }
  });
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshPhysicalMaterial color="#f3f1f3" roughness={0.12} metalness={0.5} clearcoat={1} iridescence={1} iridescenceIOR={1.4} iridescenceThicknessRange={[120, 820]} envMapIntensity={1.2} />
    </mesh>
  );
}

function InfinityScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 3.6], fov: 40 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 3, 4]} intensity={1.1} />
      <directionalLight position={[-4, -2, -2]} intensity={0.45} color="#C9B6E4" />
      <Suspense fallback={null}>
        <Environment preset="studio" />
        <InfinityRibbon />
      </Suspense>
    </Canvas>
  );
}

function StatCounter({ value, suffix = '', label }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-30px' });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, {
      duration: 1.6, ease: [0.2, 0.7, 0.2, 1],
      onUpdate: (v) => setN(v),
    });
    return () => controls.stop();
  }, [inView, value]);
  return (
    <div ref={ref}>
      <div className="serif text-[clamp(2.4rem,5vw,3.8rem)] leading-none tracking-tight">
        {Math.round(n)}{suffix}
      </div>
      <div className="mt-2 text-[12px] uppercase tracking-[0.18em] mono text-mute">{label}</div>
    </div>
  );
}

function About() {
  return (
    <section id="about" className="relative py-24 md:py-36">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-16 items-center">
        <div className="md:col-span-6">
          <div className="mono text-[11px] uppercase tracking-[0.18em] text-mute mb-4">— About</div>
          <h2 className="serif text-[clamp(2.2rem,5vw,4.2rem)] leading-[1.02] tracking-tight">
            Small team. Long horizons. Real software.
          </h2>
          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-neutral-700 dark:text-neutral-300">
            We're an independent software studio working with founders, R&amp;D groups and product teams. We say no often so the work we say yes to gets the attention it needs. Engineering as a craft, not a commodity.
          </p>
          <div className="mt-12 grid grid-cols-2 gap-y-10 gap-x-8 max-w-md">
            <StatCounter value={50} suffix="+" label="Projects shipped" />
            <StatCounter value={12} label="Countries served" />
            <StatCounter value={8} label="Years in studio" />
            <StatCounter value={98} suffix="%" label="Client retention" />
          </div>
        </div>
        <div className="md:col-span-6 relative h-[420px] md:h-[560px]">
          <InfinityScene />
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-10 rounded-full blur-3xl opacity-[0.10]" style={{ background: 'radial-gradient(circle, #C9B6E4, transparent 70%)' }}></div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   TESTIMONIALS
   ========================================================= */
const QUOTES = [
  { quote: "They engineer like the work is theirs — and ship like a deadline depends on it.", author: "Mira Hadid", role: "CTO, Helios Energy" },
  { quote: "Honestly the calmest, most precise build process we've ever been through.", author: "Tomás Reyes", role: "Head of Product, Northwind" },
  { quote: "Infynitesoft turned a 3D pitch into a real configurator in six weeks. Felt unfair.", author: "Anya Pavlovic", role: "Founder, Atlas Studio" },
];

function Testimonials() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((v) => (v + 1) % QUOTES.length), 6000);
    return () => clearTimeout(t);
  }, [i, paused]);
  return (
    <section className="relative py-24 md:py-32 overflow-hidden">
      <div className="max-w-[1100px] mx-auto px-6 md:px-10">
        <div className="mono text-[11px] uppercase tracking-[0.18em] text-mute mb-10">— What clients say</div>
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="relative min-h-[260px] md:min-h-[220px]"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <blockquote className="serif italic text-[clamp(1.6rem,3.6vw,2.6rem)] leading-[1.18] tracking-tight max-w-4xl">
                "{QUOTES[i].quote}"
              </blockquote>
              <div className="mt-8 flex items-center gap-4">
                <div
                  className="w-11 h-11 rounded-full hairline"
                  style={{ background: `linear-gradient(135deg, hsl(${i * 70} 40% 80%), hsl(${i * 70 + 60} 35% 88%))` }}
                ></div>
                <div>
                  <div className="text-[14px] font-medium tracking-tight">{QUOTES[i].author}</div>
                  <div className="text-[12.5px] text-mute">{QUOTES[i].role}</div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-10 flex items-center gap-2">
          {QUOTES.map((_, j) => (
            <button
              key={j}
              onClick={() => setI(j)}
              aria-label={`Quote ${j + 1}`}
              className="h-1 rounded-full transition-all duration-300"
              style={{ width: j === i ? 32 : 10, background: j === i ? 'currentColor' : 'rgba(125,125,128,0.35)' }}
              data-cursor="hover"
            ></button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   CONTACT
   ========================================================= */
function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mono text-[10.5px] uppercase tracking-[0.18em] text-mute block mb-2">{label}</span>
      {children}
    </label>
  );
}

function Contact() {
  const [form, setForm] = useState({ name: '', email: '', type: SERVICES[0].title, message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [burst, setBurst] = useState(false);
  const onChange = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    setBurst(true);
    setTimeout(() => setSubmitted(true), 300);
  };
  return (
    <section id="contact" className="relative py-24 md:py-36 overflow-hidden">
      <div className="max-w-[1100px] mx-auto px-6 md:px-10">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          className="serif text-center text-[clamp(2.4rem,7vw,6rem)] leading-[0.98] tracking-tight max-w-[16ch] mx-auto"
        >
          Let's build something <em className="not-italic iridescent-text">infinite.</em>
        </motion.h2>
        <p className="text-center mt-6 text-[15px] text-neutral-700 dark:text-neutral-300 max-w-lg mx-auto">
          Tell us about the work. We'll get back inside two business days, with a real human and a real plan.
        </p>
        <div className="mt-16 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          <div className="md:col-span-7">
            <AnimatePresence mode="wait">
              {!submitted ? (
                <motion.form
                  key="form"
                  onSubmit={submit}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.4 }}
                  className="space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <Field label="Your name">
                      <input required value={form.name} onChange={onChange('name')} className="field" placeholder="Jane Cooper" />
                    </Field>
                    <Field label="Email">
                      <input required type="email" value={form.email} onChange={onChange('email')} className="field" placeholder="jane@company.com" />
                    </Field>
                  </div>
                  <Field label="Project type">
                    <select value={form.type} onChange={onChange('type')} className="field">
                      {SERVICES.map(s => <option key={s.id}>{s.title}</option>)}
                    </select>
                  </Field>
                  <Field label="Tell us a little about the project">
                    <textarea value={form.message} onChange={onChange('message')} className="field min-h-[120px] resize-y" placeholder="Goals, timeline, anything that helps us scope it well." />
                  </Field>
                  <div className="pt-3 relative">
                    <Magnetic as="button" type="submit" className="relative inline-flex items-center gap-2 h-12 px-6 rounded-full iridescent-bg text-ink text-[14px] font-medium overflow-hidden" data-cursor="hover">
                      <span className="relative z-10">Send message</span>
                      <svg className="relative z-10" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
                    </Magnetic>
                    {burst && (
                      <div className="pointer-events-none absolute left-12 top-1/2 -translate-y-1/2">
                        {Array.from({ length: 14 }).map((_, k) => {
                          const ang = (k / 14) * Math.PI * 2;
                          return (
                            <motion.span
                              key={k}
                              className="absolute w-1.5 h-1.5 rounded-full iridescent-bg"
                              initial={{ x: 0, y: 0, opacity: 1 }}
                              animate={{ x: Math.cos(ang) * 60, y: Math.sin(ang) * 60, opacity: 0 }}
                              transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.form>
              ) : (
                <motion.div
                  key="ok"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="hairline rounded-2xl p-8 bg-card dark:bg-[#121214] relative overflow-hidden"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full iridescent-bg flex items-center justify-center text-ink">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M5 12l5 5L20 7"/></svg>
                    </div>
                    <div>
                      <div className="text-[18px] font-medium tracking-tight">Message sent.</div>
                      <p className="mt-1 text-[14px] text-neutral-700 dark:text-neutral-300 max-w-md leading-relaxed">
                        We've got it. Expect a real reply within two business days — usually faster.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <aside className="md:col-span-5 md:pl-8 md:border-l border-hair dark:border-[#1e1e20]">
            <div className="mono text-[10.5px] uppercase tracking-[0.18em] text-mute mb-3">Direct</div>
            <a href="mailto:hello@infynitesoft.com" className="block text-[18px] tracking-tight font-medium hover:underline" data-cursor="hover">hello@infynitesoft.com</a>
            <a href="tel:+10000000000" className="block mt-1 text-[14.5px] text-mute" data-cursor="hover">+1 (000) 000-0000</a>
            <div className="mt-10 mono text-[10.5px] uppercase tracking-[0.18em] text-mute mb-3">Studio</div>
            <p className="text-[14px] leading-relaxed text-neutral-700 dark:text-neutral-300">Cairo · Berlin · remote-first.<br />Open Monday — Friday, 9–18 local.</p>
            <div className="mt-10 flex items-center gap-3">
              {['Twitter', 'GitHub', 'LinkedIn', 'Dribbble'].map(s => (
                <a key={s} href="#" className="w-9 h-9 rounded-full hairline flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 text-[12px]" data-cursor="hover" aria-label={s}>
                  {s[0]}
                </a>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   FOOTER
   ========================================================= */
function FooterCol({ title, links }) {
  return (
    <div>
      <div className="mono text-[10.5px] uppercase tracking-[0.18em] text-mute mb-4">{title}</div>
      <ul className="space-y-2.5 text-[13.5px]">
        {links.map(l => (
          <li key={l}><a href="#" className="hover:underline" data-cursor="hover">{l}</a></li>
        ))}
      </ul>
    </div>
  );
}

function Footer() {
  return (
    <footer className="relative pt-16 pb-10 border-t border-hair dark:border-[#1e1e20]">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10 md:gap-8">
          <div className="col-span-2 md:col-span-2">
            <a href="#top" className="flex items-center gap-2">
              <span className="iridescent-text text-2xl leading-none">∞</span>
              <span className="text-[15px] tracking-tight font-medium">infynitesoft</span>
            </a>
            <p className="mt-4 max-w-xs text-[13.5px] text-mute leading-relaxed">A software studio engineering things that hold up — across web, mobile, embedded and 3D.</p>
          </div>
          <FooterCol title="Services" links={['Web', 'Mobile', 'Embedded', 'IoT', '3D']} />
          <FooterCol title="Company" links={['About', 'Process', 'Work', 'Careers']} />
          <FooterCol title="Resources" links={['Field notes', 'Open source', 'Press kit']} />
        </div>
        <div className="mt-14 pt-6 border-t border-hair dark:border-[#1e1e20] flex flex-wrap justify-between items-center gap-3 text-[12px] text-mute">
          <div>© 2026 Infynitesoft. Engineering infinite possibilities.</div>
          <div className="flex gap-5">
            <a href="#" className="hover:text-ink dark:hover:text-paper transition-colors" data-cursor="hover">Privacy</a>
            <a href="#" className="hover:text-ink dark:hover:text-paper transition-colors" data-cursor="hover">Terms</a>
            <a href="#" className="hover:text-ink dark:hover:text-paper transition-colors" data-cursor="hover">Imprint</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* =========================================================
   APP
   ========================================================= */
export default function App() {
  const [dark, setDark] = useState(false);
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const mood = MOODS[t.mood] ? t.mood : 'iridescent';
  const palette = MOODS[mood].colors;
  const accent = palette[1];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--iri-1', palette[0]);
    root.style.setProperty('--iri-2', palette[1]);
    root.style.setProperty('--iri-3', palette[2]);
    root.setAttribute('data-mood', mood);
    root.setAttribute('data-voice', t.voice);
  }, [mood, palette, t.voice]);

  useCursor();

  return (
    <ThemeCtx.Provider value={{ dark, setDark }}>
      <TweakCtx.Provider value={{ mood, voice: t.voice, geom: t.geom, accent }}>
        <Nav />
        <main>
          <Hero />
          <Services />
          <Process />
          <Work />
          <About />
          <Testimonials />
          <Contact />
        </main>
        <Footer />
        <TweaksPanel>
          <div className="twk-section">Palette mood</div>
          <div className="twk-row">
            <div className="twk-label"><span>Accent palette</span><em>{MOODS[mood].name}</em></div>
            <MoodSwatches value={mood} onChange={(v) => setTweak('mood', v)} />
          </div>
          <div className="twk-section">Display voice</div>
          <div className="twk-row">
            <div className="twk-label"><span>Headline style</span></div>
            <Segmented
              value={t.voice}
              onChange={(v) => setTweak('voice', v)}
              options={[
                { value: 'editorial', label: 'Editorial' },
                { value: 'technical', label: 'Technical' },
                { value: 'modern', label: 'Modern' },
              ]}
            />
          </div>
          <div className="twk-section">Hero geometry</div>
          <div className="twk-row">
            <div className="twk-label"><span>3D centerpiece</span></div>
            <GeomPicker value={t.geom} onChange={(v) => setTweak('geom', v)} />
          </div>
        </TweaksPanel>
      </TweakCtx.Provider>
    </ThemeCtx.Provider>
  );
}
