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
    const lowMg = toMgdl(num(low, 70), unit);
    const highMg = toMgdl(num(high, 180), unit);
    setUnit(next);
    setLow(next === 'mmol' ? fromMgdl(lowMg, 'mmol').toFixed(1) : String(Math.round(lowMg)));
    setHigh(next === 'mmol' ? fromMgdl(highMg, 'mmol').toFixed(1) : String(Math.round(highMg)));
  };

  const handleStart = async () => {
    const lowMg = Math.round(toMgdl(num(low, settings.targetLow), unit));
    const highMg = Math.round(toMgdl(num(high, settings.targetHigh), unit));
    if (!Number.isFinite(lowMg) || !Number.isFinite(highMg) || lowMg <= 40 || highMg > 400) {
      setError('Hedef aralığı 40–400 mg/dL (2.2–22.2 mmol/L) arasında olmalı.');
      return;
    }
    if (lowMg >= highMg - 5) {
      setError('Alt sınır üst sınırdan küçük olmalı.');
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
      toast(demo ? 'Örnek hafıza yüklendi. Kendi kayıtlarınla devam edebilirsin.' : 'Hazır. İlk yemeğini ekleyerek başla.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kurulum tamamlanamadı.');
      setSaving(false);
    }
  };

  return (
    <div className="onboard">
      <aside className="onboard-art">
        <Logo />
        <div className="onboard-art-copy">
          <span className="onboard-eyebrow">Yerel öncelikli · hesap gerekmez</span>
          <h1>
            Aynı yemeğin
            <br />
            <em>4. saatini</em> hatırla.
          </h1>
          <p>
            SokeriPlate ilk günden itibaren öğünlerini, boluslarını ve 2./4. saat sonuçlarını bu cihazda biriktirir.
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
              2. saat
            </span>
          </span>
          <span className="onboard-chip onboard-chip-b">
            <Icon name="bell" size={13} />
            3–4. saat uyarısı
          </span>
        </div>
        <ul className="onboard-points">
          <li>
            <Icon name="shield" size={14} />
            Veriler tarayıcının IndexedDB hafızasında
          </li>
          <li>
            <Icon name="device" size={14} />
            Çevrimdışı çalışır, hesap açmaz
          </li>
          <li>
            <Icon name="info" size={14} />
            Tıbbi tavsiye veya doz önerisi sunmaz
          </li>
        </ul>
      </aside>

      <main className="onboard-panel">
        <div className="onboard-card">
          <span className="onboard-step">Kurulum · 1 adım</span>
          <h2>Hafızanı kur</h2>
          <p className="onboard-sub">
            Hedef aralığın yalnızca etiketleri yorumlamak için kullanılır. İstediğin zaman ayarlardan değiştirebilirsin.
          </p>

          <div className="field">
            <label className="field-label" htmlFor="onboard-name">
              Adın <span className="optional">(isteğe bağlı)</span>
            </label>
            <input
              id="onboard-name"
              className="input"
              placeholder="örn. Ece"
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Ölçüm birimi</span>
            <Segmented
              ariaLabel="Ölçüm birimi"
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
                Alt sınır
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
                Üst sınır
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
          <p className="field-hint onboard-hint">Yaygın hedef: 70–180 mg/dL (3.9–10.0 mmol/L).</p>

          <label className="check-row">
            <input type="checkbox" checked={demo} onChange={(event) => setDemo(event.target.checked)} />
            <span className="check-box">
              <Icon name="check" size={12} />
            </span>
            <span>
              <b>Örnek hafıza ile keşfet</b>
              <small>9 yemek ve geçmiş kayıtlar eklenir. İstediğinde tek tuşla silebilirsin.</small>
            </span>
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="button" className="btn btn-primary btn-lg onboard-submit" onClick={handleStart} disabled={saving}>
            {saving ? 'Hazırlanıyor…' : 'Günlüğümü başlat'}
            {!saving && <Icon name="arrow" size={17} />}
          </button>

          <p className="onboard-legal">
            Devam ederek verilerinin yalnızca bu tarayıcıda saklanacağını bilirsin. SokeriPlate bir tıbbi cihaz değildir;
            tedavi kararlarını diyabet ekibinle ver.
          </p>
        </div>
      </main>
    </div>
  );
}
