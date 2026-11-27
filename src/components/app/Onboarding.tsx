import { useState } from 'react';
import { fromMgdl, num, toMgdl } from '../../lib/format';
import type { GlucoseUnit } from '../../lib/types';
import { useApp } from '../../state/app';
import { Icon, Logo, Segmented, toast } from '../ui';

export function Onboarding() {
  const { settings, updateSettings, loadDemo } = useApp();
  const [name, setName] = useState(settings.name);
  const [unit, setUnit] = useState<GlucoseUnit>(settings.unit);
  const [low, setLow] = useState(() =>
    settings.unit === 'mmol' ? fromMgdl(settings.targetLow, 'mmol').toFixed(1) : String(settings.targetLow),
  );
  const [high, setHigh] = useState(() =>
    settings.unit === 'mmol' ? fromMgdl(settings.targetHigh, 'mmol').toFixed(1) : String(settings.targetHigh),
  );
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const changeUnit = (next: GlucoseUnit) => {
    if (next === unit) return;
    const lowMg = toMgdl(num(low, fromMgdl(settings.targetLow, unit)), unit);
    const highMg = toMgdl(num(high, fromMgdl(settings.targetHigh, unit)), unit);
    setUnit(next);
    setLow(next === 'mmol' ? fromMgdl(lowMg, 'mmol').toFixed(1) : String(Math.round(lowMg)));
    setHigh(next === 'mmol' ? fromMgdl(highMg, 'mmol').toFixed(1) : String(Math.round(highMg)));
  };

  const handleStart = async () => {
    const lowMg = Math.round(toMgdl(num(low, fromMgdl(settings.targetLow, unit)), unit));
    const highMg = Math.round(toMgdl(num(high, fromMgdl(settings.targetHigh, unit)), unit));
    if (!Number.isFinite(lowMg) || !Number.isFinite(highMg) || lowMg < 40 || highMg > 400) {
      setError('The target range must be between 40–400 mg/dL (2.2–22.2 mmol/L).');
      return;
    }
    if (lowMg >= highMg - 5) {
      setError('The lower limit must be below the upper limit.');
      return;
    }
    setSaving(true);
    try {
      if (demo) {
        await loadDemo();
      }
      await updateSettings({
        name: name.trim().slice(0, 60),
        unit,
        targetLow: lowMg,
        targetHigh: highMg,
        onboarded: true,
      });
      toast(demo ? 'Sample memory loaded. You can continue with your own logs.' : 'Ready. Start by adding your first meal.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup could not be completed.');
      setSaving(false);
    }
  };

  return (
    <div className="onboard">
      <aside className="onboard-art">
        <Logo />
        <div className="onboard-art-copy">
          <span className="onboard-eyebrow">Local-first · no account needed</span>
          <h1>
            Remember the
            <br />
            <em>4th hour</em> of the same meal.
          </h1>
          <p>
            From day one, SokeriPlate keeps your meals, boluses and 2/4-hour results on this device.
          </p>
        </div>
        <div className="onboard-art-stage" aria-hidden="true">
          <span className="onboard-orbit" />
          <span className="onboard-plate">
            <span className="onboard-plate-meal" />
          </span>
          <span className="onboard-chip onboard-chip-a">
            <span className="traffic traffic-green">
              <span className="traffic-dot" />
              2-hour
            </span>
          </span>
          <span className="onboard-chip onboard-chip-b">
            <Icon name="bell" size={13} />
            3–4 hour warning
          </span>
        </div>
        <ul className="onboard-points">
          <li>
            <Icon name="shield" size={14} />
            Data stays in your browser’s IndexedDB
          </li>
          <li>
            <Icon name="device" size={14} />
            Works offline, no account required
          </li>
          <li>
            <Icon name="info" size={14} />
            No medical advice or dose recommendations
          </li>
        </ul>
      </aside>

      <main className="onboard-panel">
        <div className="onboard-card">
          <span className="onboard-step">Setup · 1 step</span>
          <h2>Set up your memory</h2>
          <p className="onboard-sub">
            Your target range is only used to interpret labels. You can change it anytime in settings.
          </p>

          <div className="field">
            <label className="field-label" htmlFor="onboard-name">
              Your name <span className="optional">(optional)</span>
            </label>
            <input
              id="onboard-name"
              className="input"
              placeholder="e.g. Alex"
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Measurement unit</span>
            <Segmented
              ariaLabel="Measurement unit"
              value={unit}
              onChange={changeUnit}
              options={[
                { value: 'mgdl', label: 'mg/dL' },
                { value: 'mmol', label: 'mmol/L' },
              ]}
            />
          </div>

          <div className="onboard-targets">
            <div className="field">
              <label className="field-label" htmlFor="onboard-low">
                Lower limit
              </label>
              <div className="input-with-unit">
                <input
                  id="onboard-low"
                  type="number"
                  className="input"
                  inputMode="decimal"
                  step={unit === 'mmol' ? 0.1 : 1}
                  value={low}
                  onChange={(event) => setLow(event.target.value)}
                />
                <span>{unit === 'mmol' ? 'mmol/L' : 'mg/dL'}</span>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="onboard-high">
                Upper limit
              </label>
              <div className="input-with-unit">
                <input
                  id="onboard-high"
                  type="number"
                  className="input"
                  inputMode="decimal"
                  step={unit === 'mmol' ? 0.1 : 1}
                  value={high}
                  onChange={(event) => setHigh(event.target.value)}
                />
                <span>{unit === 'mmol' ? 'mmol/L' : 'mg/dL'}</span>
              </div>
            </div>
          </div>
          <p className="field-hint onboard-hint">Common target: 70–180 mg/dL (3.9–10.0 mmol/L).</p>

          <label className="check-row">
            <input type="checkbox" checked={demo} onChange={(event) => setDemo(event.target.checked)} />
            <span className="check-box">
              <Icon name="check" size={12} />
            </span>
            <span>
              <b>Explore with a sample memory</b>
              <small>Adds 9 meals and past logs. You can clear them anytime with one tap.</small>
            </span>
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="button" className="btn btn-primary btn-lg onboard-submit" onClick={handleStart} disabled={saving}>
            {saving ? 'Preparing…' : 'Start my log'}
            {!saving && <Icon name="arrow" size={17} />}
          </button>

          <p className="onboard-legal">
            By continuing, you understand that your data is stored only in this browser. SokeriPlate is not a medical device;
            make treatment decisions with your diabetes team.
          </p>
        </div>
      </main>
    </div>
  );
}
