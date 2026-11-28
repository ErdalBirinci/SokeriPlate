import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatClock,
  formatDateTime,
  formatGlucose,
  glucoseUnitLabel,
  hoursSince,
  num,
  toDateTimeInput,
  toMgdl,
} from '../../lib/format';
import { reminderPermission, requestReminderPermission, type ReminderPermission } from '../../lib/reminders';
import { mealInsight, riskLevel, RISK_HINT, RISK_LABEL, suggestTraffic } from '../../lib/insights';
import {
  BOLUS_LABEL,
  CONTEXT_LABEL,
  TRAFFIC_LABEL,
  type BolusKind,
  type GlucoseUnit,
  type MealContext,
  type TrafficLight,
} from '../../lib/types';
import { useApp } from '../../state/app';
import { MealCombobox } from './MealCombobox';
import { Icon, Modal, RiskPill, TrafficPicker, toast, useConfirm } from '../ui';

interface EntryModalProps {
  open: boolean;
  onClose: () => void;
  entryId?: string;
  presetMealId?: string;
  onCreateMeal: () => void;
  onOpenEntry?: (id: string) => void;
}

const PORTIONS = [0.5, 1, 1.5, 2];

function parseOptionalGlucose(value: string, unit: GlucoseUnit): number | null {
  if (!value.trim()) return null;
  const numeric = num(value, Number.NaN);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new Error('Enter a valid glucose reading.');
  }
  const mgdl = Math.round(toMgdl(numeric, unit));
  if (mgdl < 20 || mgdl > 600) {
    throw new Error('A reading must be between 20–600 mg/dL (1.1–33.3 mmol/L).');
  }
  return mgdl;
}

const KIND_OPTIONS: Array<{ value: BolusKind; label: string }> = [
  { value: 'standard', label: BOLUS_LABEL.standard },
  { value: 'extended', label: BOLUS_LABEL.extended },
  { value: 'dual', label: BOLUS_LABEL.dual },
];

export function EntryModal({ open, onClose, entryId, presetMealId, onCreateMeal, onOpenEntry }: EntryModalProps) {
  const { meals, entries, saveEntry, deleteEntry, undoDelete, settings, updateSettings } = useApp();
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
  const [reminderBusy, setReminderBusy] = useState(false);
  const [permission, setPermission] = useState<ReminderPermission>(() => reminderPermission());
  const reminderOn = settings.reminders === true;
  const touched2h = useRef(false);
  const touched4h = useRef(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setMealId(meals.some((item) => item.id === existing.mealId) ? existing.mealId : '');
      setEatenAt(toDateTimeInput(new Date(existing.eatenAt)));
      setPortion(Math.min(5, Math.max(0.5, existing.portion)));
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
    touched2h.current = false;
    touched4h.current = false;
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

  const recentIds = useMemo(() => {
    const seen = new Set<string>();
    return [...entries]
      .sort((a, b) => b.eatenAt.localeCompare(a.eatenAt))
      .map((entry) => entry.mealId)
      .filter((id) => {
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
  }, [entries]);

  const suggestionFor = (value: string) => {
    const numeric = num(value, Number.NaN);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;
    return suggestTraffic(toMgdl(numeric, settings.unit), settings.targetLow, settings.targetHigh);
  };
  const suggestion2h = suggestionFor(value2h);
  const suggestion4h = suggestionFor(value4h);

  // The easiest log is the one that already knows last time's numbers. Show
  // them as a suggestion; never fill a bolus in without the user's tap.
  const lastSameMeal = useMemo(() => {
    if (existing || !mealId) return null;
    return (
      [...entries]
        .filter((entry) => entry.mealId === mealId && entry.bolusUnits > 0)
        .sort((a, b) => b.eatenAt.localeCompare(a.eatenAt))[0] ?? null
    );
  }, [entries, mealId, existing]);

  const useLastValues = () => {
    if (!lastSameMeal) return;
    setPortion(Math.min(5, Math.max(0.5, lastSameMeal.portion)));
    setBolus(String(lastSameMeal.bolusUnits));
    setKind(lastSameMeal.bolusKind);
    setExtendedPct(lastSameMeal.extendedPct !== null ? String(lastSameMeal.extendedPct) : '35');
    setExtendedHours(lastSameMeal.extendedHours !== null ? String(lastSameMeal.extendedHours) : '3');
    setPreBolus(lastSameMeal.preBolusMin != null ? String(lastSameMeal.preBolusMin) : '');
    setContext(lastSameMeal.context ?? []);
  };

  const similarEntry = useMemo(() => {
    if (existing || !mealId) return null;
    const when = new Date(eatenAt).getTime();
    if (!Number.isFinite(when)) return null;
    return entries
      .filter((entry) => entry.mealId === mealId && Math.abs(new Date(entry.eatenAt).getTime() - when) <= 45 * 60_000)
      .sort((a, b) => Math.abs(new Date(a.eatenAt).getTime() - when) - Math.abs(new Date(b.eatenAt).getTime() - when))[0] ?? null;
  }, [entries, mealId, eatenAt, existing]);

  const handleSave = async () => {
    if (!meal) {
      setError('Choose a meal first, or add a new one.');
      return;
    }
    const bolusValue = num(bolus, Number.NaN);
    if (!Number.isFinite(bolusValue) || bolusValue < 0 || bolusValue > 60) {
      setError('Enter the bolus units. If you did not take any, enter 0.');
      return;
    }

    const eatenDate = new Date(eatenAt);
    if (Number.isNaN(eatenDate.getTime())) {
      setError('Enter a valid meal time.');
      return;
    }
    if (eatenDate.getTime() > Date.now() + 5 * 60_000) {
      setError('The meal time cannot be in the future.');
      return;
    }

    let cgm2hValue: number | null;
    let cgm4hValue: number | null;
    try {
      cgm2hValue = parseOptionalGlucose(value2h, settings.unit);
      cgm4hValue = parseOptionalGlucose(value4h, settings.unit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid glucose reading.');
      return;
    }

    const portionValue = Math.min(5, Math.max(0.5, portion));
    setSaving(true);
    try {
      await saveEntry(
        {
          mealId: meal.id,
          eatenAt: eatenDate.toISOString(),
          portion: portionValue,
          bolusUnits: bolusValue,
          bolusKind: kind,
          extendedPct: kind === 'standard' ? null : Math.min(100, Math.max(0, num(extendedPct, 0))),
          extendedHours: kind === 'standard' ? null : Math.min(12, Math.max(0, num(extendedHours, 0))),
          cgm2h,
          cgm4h,
          cgm2hValue,
          cgm4hValue,
          notes: notes.trim(),
          preBolusMin:
            preBolus.trim() === '' ? null : Math.min(180, Math.max(0, Math.round(num(preBolus, 0)))),
          context,
        },
        existing?.id,
      );
      toast(existing ? 'Log updated.' : 'Meal log added.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The log could not be added.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: 'Delete this log?',
      text: `${existing.mealName} · ${formatDateTime(existing.eatenAt)}. You can undo this from the toast.`,
      confirmLabel: 'Delete log',
    });
    if (!ok) return;
    try {
      await deleteEntry(existing.id);
      toast('Log deleted.', 'ok', { label: 'Undo', onClick: () => void undoDelete() });
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The log could not be deleted.', 'error');
    }
  };

  const toggleReminder = async (next: boolean) => {
    if (reminderBusy) return;
    setReminderBusy(true);
    try {
      if (!next) {
        await updateSettings({ reminders: false });
        return;
      }
      const result = await requestReminderPermission();
      setPermission(result);
      if (result === 'granted') {
        await updateSettings({ reminders: true });
        toast('Reminders are on. The choice is saved with your settings.');
        return;
      }
      await updateSettings({ reminders: false });
      toast(
        result === 'unsupported'
          ? 'This browser cannot show local notifications. Calendar reminders still work.'
          : 'Notifications are blocked. Calendar reminders still work.',
        'error',
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The reminder preference could not be saved.', 'error');
    } finally {
      setReminderBusy(false);
    }
  };

  if (!meals.length) {
    return (
      <>
        <Modal open={open} onClose={onClose} title="Add a meal first" size="sm">
          <p className="confirm-text">
            A meal log needs at least one meal. Enter the meal’s macros once, then pick it each time.
          </p>
          <div className="modal-actions-row">
            {existing && (
              <button type="button" className="btn btn-quiet danger-text" onClick={handleDelete}>
                <Icon name="trash" size={15} />
                Delete log
              </button>
            )}
            <div className="action-group">
              <button type="button" className="btn btn-quiet" onClick={onClose}>
                Close
              </button>
              <button type="button" className="btn btn-primary" onClick={onCreateMeal}>
                <Icon name="plus" size={16} />
                New meal
              </button>
            </div>
          </div>
        </Modal>
        {dialog}
      </>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={existing ? 'Meal log' : 'Log a meal'}
        subtitle={
          existing
            ? `${existing.mealName} · ${formatDateTime(existing.eatenAt)}`
            : 'Meal, bolus and optional 2/4-hour labels'
        }
        size="md"
        footer={
          <>
            {existing ? (
              <button type="button" className="btn btn-quiet danger-text" onClick={handleDelete}>
                <Icon name="trash" size={15} />
                Delete
              </button>
            ) : (
              <span className="modal-foot-hint">
                Target: {formatGlucose(settings.targetLow, settings.unit)}–
                {formatGlucose(settings.targetHigh, settings.unit)} {glucoseUnitLabel(settings.unit)}
              </span>
            )}
            <span className="modal-foot-actions">
              <button type="button" className="btn btn-quiet" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : existing ? 'Save changes' : 'Save meal'}
              </button>
            </span>
          </>
        }
      >
        {waitingFor4h && (
          <div className="alert-card alert-warm">
            <span className="alert-icon">
              <Icon name="bell" size={16} />
            </span>
            <div>
              <b>Waiting for the 4-hour label</b>
              <p>This log is {Math.floor(ageHours)} hours old. A delayed rise only shows at the 4-hour mark.</p>
            </div>
          </div>
        )}

        <div className="field">
          <div className="field-label-row">
            <span className="field-label">Meal</span>
            <button type="button" className="mini-link" onClick={onCreateMeal}>
              <Icon name="plus" size={12} />
              New meal
            </button>
          </div>
          <MealCombobox meals={meals} value={mealId} recentIds={recentIds} onChange={setMealId} />
        </div>

        {macros && (
          <div className="macro-preview" title={RISK_HINT[riskLevel(score)]}>
            <span>
              <b>{macros.carbs} g</b> carbs
            </span>
            <span>
              <b>{macros.protein} g</b> protein
            </span>
            <span>
              <b>{macros.fat} g</b> fat
            </span>
            <span>
              <b>{macros.kcal}</b> kcal
            </span>
            <RiskPill score={score} label={`Delayed-rise tendency: ${RISK_LABEL[riskLevel(score)]}`} />
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <div className="field-label-row">
              <label className="field-label" htmlFor="entry-time">
                Meal time
              </label>
              <button type="button" className="mini-link" onClick={() => setEatenAt(toDateTimeInput(new Date()))}>
                Now
              </button>
            </div>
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
              Portion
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
                onChange={(event) => setPortion(Math.min(5, Math.max(0.5, num(event.target.value, 1))))}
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
            {meal?.variants?.length ? (
              <div className="variant-picks" aria-label="Saved portion presets">
                <span className="variant-picks-label">Saved portions</span>
                {meal.variants.map((variant) => (
                  <button
                    type="button"
                    key={variant.id}
                    className={`variant-pick${portion === variant.portion ? ' is-active' : ''}`}
                    onClick={() => setPortion(variant.portion)}
                    title={`${variant.portion}× portion`}
                  >
                    {variant.label}
                    <small>{variant.portion}×</small>
                  </button>
                ))}
              </div>
            ) : null}
            {macros && (
              <p className="portion-total">
                At {portion}×: <b>{macros.carbs} g carbs</b> · {macros.kcal} kcal
              </p>
            )}
          </div>
        </div>

        {similarEntry && (
          <div className="inline-note inline-note-warm similar-note">
            <Icon name="info" size={15} />
            <span>
              You already logged {similarEntry.mealName} at {formatClock(similarEntry.eatenAt)}. Saving will add a
              second log.{' '}
              {onOpenEntry && (
                <button type="button" className="mini-link" onClick={() => onOpenEntry(similarEntry.id)}>
                  Edit the existing log instead
                </button>
              )}
            </span>
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="entry-bolus">
              Bolus (units)
            </label>
            <input
              id="entry-bolus"
              type="number"
              className="input"
              min={0}
              max={60}
              step={0.1}
              inputMode="decimal"
              placeholder="e.g. 5.8"
              value={bolus}
              onChange={(event) => setBolus(event.target.value)}
            />
            {lastSameMeal && (
              <p className="field-hint last-values">
                Last time: {lastSameMeal.bolusUnits} U · {lastSameMeal.portion}× ·{' '}
                {BOLUS_LABEL[lastSameMeal.bolusKind]}{' '}
                <button type="button" className="mini-link" onClick={useLastValues}>
                  Use last values
                </button>
              </p>
            )}
          </div>
          <div className="field">
            <label className="field-label" htmlFor="entry-kind">
              Bolus type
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
                {kind === 'dual' ? 'Extended portion (%)' : 'Percentage (%)'}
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
                Duration (hours)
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
              Pre-bolus (minutes before)
            </label>
            <input
              id="entry-prebolus"
              type="number"
              className="input"
              min={0}
              max={180}
              inputMode="numeric"
              placeholder="e.g. 15"
              value={preBolus}
              onChange={(event) => setPreBolus(event.target.value)}
            />
            <p className="field-hint">Enter how many minutes before the meal you took it; leave blank if unsure.</p>
          </div>
          <div className="field">
            <span className="field-label">Context</span>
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
              <span className="field-label">CGM labels</span>
              <p className="field-hint">You can leave these blank; the log will appear as “waiting for follow-up” in the journal.</p>
            </div>
          </div>
          <div className="traffic-pair">
            <div className="traffic-pair-item">
              <TrafficPicker
                label="2-hour"
                value={cgm2h}
                onChange={(value) => {
                  touched2h.current = true;
                  setCgm2h(value);
                }}
                hint={existing ? formatClock(existing.eatenAt) : undefined}
              />
              <div className="value-row">
                <input
                  type="number"
                  className="input"
                  placeholder="Reading"
                  inputMode="decimal"
                  min={0}
                  step={settings.unit === 'mmol' ? 0.1 : 1}
                  value={value2h}
                  onChange={(event) => {
                    setValue2h(event.target.value);
                    if (!touched2h.current) {
                      const numeric = num(event.target.value, Number.NaN);
                      setCgm2h(
                        Number.isFinite(numeric) && numeric > 0
                          ? suggestTraffic(toMgdl(numeric, settings.unit), settings.targetLow, settings.targetHigh)
                          : null,
                      );
                    }
                  }}
                />
                <span>{glucoseUnitLabel(settings.unit)}</span>
              </div>
              <span className="traffic-suggestion">
                {cgm2h
                  ? `Label: ${TRAFFIC_LABEL[cgm2h]}`
                  : suggestion2h
                    ? `Suggested: ${TRAFFIC_LABEL[suggestion2h]} — change it if needed`
                    : 'No reading yet; you can leave this blank.'}
              </span>
            </div>
            <div className="traffic-pair-item">
              <TrafficPicker
                label="4-hour"
                value={cgm4h}
                onChange={(value) => {
                  touched4h.current = true;
                  setCgm4h(value);
                }}
                hint={waitingFor4h ? 'label it now' : undefined}
              />
              <div className="value-row">
                <input
                  type="number"
                  className="input"
                  placeholder="Reading"
                  inputMode="decimal"
                  min={0}
                  step={settings.unit === 'mmol' ? 0.1 : 1}
                  value={value4h}
                  onChange={(event) => {
                    setValue4h(event.target.value);
                    if (!touched4h.current) {
                      const numeric = num(event.target.value, Number.NaN);
                      setCgm4h(
                        Number.isFinite(numeric) && numeric > 0
                          ? suggestTraffic(toMgdl(numeric, settings.unit), settings.targetLow, settings.targetHigh)
                          : null,
                      );
                    }
                  }}
                />
                <span>{glucoseUnitLabel(settings.unit)}</span>
              </div>
              <span className="traffic-suggestion">
                {cgm4h
                  ? `Label: ${TRAFFIC_LABEL[cgm4h]}`
                  : suggestion4h
                    ? `Suggested: ${TRAFFIC_LABEL[suggestion4h]} — change it if needed`
                    : 'No reading yet; you can leave this blank.'}
              </span>
            </div>
          </div>
        </div>

        <label className="settings-toggle reminder-choice">
          <input
            type="checkbox"
            checked={reminderOn}
            disabled={reminderBusy}
            onChange={(event) => void toggleReminder(event.target.checked)}
          />
          <span>
            <b>Remind me at the 2- and 4-hour marks</b>
            Saved with your settings for every log, so it stays after this sheet closes. A local notification fires
            while the journal is open; “Waiting for follow-up” keeps a calendar button either way.
          </span>
        </label>
        {reminderOn && permission === 'denied' && (
          <p className="field-hint">
            The browser is blocking notifications now. Allow them in the site settings, or use the calendar button.
          </p>
        )}

        <div className="field">
          <label className="field-label" htmlFor="entry-notes">
            Notes <span className="optional">(optional)</span>
          </label>
          <textarea
            id="entry-notes"
            className="input textarea"
            placeholder="Activity, extra portion, stress…"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>

        {cgm2h && cgm4h && cgm2h !== 'red' && cgm4h !== 'green' && (
          <div className="inline-note inline-note-warm">
            <Icon name="flame" size={15} />
            This meal will be marked as a delayed rise. The 2-hour was good; the 4-hour is above target.
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {existing && (
          <p className="entry-footnote">
            {formatGlucose(settings.targetLow, settings.unit)}–{formatGlucose(settings.targetHigh, settings.unit)}{' '}
            {glucoseUnitLabel(settings.unit)} target range · Readings are optional.
          </p>
        )}
      </Modal>
      {dialog}
    </>
  );
}
