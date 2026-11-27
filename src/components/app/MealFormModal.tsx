import { useEffect, useState } from 'react';
import { num, uid } from '../../lib/format';
import { macroPizzaScore, riskLevel, RISK_LABEL } from '../../lib/insights';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  EMOJI_OPTIONS,
  type MealCategory,
} from '../../lib/types';
import { useApp } from '../../state/app';
import { Icon, Modal, RiskPill, toast } from '../ui';

interface MealFormModalProps {
  open: boolean;
  onClose: () => void;
  mealId?: string;
}

interface FormState {
  name: string;
  emoji: string;
  category: MealCategory;
  portionLabel: string;
  carbsG: string;
  proteinG: string;
  fatG: string;
  fiberG: string;
  notes: string;
  variants: Array<{ id: string; label: string; portion: string }>;
}

const EMPTY: FormState = {
  name: '',
  emoji: '🍽',
  category: 'main',
  portionLabel: '1 serving',
  carbsG: '',
  proteinG: '',
  fatG: '',
  fiberG: '',
  notes: '',
  variants: [],
};

export function MealFormModal({ open, onClose, mealId }: MealFormModalProps) {
  const { meals, saveMeal } = useApp();
  const existing = mealId ? meals.find((meal) => meal.id === mealId) : undefined;

  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setForm({
        name: existing.name,
        emoji: existing.emoji,
        category: existing.category,
        portionLabel: existing.portionLabel,
        carbsG: String(existing.carbsG),
        proteinG: String(existing.proteinG),
        fatG: String(existing.fatG),
        fiberG: String(existing.fiberG),
        notes: existing.notes,
        variants: (existing.variants ?? []).map((variant) => ({
          id: variant.id,
          label: variant.label,
          portion: String(variant.portion),
        })),
      });
    } else {
      setForm(EMPTY);
    }
    setError('');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mealId]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateVariant = (id: string, patch: Partial<{ label: string; portion: string }>) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant) => (variant.id === id ? { ...variant, ...patch } : variant)),
    }));
  };

  const addVariant = () => {
    if (form.variants.length >= 6) return;
    setForm((prev) => ({
      ...prev,
      variants: [...prev.variants, { id: uid('variant'), label: '', portion: '1' }],
    }));
  };

  const removeVariant = (id: string) => {
    setForm((prev) => ({ ...prev, variants: prev.variants.filter((variant) => variant.id !== id) }));
  };

  const preview = {
    carbsG: Math.max(0, num(form.carbsG)),
    proteinG: Math.max(0, num(form.proteinG)),
    fatG: Math.max(0, num(form.fatG)),
  };
  const score = macroPizzaScore(preview);
  const kcal = Math.round(preview.carbsG * 4 + preview.proteinG * 4 + preview.fatG * 9);

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError('Give the meal a name.');
      return;
    }
    const carbs = num(form.carbsG, 0);
    const protein = num(form.proteinG, 0);
    const fat = num(form.fatG, 0);
    const fiber = num(form.fiberG, 0);
    if (carbs < 0 || protein < 0 || fat < 0 || fiber < 0) {
      setError('Macros cannot be negative.');
      return;
    }
    if (carbs > 400 || protein > 300 || fat > 300 || fiber > 100) {
      setError('One of the macro values is above the supported limit.');
      return;
    }
    const variants = form.variants
      .map((variant) => ({
        id: variant.id,
        label: variant.label.trim(),
        portion: num(variant.portion, 1),
      }))
      .filter((variant) => variant.label.length > 0);
    if (variants.some((variant) => variant.portion < 0.5 || variant.portion > 5)) {
      setError('Portion presets must be between 0.5× and 5×.');
      return;
    }
    setSaving(true);
    try {
      await saveMeal(
        {
          name: form.name.trim(),
          emoji: form.emoji,
          category: form.category,
          portionLabel: form.portionLabel.trim() || '1 serving',
          carbsG: carbs,
          proteinG: protein,
          fatG: fat,
          fiberG: fiber,
          notes: form.notes.trim(),
          variants,
        },
        existing?.id,
      );
      toast(existing ? 'Meal updated.' : 'Meal added to memory.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The meal could not be saved.');
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit meal' : 'New meal'}
      subtitle="Enter macros once; your memory uses them for every log."
      size="md"
    >
      <div className="field">
        <span className="field-label">Icon</span>
        <div className="emoji-picker">
          {EMOJI_OPTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className={`emoji-option${form.emoji === emoji ? ' is-active' : ''}`}
              onClick={() => update('emoji', emoji)}
              aria-label={`Icon ${emoji}`}
              aria-pressed={form.emoji === emoji}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="meal-name">
          Meal name
        </label>
        <input
          id="meal-name"
          className="input"
          placeholder="e.g. Margherita Pizza"
          value={form.name}
          autoFocus
          maxLength={80}
          onChange={(event) => update('name', event.target.value)}
        />
      </div>

      <div className="form-grid">
        <div className="field">
          <label className="field-label" htmlFor="meal-category">
            Category
          </label>
          <select
            id="meal-category"
            className="input"
            value={form.category}
            onChange={(event) => update('category', event.target.value as MealCategory)}
          >
            {CATEGORY_ORDER.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABEL[category]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="meal-portion">
            Portion description
          </label>
          <input
            id="meal-portion"
            className="input"
            placeholder="e.g. 1 plate · 350 g"
            value={form.portionLabel}
            maxLength={60}
            onChange={(event) => update('portionLabel', event.target.value)}
          />
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-head">
          <span className="field-label">Macros per portion</span>
          <span className="field-hint">Estimates are fine; your logs will refine them over time.</span>
        </div>
        <div className="macro-input-grid">
          <div className="field">
            <label className="field-label" htmlFor="meal-carbs">
              Carbs (g)
            </label>
            <input
              id="meal-carbs"
              type="number"
              className="input"
              min={0}
              max={400}
              inputMode="decimal"
              placeholder="0"
              value={form.carbsG}
              onChange={(event) => update('carbsG', event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="meal-protein">
              Protein (g)
            </label>
            <input
              id="meal-protein"
              type="number"
              className="input"
              min={0}
              max={300}
              inputMode="decimal"
              placeholder="0"
              value={form.proteinG}
              onChange={(event) => update('proteinG', event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="meal-fat">
              Fat (g)
            </label>
            <input
              id="meal-fat"
              type="number"
              className="input"
              min={0}
              max={300}
              inputMode="decimal"
              placeholder="0"
              value={form.fatG}
              onChange={(event) => update('fatG', event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="meal-fiber">
              Fiber (g)
            </label>
            <input
              id="meal-fiber"
              type="number"
              className="input"
              min={0}
              max={100}
              inputMode="decimal"
              placeholder="0"
              value={form.fiberG}
              onChange={(event) => update('fiberG', event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-head">
          <span className="field-label">Portion presets <span className="optional">(optional)</span></span>
          <button
            type="button"
            className="mini-link"
            onClick={addVariant}
            disabled={form.variants.length >= 6}
          >
            <Icon name="plus" size={12} /> Add preset
          </button>
        </div>
        <span className="field-hint">
          Save the portions you actually eat. They become one-tap choices when you log this meal.
        </span>
        {form.variants.length > 0 && (
          <div className="variant-editor">
            {form.variants.map((variant) => (
              <div className="variant-edit-row" key={variant.id}>
                <input
                  className="input"
                  placeholder="e.g. Small plate"
                  maxLength={40}
                  value={variant.label}
                  aria-label="Preset name"
                  onChange={(event) => updateVariant(variant.id, { label: event.target.value })}
                />
                <div className="variant-portion-input">
                  <input
                    className="input"
                    type="number"
                    min={0.5}
                    max={5}
                    step={0.1}
                    inputMode="decimal"
                    value={variant.portion}
                    aria-label={`${variant.label || 'Preset'} portion multiplier`}
                    onChange={(event) => updateVariant(variant.id, { portion: event.target.value })}
                  />
                  <span>×</span>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => removeVariant(variant.id)}
                  aria-label={`Remove ${variant.label || 'preset'}`}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="macro-preview macro-preview-score">
        <RiskPill score={score} label={`Delayed-rise tendency: ${RISK_LABEL[riskLevel(score)]}`} />
        <span>
          <b>{kcal}</b> kcal
        </span>
        <span>
          {preview.carbsG} g carbs · {preview.proteinG} g protein · {preview.fatG} g fat
        </span>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="meal-notes">
          Notes <span className="optional">(optional)</span>
        </label>
        <textarea
          id="meal-notes"
          className="input textarea"
          placeholder="Portion details, brand, cooking method…"
          value={form.notes}
          onChange={(event) => update('notes', event.target.value)}
        />
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="modal-actions-row">
        <span className="action-hint">
          <Icon name="shield" size={13} />
          Stored only on this device
        </span>
        <div className="action-group">
          <button type="button" className="btn btn-quiet" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : existing ? 'Update meal' : 'Save meal'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
