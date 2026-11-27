import { useMemo } from 'react';
import { downloadReminder } from '../../lib/calendar';
import { formatClock, relativeDay } from '../../lib/format';
import { pendingLabels } from '../../lib/insights';
import { useApp } from '../../state/app';
import { EmptyState, Icon, Modal, TrafficPicker, toast } from '../ui';

export function TagCoachModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { meals, entries, updateEntry } = useApp();
  const pending = useMemo(() => pendingLabels(entries), [entries]);

  const emojiFor = (mealId: string) => meals.find((meal) => meal.id === mealId)?.emoji ?? '🍽';

  const applyLabel = async (
    id: string,
    patch: { cgm2h?: 'green' | 'yellow' | 'red' | null; cgm4h?: 'green' | 'yellow' | 'red' | null },
  ) => {
    try {
      await updateEntry(id, patch);
    } catch {
      toast('The label could not be saved.', 'error');
    }
  };

  const snooze = async (id: string) => {
    try {
      await updateEntry(id, { snoozedUntil: new Date(Date.now() + 60 * 60_000).toISOString() });
      toast('Reminder snoozed for one hour.');
    } catch {
      toast('The reminder could not be snoozed.', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Label coach"
      subtitle="2-hour and 4-hour results in one place. Saved the moment you tap."
      size="lg"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      }
    >
      {pending.length === 0 ? (
        <EmptyState
          icon="check"
          title="No labels waiting"
          text="Logs that are due for a label appear here one by one. Check back after the 2-hour mark."
        />
      ) : (
        <div className="coach-list">
          {pending.map(({ entry, needs, ageHours }) => (
            <article className="coach-card" key={entry.id}>
              <div className="coach-head">
                <span className="coach-emoji" aria-hidden="true">
                  {emojiFor(entry.mealId)}
                </span>
                <div className="coach-meta">
                  <b>{entry.mealName}</b>
                  <small>
                    {relativeDay(entry.eatenAt)} · {formatClock(entry.eatenAt)} ·{' '}
                    {Math.floor(ageHours)} hr ago
                  </small>
                </div>
                <span className="coach-needs">
                  {needs.map((need) => (
                    <span className="coach-need" key={need}>
                      {need === '2h' ? '2-hour' : '4-hour'}
                    </span>
                  ))}
                </span>
              </div>

              <div className="coach-grid">
                {needs.includes('2h') && (
                  <TrafficPicker
                    label="2-hour"
                    hint="2 hours after the meal"
                    value={entry.cgm2h}
                    onChange={(value) => void applyLabel(entry.id, { cgm2h: value })}
                  />
                )}
                {needs.includes('4h') && (
                  <TrafficPicker
                    label="4-hour"
                    hint="Delayed-rise window"
                    value={entry.cgm4h}
                    onChange={(value) => void applyLabel(entry.id, { cgm4h: value })}
                  />
                )}
              </div>

              <div className="coach-foot">
                <span>Labels save instantly.</span>
                <span className="coach-foot-actions">
                  <button type="button" className="mini-link" onClick={() => void snooze(entry.id)}>
                    Snooze 1h
                  </button>
                  <button
                    type="button"
                    className="panel-link"
                    onClick={() => {
                      downloadReminder(
                        entry,
                        needs.map((need) => (need === '2h' ? 2 : 4)),
                      );
                      toast('Calendar file downloaded.');
                    }}
                  >
                    <Icon name="calendar" size={14} />
                    Add to calendar
                  </button>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </Modal>
  );
}
