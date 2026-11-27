import { useEffect, useState } from 'react';
import { num } from '../../lib/format';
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
}

const EMPTY: FormState = {
  name: '',
  emoji: '🍽',
  category: 'ana',
  portionLabel: '1 porsiyon',
  carbsG: '',
  proteinG: '',
  fatG: '',
  fiberG: '',
  notes: '',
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

  const preview = {
    carbsG: Math.max(0, num(form.carbsG)),
    proteinG: Math.max(0, num(form.proteinG)),
    fatG: Math.max(0, num(form.fatG)),
  };
  const score = macroPizzaScore(preview);
  const kcal = Math.round(preview.carbsG * 4 + preview.proteinG * 4 + preview.fatG * 9);

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError('Yemeğe bir isim ver.');
      return;
    }
    if (num(form.carbsG, -1) < 0 || num(form.proteinG, -1) < 0 || num(form.fatG, -1) < 0) {
      setError('Makrolar negatif olamaz.');
      return;
    }
    setSaving(true);
    try {
      await saveMeal(
        {
          name: form.name.trim(),
          emoji: form.emoji,
          category: form.category,
          portionLabel: form.portionLabel.trim() || '1 porsiyon',
          carbsG: Math.max(0, num(form.carbsG)),
          proteinG: Math.max(0, num(form.proteinG)),
          fatG: Math.max(0, num(form.fatG)),
          fiberG: Math.max(0, num(form.fiberG)),
          notes: form.notes.trim(),
        },
        existing?.id,
      );
      toast(existing ? 'Yemek güncellendi.' : 'Yemek hafızaya eklendi.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yemek kaydedilemedi.');
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Yemeği düzenle' : 'Yeni yemek'}
      subtitle="Makrolar bir kez girilir, hafıza her öğünde kullanır."
      size="md"
    >
      <div className="field">
        <span className="field-label">Simge</span>
        <div className="emoji-picker">
          {EMOJI_OPTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className={`emoji-option${form.emoji === emoji ? ' is-active' : ''}`}
              onClick={() => update('emoji', emoji)}
              aria-label={`Simge ${emoji}`}
              aria-pressed={form.emoji === emoji}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="meal-name">
          Yemek adı
        </label>
        <input
          id="meal-name"
          className="input"
          placeholder="örn. Pizza Margherita"
          value={form.name}
          autoFocus
          maxLength={80}
          onChange={(event) => update('name', event.target.value)}
        />
      </div>

      <div className="form-grid">
        <div className="field">
          <label className="field-label" htmlFor="meal-category">
            Kategori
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
            Porsiyon tanımı
          </label>
          <input
            id="meal-portion"
            className="input"
            placeholder="örn. 1 tabak · 350 g"
            value={form.portionLabel}
            maxLength={60}
            onChange={(event) => update('portionLabel', event.target.value)}
          />
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-head">
          <span className="field-label">Porsiyon başına makrolar</span>
          <span className="field-hint">Tahmini değerler yeterli; zamanla kayıtlarınla netleşir.</span>
        </div>
        <div className="macro-input-grid">
          <div className="field">
            <label className="field-label" htmlFor="meal-carbs">
              Karbonhidrat (g)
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
              Yağ (g)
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
              Lif (g)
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

      <div className="macro-preview macro-preview-score">
        <RiskPill score={score} label={`Pizza Etkisi: ${RISK_LABEL[riskLevel(score)]}`} />
        <span>
          <b>{kcal}</b> kcal
        </span>
        <span>
          {preview.carbsG} g KH · {preview.proteinG} g protein · {preview.fatG} g yağ
        </span>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="meal-notes">
          Not <span className="optional">(isteğe bağlı)</span>
        </label>
        <textarea
          id="meal-notes"
          className="input textarea"
          placeholder="Porsiyon detayı, marka, pişirme şekli…"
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
          Yalnızca bu cihazda saklanır
        </span>
        <div className="action-group">
          <button type="button" className="btn btn-quiet" onClick={onClose} disabled={saving}>
            Vazgeç
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Kaydediliyor…' : existing ? 'Yemeği güncelle' : 'Yemeği kaydet'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
