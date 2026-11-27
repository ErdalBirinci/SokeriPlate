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

  const applyLabel = async (id: string, patch: { cgm2h?: 'green' | 'yellow' | 'red'; cgm4h?: 'green' | 'yellow' | 'red' }) => {
    try {
      await updateEntry(id, patch);
    } catch {
      toast('Etiket kaydedilemedi.', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Etiket koçu"
      subtitle="2. ve 4. saat sonuçları tek ekranda. Dokunduğun an kaydedilir."
      size="lg"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Kapat
        </button>
      }
    >
      {pending.length === 0 ? (
        <EmptyState
          icon="check"
          title="Bekleyen etiket yok"
          text="Etiket zamanı gelen kayıtlar burada tek tek görünür. 2. saatten sonra uğradığında hazır olacak."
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
                    {Math.floor(ageHours)} sa önce
                  </small>
                </div>
                <span className="coach-needs">
                  {needs.map((need) => (
                    <span className="coach-need" key={need}>
                      {need === '2h' ? '2. saat' : '4. saat'}
                    </span>
                  ))}
                </span>
              </div>

              <div className="coach-grid">
                {needs.includes('2h') && (
                  <TrafficPicker
                    label="2. saat"
                    hint="Yemekten 2 saat sonra"
                    value={entry.cgm2h}
                    onChange={(value) => {
                      if (value) void applyLabel(entry.id, { cgm2h: value });
                    }}
                  />
                )}
                {needs.includes('4h') && (
                  <TrafficPicker
                    label="4. saat"
                    hint="Gecikmeli pik penceresi"
                    value={entry.cgm4h}
                    onChange={(value) => {
                      if (value) void applyLabel(entry.id, { cgm4h: value });
                    }}
                  />
                )}
              </div>

              <div className="coach-foot">
                <span>Etiketler anında kaydedilir.</span>
                <button
                  type="button"
                  className="panel-link"
                  onClick={() => {
                    downloadReminder(
                      entry,
                      needs.map((need) => (need === '2h' ? 2 : 4)),
                    );
                    toast('Takvim dosyası indirildi.');
                  }}
                >
                  <Icon name="calendar" size={14} />
                  Takvime ekle
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Modal>
  );
}
