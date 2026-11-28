import { useEffect, useMemo, useState } from 'react';
import {
  detectCgmVendor,
  inspectCgmFile,
  parseCgmFile,
  suggestCgmLabels,
  type CgmSuggestion,
  type CgmParseOptions,
} from '../../lib/cgm';
import { countLabel, formatDateTime } from '../../lib/format';
import { useApp } from '../../state/app';
import { Icon, Modal, toast } from '../ui';

interface CgmImportWizardProps {
  open: boolean;
  fileName: string;
  text: string;
  onClose: () => void;
}

type Source = 'auto' | 'nightscout' | 'libre' | 'generic';

const SOURCES: Array<{ key: Source; label: string; hint: string }> = [
  { key: 'auto', label: 'Auto-detect', hint: 'Use the columns found in the file.' },
  { key: 'nightscout', label: 'Nightscout JSON', hint: 'Reads entries[].date and sgv.' },
  { key: 'libre', label: 'Libre / Dexcom CSV', hint: 'Maps timestamp and glucose columns automatically.' },
  { key: 'generic', label: 'Generic CSV', hint: 'Choose the timestamp and value columns yourself.' },
];

export function CgmImportWizard({ open, fileName, text, onClose }: CgmImportWizardProps) {
  const { entries, settings, updateEntry, createSafetySnapshot, restoreSafetySnapshot } = useApp();
  const inspection = useMemo(() => inspectCgmFile(text), [text]);
  const vendor = useMemo(() => detectCgmVendor(text), [text]);
  const [source, setSource] = useState<Source>('auto');
  const [delimiter, setDelimiter] = useState(',');
  const [timeIndex, setTimeIndex] = useState(0);
  const [valueIndex, setValueIndex] = useState(1);
  const [mmol, setMmol] = useState(false);
  const [localTimezone, setLocalTimezone] = useState(true);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!open || !inspection) return;
    setSource(inspection.format === 'json' ? 'nightscout' : 'auto');
    setDelimiter(inspection.delimiter || ',');
    setTimeIndex(inspection.suggestedTimeIndex);
    setValueIndex(inspection.suggestedValueIndex);
    setMmol(inspection.suggestedMmol);
    setLocalTimezone(true);
    setApplying(false);
  }, [open, inspection]);

  const format = source === 'nightscout' || inspection?.format === 'json' ? 'json' : 'csv';
  const options = useMemo<CgmParseOptions>(
    () => ({
      format,
      delimiter: format === 'csv' ? delimiter : undefined,
      timeIndex: source === 'generic' || source === 'auto' ? timeIndex : inspection?.suggestedTimeIndex,
      valueIndex: source === 'generic' || source === 'auto' ? valueIndex : inspection?.suggestedValueIndex,
      mmol,
      hasHeader: inspection?.hasHeader,
    }),
    [format, delimiter, source, timeIndex, valueIndex, mmol, inspection],
  );

  const parsed = useMemo(() => {
    try {
      const readings = parseCgmFile(text, options);
      const unique = [...new Map(readings.map((reading) => [reading.at, reading])).values()];
      return { error: '', readings, unique, duplicates: readings.length - unique.length };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'The file could not be parsed.',
        readings: [],
        unique: [],
        duplicates: 0,
      };
    }
  }, [text, options]);

  const suggestions: CgmSuggestion[] = useMemo(
    () => suggestCgmLabels(entries, parsed.unique, settings),
    [entries, parsed.unique, settings],
  );
  const slots2h = suggestions.filter((item) => item.slot === '2h').length;
  const slots4h = suggestions.filter((item) => item.slot === '4h').length;

  const apply = async () => {
    if (!localTimezone) {
      toast('Confirm the timezone before applying labels.', 'error');
      return;
    }
    if (!suggestions.length) return;
    setApplying(true);
    try {
      await createSafetySnapshot('Before CGM label import');
      for (const suggestion of suggestions) {
        await updateEntry(
          suggestion.entry.id,
          suggestion.slot === '2h'
            ? { cgm2h: suggestion.label, cgm2hValue: suggestion.mgdl }
            : { cgm4h: suggestion.label, cgm4hValue: suggestion.mgdl },
        );
      }
      toast(`${countLabel(suggestions.length, 'label')} filled from CGM data.`, 'ok', {
        label: 'Undo import',
        onClick: () => {
          void restoreSafetySnapshot()
            .then(() => toast('CGM import undone.'))
            .catch((err: unknown) =>
              toast(err instanceof Error ? err.message : 'The import could not be undone.', 'error'),
            );
        },
      });
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Some labels could not be saved.', 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import 2/4-hour CGM labels"
      subtitle={fileName ? `${fileName} · review before applying` : 'Review before applying'}
      size="lg"
    >
      {!inspection ? (
        <p className="form-error" role="alert">
          This file could not be inspected. Export a Nightscout JSON or a CSV with a timestamp and glucose column.
        </p>
      ) : (
        <>
          <div className="wizard-step">
            <span className="wizard-step-number">1</span>
            <div>
              <b>Choose the source</b>
              <p>Nothing is uploaded. The file is read in this tab only.</p>
              {vendor && (
                <p className="settings-hint">
                  <Icon name="check" size={13} /> {vendor.label} recognised, columns preselected.
                </p>
              )}
            </div>
          </div>
          <div className="wizard-sources">
            {SOURCES.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`wizard-source${source === item.key ? ' is-active' : ''}`}
                onClick={() => setSource(item.key)}
              >
                <b>{item.label}</b>
                <small>{item.hint}</small>
              </button>
            ))}
          </div>

          {inspection.format === 'csv' && (
            <div className="wizard-mapping">
              <div className="form-grid form-grid-slim">
                <div className="field">
                  <label className="field-label" htmlFor="cgm-delimiter">
                    Delimiter
                  </label>
                  <select
                    id="cgm-delimiter"
                    className="input"
                    value={delimiter}
                    onChange={(event) => setDelimiter(event.target.value)}
                  >
                    <option value=",">Comma</option>
                    <option value=";">Semicolon</option>
                    <option value="\t">Tab</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="cgm-time">
                    Timestamp column
                  </label>
                  <select
                    id="cgm-time"
                    className="input"
                    value={timeIndex}
                    onChange={(event) => setTimeIndex(Number(event.target.value))}
                  >
                    {inspection.headers.map((header, index) => (
                      <option key={`${header}-${index}`} value={index}>
                        {header || `Column ${index + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="cgm-value">
                    Glucose column
                  </label>
                  <select
                    id="cgm-value"
                    className="input"
                    value={valueIndex}
                    onChange={(event) => setValueIndex(Number(event.target.value))}
                  >
                    {inspection.headers.map((header, index) => (
                      <option key={`${header}-${index}`} value={index}>
                        {header || `Column ${index + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="wizard-check">
                  <input type="checkbox" checked={mmol} onChange={(event) => setMmol(event.target.checked)} />
                  Values are mmol/L
                </label>
              </div>
              <p className="field-hint">
                First row: {inspection.sampleRows[0]?.join(' · ') || 'empty'} ·{' '}
                {inspection.hasHeader ? 'header detected' : 'no header detected'}
              </p>
            </div>
          )}

          <div className="wizard-step">
            <span className="wizard-step-number">2</span>
            <div>
              <b>Review the effect</b>
              <p>Only empty labels within ±45 minutes of a reading will be filled.</p>
            </div>
          </div>

          {parsed.error ? (
            <p className="form-error" role="alert">
              {parsed.error}
            </p>
          ) : (
            <div className="wizard-summary">
              <div>
                <b>{parsed.unique.length}</b>
                <span>readings</span>
              </div>
              <div>
                <b>{parsed.duplicates}</b>
                <span>duplicates removed</span>
              </div>
              <div>
                <b>{slots2h}</b>
                <span>2-hour labels</span>
              </div>
              <div>
                <b>{slots4h}</b>
                <span>4-hour labels</span>
              </div>
            </div>
          )}

          {parsed.unique.length > 0 && (
            <div className="wizard-range">
              <span>
                First: {formatDateTime(new Date(parsed.unique[0].at).toISOString())} · {parsed.unique[0].mgdl} mg/dL
              </span>
              <span>
                Last: {formatDateTime(new Date(parsed.unique[parsed.unique.length - 1].at).toISOString())} ·{' '}
                {parsed.unique[parsed.unique.length - 1].mgdl} mg/dL
              </span>
            </div>
          )}

          <label className="wizard-check wizard-timezone">
            <input
              type="checkbox"
              checked={localTimezone}
              onChange={(event) => setLocalTimezone(event.target.checked)}
            />
            These timestamps are in this browser’s local timezone
          </label>
          {!localTimezone && (
            <p className="field-hint">
              Convert the export to your local timezone before importing. No timezone shift is applied automatically.
            </p>
          )}

          {suggestions.length > 0 ? (
            <div className="wizard-suggestions">
              <b>{countLabel(suggestions.length, 'empty label')} ready</b>
              <div className="wizard-suggestion-list">
                {suggestions.slice(0, 5).map((suggestion) => (
                  <span key={`${suggestion.entry.id}-${suggestion.slot}`}>
                    {suggestion.entry.mealName} · {suggestion.slot} · {suggestion.mgdl} mg/dL · ±
                    {suggestion.deltaMinutes} min
                  </span>
                ))}
                {suggestions.length > 5 && <small>+{suggestions.length - 5} more</small>}
              </div>
            </div>
          ) : (
            <p className="muted-line">
              <Icon name="info" size={14} /> No empty labels matched this file. Existing labels are never overwritten.
            </p>
          )}

          <div className="modal-actions-row">
            <span className="action-hint">
              <Icon name="shield" size={13} /> Local file · never uploaded
            </span>
            <div className="action-group">
              <button type="button" className="btn btn-quiet" onClick={onClose} disabled={applying}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void apply()}
                disabled={applying || !suggestions.length || !localTimezone}
              >
                {applying ? 'Applying…' : suggestions.length ? `Apply ${suggestions.length} labels` : 'Nothing to apply'}
              </button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
