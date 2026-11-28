import type { Entry, TrafficLight } from '../../lib/types';
import { TRAFFIC_LABEL } from '../../lib/types';
import { useApp } from '../../state/app';
import { toast } from '../ui';

const OPTIONS: TrafficLight[] = ['green', 'yellow', 'red'];

/** One-tap labels below a History or Today row, with an undo toast. */
export function QuickLabelBar({ entry }: { entry: Entry }) {
  const { updateEntry } = useApp();
  const missing = [
    !entry.cgm2h ? ('2h' as const) : null,
    !entry.cgm4h ? ('4h' as const) : null,
  ].filter((slot): slot is '2h' | '4h' => slot !== null);

  if (!missing.length) return null;

  const save = async (slot: '2h' | '4h', label: TrafficLight) => {
    try {
      await updateEntry(
        entry.id,
        slot === '2h' ? { cgm2h: label } : { cgm4h: label },
      );
      toast(`${slot} label saved as ${TRAFFIC_LABEL[label]}.`, 'ok', {
        label: 'Undo',
        onClick: () => {
          void updateEntry(entry.id, slot === '2h' ? { cgm2h: null } : { cgm4h: null }).catch(() => {
            toast('The label could not be undone.', 'error');
          });
        },
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The label could not be saved.', 'error');
    }
  };

  return (
    <div className="quick-label-bar" role="group" aria-label="Quick labels">
      <span className="quick-label-title">Quick label</span>
      {missing.map((slot) => (
        <span className="quick-label-slot" key={slot}>
          <span className="quick-label-key">{slot}</span>
          {OPTIONS.map((label) => (
            <button
              key={label}
              type="button"
              className={`quick-label-option quick-label-${label}`}
              onClick={() => void save(slot, label)}
              aria-label={`Set ${slot} label to ${TRAFFIC_LABEL[label]}`}
              title={`${TRAFFIC_LABEL[label]}`}
            >
              <span className="traffic-dot" aria-hidden="true" />
              <span>{label === 'green' ? 'Green' : label === 'yellow' ? 'Yellow' : 'Red'}</span>
            </button>
          ))}
        </span>
      ))}
    </div>
  );
}
