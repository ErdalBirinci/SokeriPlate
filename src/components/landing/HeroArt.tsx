import { useEffect, useRef, useState } from 'react';
import { Icon, Ring } from '../ui';
import { FoodArt } from './FoodArt';

const SAMPLE_VALUES = [90, 152, 124, 176, 196];
const SAMPLE_POINTS = SAMPLE_VALUES.map((value, index) => ({
  x: 4 + (index / 4) * 160,
  y: 50 - ((value - 80) / 140) * 38,
}));

function valueAt(hour: number) {
  const lower = Math.max(0, Math.min(4, Math.floor(hour)));
  const upper = Math.min(4, lower + 1);
  if (lower === upper) return SAMPLE_VALUES[lower];
  const fraction = hour - lower;
  return SAMPLE_VALUES[lower] + (SAMPLE_VALUES[upper] - SAMPLE_VALUES[lower]) * fraction;
}

function smoothPath(points: Array<{ x: number; y: number }>) {
  let path = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    const tension = 0.18;
    const c1 = { x: p1.x + (p2.x - p0.x) * tension, y: p1.y + (p2.y - p0.y) * tension };
    const c2 = { x: p2.x - (p3.x - p1.x) * tension, y: p2.y - (p3.y - p1.y) * tension };
    path += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return path;
}

const HERO_LINE = smoothPath(SAMPLE_POINTS);
const HERO_AREA = `${HERO_LINE} L164,56 L4,56 Z`;

function toneFor(value: number) {
  if (value <= 140) return { tone: 'green', label: 'In range' };
  if (value <= 180) return { tone: 'yellow', label: 'Rising' };
  return { tone: 'red', label: 'High' };
}

/**
 * Light 3D hero composition. The scrubber turns the central product idea — the
 * same meal looks fine at two hours and can rise at four — into something the
 * visitor can feel before reading a single feature.
 */
export function HeroArt() {
  const [hour, setHour] = useState(2);
  const stageRef = useRef<HTMLDivElement>(null);
  const glucose = Math.round(valueAt(hour));
  const status = toneFor(glucose);
  const progress = hour / 4;
  const point = {
    x: 4 + progress * 160,
    y: 50 - ((glucose - 80) / 140) * 38,
  };

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const stage = stageRef.current;
      if (!stage) return;
      const shift = Math.min(window.scrollY * 0.045, 18);
      stage.style.setProperty('--hero-shift', `${shift.toFixed(1)}px`);
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="hero-art">
      <div className="art-halo" aria-hidden="true" />
      <div className="art-orbit" aria-hidden="true" />
      <div className="plate-stage" ref={stageRef}>
        <div className="plate-shadow" aria-hidden="true" />
        <div className="plate" aria-hidden="true">
          <span className="plate-well" />
          <FoodArt name="pizza" className="plate-food" />
          <span className="plate-sheen" />
        </div>

        <div className="float-card status-card">
          <div className="float-head">
            <span>{hour < 1 ? 'Meal' : hour < 3 ? '2-hour' : '4-hour'}</span>
            <span className={`live-dot live-dot-${status.tone}`} />
          </div>
          <div className="status-main">
            <span className={`traffic traffic-${status.tone}`}>
              <span className="traffic-dot" />
              {status.label}
            </span>
            <strong>
              {glucose}
              <span>mg/dL</span>
            </strong>
          </div>
          <p className="float-note">
            {hour < 2.5
              ? 'The bolus worked; the curve is flat.'
              : hour < 3.5
                ? 'Fat and protein are still absorbing.'
                : 'The delayed rise is here, four hours later.'}
          </p>
        </div>

        <div className="float-card score-card">
          <Ring value={0.82} size={58} thickness={6} tone="peach">
            82
          </Ring>
          <div className="score-copy">
            <span className="float-label">Delayed-rise tendency</span>
            <strong>Often delayed</strong>
            <em>{hour >= 3 ? 'This meal: 4/5 delayed' : '3/5 rises at 4 hours'}</em>
          </div>
        </div>

        <div className="float-card curve-card">
          <div className="float-head">
            <span>4-hour course</span>
            <span className="mini-badge">sample</span>
          </div>
          <svg viewBox="0 0 168 58" className="sparkline" aria-hidden="true">
            <defs>
              <linearGradient id="heroSparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff8a64" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#ff8a64" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="heroSparkStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0e7a63" />
                <stop offset="62%" stopColor="#0e7a63" />
                <stop offset="100%" stopColor="#ff8a64" />
              </linearGradient>
              <clipPath id="heroReveal">
                <rect x="4" y="0" width={progress * 160} height="58" />
              </clipPath>
            </defs>
            <path d={HERO_AREA} fill="url(#heroSparkFill)" stroke="none" clipPath="url(#heroReveal)" />
            <path
              d={HERO_LINE}
              fill="none"
              stroke="url(#heroSparkStroke)"
              strokeWidth="2.4"
              strokeLinecap="round"
              clipPath="url(#heroReveal)"
            />
            <line
              x1={point.x}
              y1="6"
              x2={point.x}
              y2="52"
              stroke="rgba(20, 33, 29, 0.12)"
              strokeDasharray="2 4"
            />
            <circle
              cx={point.x}
              cy={point.y}
              r="4"
              fill={status.tone === 'green' ? '#2e9e6b' : status.tone === 'yellow' ? '#d29a26' : '#ff8a64'}
              stroke="#fff"
              strokeWidth="2"
              style={{ transition: 'cx 220ms var(--ease), cy 220ms var(--ease)' }}
            />
          </svg>
          <div className="spark-axis">
            <span>0h</span>
            <span>2h</span>
            <span>4h</span>
          </div>
        </div>

        <div className="float-pill">
          <Icon name={hour >= 3 ? 'flame' : 'bell'} size={14} />
          {hour >= 3 ? 'This is the delayed rise' : 'Check at 3–4 hours'}
        </div>

        <div className="plate-label">
          <FoodArt name="pizza" size={16} />
          Margherita Pizza · 2 slices
        </div>
      </div>

      <div className="hero-scrubber">
        <div className="hero-scrubber-head">
          <span>Move through the meal</span>
          <b>{Number.isInteger(hour) ? hour : hour.toFixed(2).replace(/0$/, '')}h</b>
        </div>
        <input
          type="range"
          min="0"
          max="4"
          step="0.25"
          value={hour}
          onChange={(event) => setHour(Number(event.target.value))}
          aria-label="Sample meal timeline; move between zero and four hours"
          aria-valuetext={`${hour} ${hour === 1 ? 'hour' : 'hours'} after the meal, ${glucose} milligrams per deciliter`}
        />
        <div className="hero-scrubber-scale" aria-hidden="true">
          <span>0h</span>
          <span>2h</span>
          <span>4h</span>
        </div>
      </div>
    </div>
  );
}
