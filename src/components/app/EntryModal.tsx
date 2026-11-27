import { useEffect, useState } from 'react';
import {
  formatClock,
  formatDateTime,
  formatGlucose,
  fromDateTimeInput,
  glucoseUnitLabel,
  hoursSince,
  num,
  toDateTimeInput,
  toMgdl,
} from '../../lib/format';
import { mealInsight, riskLevel, RISK_LABEL } from '../../lib/insights';
import { BOLUS_LABEL, CONTEXT_LABEL, type BolusKind, type MealContext, type TrafficLight } from '../../lib/types';
import { useApp } from '../../state/app';
import { Icon, Modal, RiskPill, TrafficPicker, toast, useConfirm } from '../ui';

interface EntryModalProps {
  open: boolean;
  onClose: () => void;
  entryId?: string;
  presetMealId?: string;
  onCreateMeal: () => void;
}

const PORTIONS = [0.5, 1, 1.5, 2];

const KIND_OPTIONS: Array<{ value: BolusKind; label: string }> = [
  { value: 'standard', label: BOLUS_LABEL.standard },
  { value: 'extended', label: BOLUS_LABEL.extended },
  { value: 'dual', label: BOLUS_LABEL.dual },
];

export function EntryModal({ open, onClose, entryId, presetMealId, onCreateMeal }: EntryModalProps) {
  const { meals, entries, saveEntry, deleteEntry, settings } = useApp();
  const { confirm, dialog } = useConfirm();
  const existing = entryId ? entries.find((entry) => entry.id === entryId) : undefined;

  const [mealId, setMealId] = useState('');
  const [eatenAt, setEatenAt] = useState(() => toDateTimeInput(new Date()));
  const [portion, setPortion] = useState(1);
  const [bolus, setBolus] = useState('');
  const [kind, setKind] = useState<BolusKind>('standard');
  const [extendedPct, setExtendedPct] = useState('35');
  const [extendedHours, setExtendedHours] = useState('3');
  const [cgm2h, setCgm2h] = useState<TrafficLight | null>(null);
  const [cgm4h, setCgm4h] = useState<TrafficLight | null>(null);
  const [value2h, setValue2h] = useState('');
  const [value4h, setValue4h] = useState('');
  const [notes, setNotes] = useState('');
  const [preBolus, setPreBolus] = useState('');
  const [context, setContext] = useState<MealContext[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setMealId(meals.some((item) => item.id === existing.mealId) ? existing.mealId : '');
      setEatenAt(toDateTimeInput(new Date(existing.eatenAt)));
      setPortion(existing.portion);
      setBolus(existing.bolusUnits ? String(existing.bolusUnits) : '');
      setKind(existing.bolusKind);
      setExtendedPct(existing.extendedPct !== null ? String(existing.extendedPct) : '35');
      setExtendedHours(existing.extendedHours !== null ? String(existing.extendedHours) : '3');
      setCgm2h(existing.cgm2h);
      setCgm4h(existing.cgm4h);
      setValue2h(
        existing.cgm2hValue !== null ? formatGlucose(existing.cgm2hValue, settings.unit) : '',
      );
      setValue4h(
        existing.cgm4hValue !== null ? formatGlucose(existing.cgm4hValue, settings.unit) : '',
      );
      setNotes(existing.notes);
      setPreBolus(existing.preBolusMin != null ? String(existing.preBolusMin) : '');
      setContext(existing.context ?? []);
    } else {
      setMealId(presetMealId ?? meals[0]?.id ?? '');
      setEatenAt(toDateTimeInput(new Date()));
      setPortion(1);
      setBolus('');
      setKind('standard');
      setExtendedPct('35');
      setExtendedHours('3');
      setCgm2h(null);
      setCgm4h(null);
      setValue2h('');
      setValue4h('');
      setNotes('');
      setPreBolus('');
      setContext([]);
    }
    setError('');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entryId, presetMealId]);

  const meal = meals.find((item) => item.id === mealId);
  const macros = meal
    ? {
        carbs: Math.round(meal.carbsG * portion),
        protein: Math.round(meal.proteinG * portion),
        fat: Math.round(meal.fatG * portion),
        kcal: Math.round((meal.carbsG * 4 + meal.proteinG * 4 + meal.fatG * 9) * portion),
      }
    : null;
  const score = meal ? mealInsight(meal, entries).riskScore : 0;
  const ageHours = existing ? hoursSince(existing.eatenAt) : 0;
  const waitingFor4h = existing && ageHours >= 4 && !existing.cgm4h;

  const handleSave = async () => {
    if (!meal) {
      setError('Önce bir yemek seç ya da yeni bir yemek ekle.');
      return;
    }
    const bolusValue = num(bolus, Number.NaN);
    if (!Number.isFinite(bolusValue) || bolusValue < 0) {
      setError('Bolus ünitesini gir. Yapmadıysan 0 yazabilirsin.');
      return;
    }
    setSaving(true);
    try {
      await saveEntry(
        {
          mealId: meal.id,
          eatenAt: fromDateTimeInput(eatenAt),
          portion,
          bolusUnits: bolusValue,
          bolusKind: kind,
          extendedPct: kind === 'standard' ? null : num(extendedPct, 0),
          extendedHours: kind === 'standard' ? null : num(extendedHours, 0),
          cgm2h,
          cgm4h,
          cgm2hValue: value2h.trim() === '' ? null : Math.round(toMgdl(num(value2h), settings.unit)),
          cgm4hValue: value4h.trim() === '' ? null : Math.round(toMgdl(num(value4h), settings.unit)),
          notes: notes.trim(),
          preBolusMin: preBolus.trim() === '' ? null : Math.max(0, Math.round(num(preBolus, 0))),
          context,
        },
        existing?.id,
      );
      toast(existing ? 'Kayıt güncellendi.' : 'Öğün kaydı eklendi.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt eklenemedi.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: 'Kayıt silinsin mi?',
      text: `${existing.mealName} · ${formatDateTime(existing.eatenAt)}. Bu işlem geri alınamaz.`,
      confirmLabel: 'Kaydı sil',
    });
    if (!ok) return;
    await deleteEntry(existing.id);
    toast('Kayıt silindi.');
    onClose();
  };

  if (!meals.length) {
    return (
      <Modal open={open} onClose={onClose} title="Önce bir yemek ekle" size="sm">
        <p className="confirm-text">
          Öğün kaydı için en az bir yemek gerekli. Yemeğin makrolarını bir kez gir, sonra her seferinde seç.
        </p>
        <div className="modal-actions-row">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Kapat
          </button>
          <button type="button" className="btn btn-primary" onClick={onCreateMeal}>
            <Icon name="plus" size={16} />
            Yeni yemek
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={existing ? 'Öğün kaydı' : 'Öğün kaydet'}
        subtitle={
          existing
            ? `${existing.mealName} · ${formatDateTime(existing.eatenAt)}`
            : 'Yemek, bolus ve istersen 2./4. saat etiketleri'
        }
        size="md"
      >
        {waitingFor4h && (
          <div className="alert-card alert-warm">
            <span className="alert-icon">
              <Icon name="bell" size={16} />
            </span>
            <div>
              <b>4. saat etiketi bekliyor</b>
              <p>Bu kayıt {Math.floor(ageHours)} saat önce. Gecikmeli pik ancak 4. saatle görünür.</p>
            </div>
          </div>
        )}

        <div className="field">
          <div className="field-label-row">
            <span className="field-label">Yemek</span>
            <button type="button" className="mini-link" onClick={onCreateMeal}>
              <Icon name="plus" size={12} />
              Yeni yemek
            </button>
          </div>
          <select className="input" value={mealId} onChange={(event) => setMealId(event.target.value)}>
            {!mealId && (
              <option value="" disabled>
                Yemek seç…
              </option>
            )}
            {meals.map((item) => (
              <option key={item.id} value={item.id}>
                {item.emoji} {item.name} · {item.carbsG} g KH
              </option>
            ))}
          </select>
        </div>

        {macros && (
          <div className="macro-preview">
            <span>
              <b>{macros.carbs} g</b> karbonhidrat
            </span>
            <span>
              <b>{macros.protein} g</b> protein
            </span>
            <span>
              <b>{macros.fat} g</b> yağ
            </span>
            <span>
              <b>{macros.kcal}</b> kcal
            </span>
            <RiskPill score={score} label={`Pizza Etkisi: ${RISK_LABEL[riskLevel(score)]}`} />
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="entry-time">
              Öğün zamanı
            </label>
            <input
              id="entry-time"
              type="datetime-local"
              className="input"
              value={eatenAt}
              max={toDateTimeInput(new Date(Date.now() + 5 * 60_000))}
              onChange={(event) => setEatenAt(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="entry-portion">
              Porsiyon
            </label>
            <div className="portion-row">
              <input
                id="entry-portion"
                type="number"
                className="input"
                min={0.5}
                max={5}
                step={0.5}
                value={portion}
                onChange={(event) => setPortion(Math.max(0.5, num(event.target.value, 1)))}
              />
              <div className="portion-quick">
                {PORTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`portion-chip${portion === value ? ' is-active' : ''}`}
                    onClick={() => setPortion(value)}
                  >
                    {value === 0.5 ? '½' : value === 1.5 ? '1½' : value}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="entry-bolus">
              Bolus (ünite)
            </label>
            <input
              id="entry-bolus"
              type="number"
              className="input"
              min={0}
              max={60}
              step={0.1}
              inputMode="decimal"
              placeholder="örn. 5.8"
              value={bolus}
              onChange={(event) => setBolus(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="entry-kind">
              Bolus türü
            </label>
            <select
              id="entry-kind"
              className="input"
              value={kind}
              onChange={(event) => setKind(event.target.value as BolusKind)}
            >
              {KIND_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {kind !== 'standard' && (
          <div className="form-grid form-grid-slim">
            <div className="field">
              <label className="field-label" htmlFor="entry-pct">
                {kind === 'dual' ? 'Uzatılan kısım (%)' : 'Yüzde (%)'}
              </label>
              <input
                id="entry-pct"
                type="number"
                className="input"
                min={0}
                max={100}
                value={extendedPct}
                onChange={(event) => setExtendedPct(event.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="entry-hours">
                Süre (saat)
              </label>
              <input
                id="entry-hours"
                type="number"
                className="input"
                min={0}
                max={12}
                step={0.5}
                value={extendedHours}
                onChange={(event) => setExtendedHours(event.target.value)}
              />
            </div>
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="entry-prebolus">
              Pre-bolus (dk önce)
            </label>
            <input
              id="entry-prebolus"
              type="number"
              className="input"
              min={0}
              max={180}
              inputMode="numeric"
              placeholder="örn. 15"
              value={preBolus}
              onChange={(event) => setPreBolus(event.target.value)}
            />
            <p className="field-hint">Yemekten kaç dakika önce uyguladığını yaz; bilmiyorsan boş bırak.</p>
          </div>
          <div className="field">
            <span className="field-label">Bağlam</span>
            <div className="context-chips">
              {(Object.keys(CONTEXT_LABEL) as MealContext[]).map((key) => {
                const active = context.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`context-chip${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() =>
                      setContext((current) =>
                        current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
                      )
                    }
                  >
                    {CONTEXT_LABEL[key]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="label-block">
          <div className="label-block-head">
            <div>
              <span className="field-label">CGM etiketleri</span>
              <p className="field-hint">Şimdi boş bırakabilirsin; günlükte “takip bekleyen” olarak görünür.</p>
            </div>
          </div>
          <div className="traffic-pair">
            <div className="traffic-pair-item">
              <TrafficPicker
                label="2. saat"
                value={cgm2h}
                onChange={setCgm2h}
                hint={existing ? formatClock(existing.eatenAt) : undefined}
              />
              <div className="value-row">
                <input
                  type="number"
                  className="input"
                  placeholder="Ölçüm"
                  inputMode="decimal"
                  min={0}
                  step={settings.unit === 'mmol' ? 0.1 : 1}
                  value={value2h}
                  onChange={(event) => setValue2h(event.target.value)}
                />
                <span>{glucoseUnitLabel(settings.unit)}</span>
              </div>
            </div>
            <div className="traffic-pair-item">
              <TrafficPicker
                label="4. saat"
                value={cgm4h}
                onChange={setCgm4h}
                hint={waitingFor4h ? 'şimdi etiketle' : undefined}
              />
              <div className="value-row">
                <input
                  type="number"
                  className="input"
                  placeholder="Ölçüm"
                  inputMode="decimal"
                  min={0}
                  step={settings.unit === 'mmol' ? 0.1 : 1}
                  value={value4h}
                  onChange={(event) => setValue4h(event.target.value)}
                />
                <span>{glucoseUnitLabel(settings.unit)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="entry-notes">
            Not <span className="optional">(isteğe bağlı)</span>
          </label>
          <textarea
            id="entry-notes"
            className="input textarea"
            placeholder="Aktivite, ekstra porsiyon, stres…"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>

        {cgm2h && cgm4h && cgm2h !== 'red' && cgm4h !== 'green' && (
          <div className="inline-note inline-note-warm">
            <Icon name="flame" size={15} />
            Bu öğün gecikmeli yükseliş olarak işaretlenecek. 2. saat iyiydi, 4. saat hedef üstü.
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions-row">
          {existing ? (
            <button type="button" className="btn btn-quiet danger-text" onClick={handleDelete}>
              <Icon name="trash" size={15} />
              Sil
            </button>
          ) : (
            <span className="action-hint">
              {settings.targetLow}–{settings.targetHigh} mg/dL hedef aralığın
            </span>
          )}
          <div className="action-group">
            <button type="button" className="btn btn-quiet" onClick={onClose} disabled={saving}>
              Vazgeç
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Kaydediliyor…' : existing ? 'Değişiklikleri kaydet' : 'Öğünü kaydet'}
            </button>
          </div>
        </div>

        {existing && (
          <p className="entry-footnote">
            {formatGlucose(settings.targetLow, settings.unit)}–{formatGlucose(settings.targetHigh, settings.unit)}{' '}
            {glucoseUnitLabel(settings.unit)} hedef aralığı · Ölçümler isteğe bağlıdır.
          </p>
        )}
      </Modal>
      {dialog}
    </>
  );
}
