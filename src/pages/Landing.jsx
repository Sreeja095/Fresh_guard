import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ScanLine,
  Award,
  Thermometer,
  Clock,
  ShieldAlert,
  BarChart3,
  ArrowRight,
  ChevronDown,
  Zap,
  Brain,
  Eye,
  Atom,
} from 'lucide-react';
import './Landing.css';

/* ───────────────────────────────────────────
   Animated counter hook
   ─────────────────────────────────────────── */
function useCountUp(target, duration = 2000, startOnView = true) {
  const [value, setValue] = useState(0);
  const ref = useRef(null);
  const hasAnimated = useRef(false);

  const animate = useCallback(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;

    const start = performance.now();
    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(eased * target);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration]);

  useEffect(() => {
    if (!startOnView) {
      animate();
      return;
    }

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) animate();
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animate, startOnView]);

  return { value, ref };
}

/* ───────────────────────────────────────────
   Stat component
   ─────────────────────────────────────────── */
function StatCard({ target, suffix = '', prefix = '', label, color }) {
  const { value, ref } = useCountUp(target, 2200);

  const display =
    target % 1 !== 0
      ? `${prefix}${value.toFixed(1)}${suffix}`
      : `${prefix}${Math.round(value)}${suffix}`;

  return (
    <div className="landing__stat" ref={ref}>
      <span className={`landing__stat-value landing__stat-value--${color}`}>
        {display}
      </span>
      <span className="landing__stat-label">{label}</span>
    </div>
  );
}

/* ───────────────────────────────────────────
   Feature data
   ─────────────────────────────────────────── */
const features = [
  {
    key: 'ocr',
    icon: ScanLine,
    color: 'cyan',
    title: 'Laser-Precision OCR',
    desc: 'Advanced optical character recognition for product labels, expiry dates, and batch numbers with laser-scan animation.',
  },
  {
    key: 'quality',
    icon: Award,
    color: 'violet',
    title: 'AI Quality Grading',
    desc: 'Computer vision-powered food quality assessment with defect detection and multi-dimensional grading.',
  },
  {
    key: 'env',
    icon: Thermometer,
    color: 'blue',
    title: 'Environment Monitor',
    desc: 'Real-time temperature and humidity monitoring across multiple storage zones with intelligent alerting.',
  },
  {
    key: 'spoilage',
    icon: Clock,
    color: 'amber',
    title: 'Spoilage Prediction',
    desc: 'ML-powered shelf life prediction engine with waste prevention analytics and inventory management.',
  },
  {
    key: 'contam',
    icon: ShieldAlert,
    color: 'red',
    title: 'Contamination Detection',
    desc: 'Computer vision-based contamination detection in dark store environments using live camera feeds.',
  },
  {
    key: 'analytics',
    icon: BarChart3,
    color: 'cyan',
    title: 'Analytics Dashboard',
    desc: 'Comprehensive platform-wide analytics with trend analysis, compliance reporting, and exportable data.',
  },
];

/* ───────────────────────────────────────────
   Tech badges
   ─────────────────────────────────────────── */
const techStack = [
  { name: 'TensorFlow.js', icon: Brain },
  { name: 'Tesseract.js', icon: Eye },
  { name: 'MediaPipe', icon: Atom },
  { name: 'React', icon: Zap },
];

/* ───────────────────────────────────────────
   Landing Page Component
   ─────────────────────────────────────────── */
export default function Landing() {
  const featuresRef = useRef(null);

  const scrollToFeatures = () => {
    featuresRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="landing">
      {/* ── HERO ── */}
      <section className="landing__hero">
        {/* Floating orbs */}
        <div className="landing__orb landing__orb--1" />
        <div className="landing__orb landing__orb--2" />
        <div className="landing__orb landing__orb--3" />
        <div className="landing__orb landing__orb--4" />

        <span className="landing__badge">
          <span className="landing__badge-dot" />
          Client-Side AI — Zero Data Leaves Your Browser
        </span>

        <h1 className="landing__headline">
          AI-Powered Food Safety Intelligence
        </h1>

        <p className="landing__subtitle">
          Protect consumers, reduce waste, ensure compliance — all with
          cutting-edge AI running directly in your browser.
        </p>

        <div className="landing__ctas">
          <Link to="/dashboard" className="landing__cta landing__cta--primary">
            Launch Dashboard
            <ArrowRight size={18} />
          </Link>
          <button
            type="button"
            className="landing__cta landing__cta--secondary"
            onClick={scrollToFeatures}
          >
            Explore Features
            <ChevronDown size={18} />
          </button>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="landing__stats">
        <StatCard target={99.7} suffix="%" label="Detection Accuracy" color="cyan" />
        <StatCard target={40} suffix="%" label="Waste Reduction" color="amber" />
        <StatCard prefix="" target={24} suffix="/7" label="Real-Time Monitoring" color="blue" />
        <StatCard target={6} suffix="" label="AI Modules" color="violet" />
      </section>

      {/* ── FEATURES ── */}
      <section className="landing__features" ref={featuresRef} id="features">
        <span className="landing__section-label">Platform Modules</span>
        <h2 className="landing__section-title">
          Six Intelligent Modules, One&nbsp;Platform
        </h2>
        <p className="landing__section-desc">
          Every module runs entirely in the browser — no cloud processing, no
          data leaks, no latency. Just instant, private AI&nbsp;analysis.
        </p>

        <div className="landing__features-grid">
          {features.map(({ key, icon: Icon, color, title, desc }) => (
            <article
              key={key}
              className={`landing__feature-card landing__feature-card--${color}`}
            >
              <div
                className={`landing__feature-icon landing__feature-icon--${color}`}
              >
                <Icon size={24} />
              </div>
              <h3 className="landing__feature-title">{title}</h3>
              <p className="landing__feature-desc">{desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── TECH ── */}
      <section className="landing__tech">
        <p className="landing__tech-label">Powered By</p>
        <div className="landing__tech-grid">
          {techStack.map(({ name, icon: TechIcon }) => (
            <div key={name} className="landing__tech-badge">
              <span className="landing__tech-badge-icon">
                <TechIcon size={18} />
              </span>
              {name}
            </div>
          ))}
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="landing__footer">
        © {new Date().getFullYear()}{' '}
        <span className="landing__footer-brand">FreshGuard AI</span>. All
        rights reserved.
      </footer>
    </div>
  );
}
