import { useEffect, useId, useRef, useState } from 'react';
import {
  formatHandoffRange,
  handoffMidpoint,
  handoffToMealInput,
  parseHandoff,
  type HandoffFile,
} from '../../lib/handoff';
import type { HandoffConfidence } from '../../lib/handoff';
import { useApp } from '../../state/app';
import { Icon, Modal, toast } from '../ui';

const CONFIDENCE_LABEL: Record<HandoffConfidence, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

interface SokeriHandoffModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Reads the file SokeriMenu exports and shows it before anything is saved.
 * The range stays visible; the meal record gets the midpoint and says so.
 */
export function SokeriHandoffModal({ open, onClose }: SokeriHandoffModalProps) {
  const { saveMeal } = useApp();
  const [fileName, setFileName] = useState('');
  const [file, setFile] = useState<HandoffFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (open) return;
    setFileName('');
    setFile(null);
    setError(null);
    setSaving(false);
    if (inputRef.current) inputRef.current.value = '';
  }, [open]);

  const choose = async (selected: File | undefined) => {
    if (!selected) return;
    setFileName(selected.name);
    setError(null);
    setFile(null);
    try {
      const text = await selected.text();
      setFile(parseHandoff(text));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The file could not be read.');
    }
  };

  const add = async () => {
    if (!file) return;
    setSaving(true);
    setError(null);
    try {
      await saveMeal(handoffToMealInput(file));
      toast(`“${file.meal.name}” added to your meals.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The meal could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import a SokeriMenu file"
      subtitle="Add one menu estimate to your meal library."
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void add()}
            disabled={!file || saving}
          >
            <Icon name="upload" size={15} />
            {saving ? 'Adding…' : 'Add to meals'}
          </button>
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor={inputId}>
          SokeriMenu file
        </label>
        <input
          ref={inputRef}
          id={inputId}
          className="input"
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            const selected = event.target.files?.[0];
            void choose(selected);
          }}
        />
        <p className="field-hint">
          Choose the .json file SokeriMenu saved after an estimate. It is read in this tab and never
          uploaded.
        </p>
        {fileName && <p className="field-hint">Selected: {fileName}</p>}
      </div>

      {error && (
        <p className="handoff-error" role="alert">
          <Icon name="alert" size={14} />
          {error}
        </p>
      )}

      {file && (
        <div className="handoff-preview">
          <h3>{file.meal.name}</h3>
          <div className="handoff-facts">
            <span>
              <b>{formatHandoffRange(file.meal.carbsLow, file.meal.carbsHigh)}</b> carbohydrate
            </span>
            <span>{CONFIDENCE_LABEL[file.meal.confidence]} confidence</span>
            {file.meal.restaurant && <span>{file.meal.restaurant}</span>}
          </div>
          {file.meal.dishes.length > 0 && (
            <ul>
              {file.meal.dishes.slice(0, 8).map((dish) => (
                <li key={dish.name}>
                  {dish.name} — {formatHandoffRange(dish.carbsLow, dish.carbsHigh)}
                </li>
              ))}
            </ul>
          )}
          {file.meal.missingInformation.length > 0 && (
            <p className="handoff-note">The menu leaves out: {file.meal.missingInformation.join('; ')}.</p>
          )}
          <p className="handoff-note">
            SokeriPlate stores <b>{handoffMidpoint(file.meal)} g</b>, the midpoint of this range. That
            number is an assumption, not a measurement. SokeriMenu is an educational food tool, not a
            dosing calculator, and this adds no insulin data.
          </p>
        </div>
      )}
    </Modal>
  );
}
