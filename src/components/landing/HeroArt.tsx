import { Icon, Ring } from '../ui';

/**
 * Light 3D hero composition: a floating ceramic plate, glass result cards and
 * a soft pastel glow. Pure CSS/SVG so it stays crisp and works offline.
 */
export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="art-halo" />
      <div className="art-orbit" />
      <div className="plate-stage">
        <div className="plate-shadow" />
        <div className="plate">
          <span className="plate-well" />
          <span className="plate-meal" />
          <span className="plate-leaf" />
          <span className="plate-sheen" />
        </div>

        <div className="float-card status-card">
          <div className="float-head">
            <span>2-hour</span>
            <span className="live-dot" />
          </div>
          <div className="status-main">
            <span className="traffic traffic-green">
              <span className="traffic-dot" />
              Green
            </span>
            <strong>
              124<span>mg/dL</span>
            </strong>
          </div>
          <p className="float-note">The bolus worked; the curve is flat.</p>
        </div>

        <div className="float-card score-card">
          <Ring value={0.82} size={58} thickness={6} tone="peach">
            82
          </Ring>
          <div className="score-copy">
            <span className="float-label">Delayed-rise tendency</span>
            <strong>Often delayed</strong>
            <em>3/5 rises at 4 hours</em>
          </div>
        </div>

        <div className="float-card curve-card">
          <div className="float-head">
            <span>4-hour course</span>
            <span className="mini-badge">sample</span>
          </div>
          <svg viewBox="0 0 168 58" className="sparkline">
            <defs>
              <linearGradient id="heroSparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff8a64" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#ff8a64" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M4,44 C20,42 28,24 46,26 C64,28 70,42 88,43 C106,44 114,22 132,14 C144,9 152,12 164,20"
              fill="none"
              stroke="#ff8a64"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M4,44 C20,42 28,24 46,26 C64,28 70,42 88,43 C106,44 114,22 132,14 C144,9 152,12 164,20 L164,56 L4,56 Z"
              fill="url(#heroSparkFill)"
              stroke="none"
            />
            <circle cx="132" cy="14" r="4" fill="#ff8a64" stroke="#fff" strokeWidth="2" />
          </svg>
          <div className="spark-axis">
            <span>0h</span>
            <span>2h</span>
            <span>4h</span>
          </div>
        </div>

        <div className="float-pill">
          <Icon name="bell" size={14} />
          Check at 3–4 hours
        </div>

        <div className="plate-label">
          <span>🍕</span>
          Margherita Pizza · 2 slices
        </div>
      </div>
    </div>
  );
}
