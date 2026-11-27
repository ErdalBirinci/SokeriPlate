import { buildDelayHeatmap, WEEKDAY_SHORT } from '../../lib/insights';
import type { Entry } from '../../lib/types';

const BLOCKS = ['00', '04', '08', '12', '16', '20'];

export function DelayHeatmap({ entries }: { entries: Entry[] }) {
  const cells = buildDelayHeatmap(entries);
  const total = cells.reduce((sum, cell) => sum + cell.count, 0);

  return (
    <div className="heatmap-wrap">
      <div className="heatmap" role="img" aria-label={`Haftalık gecikmeli pik haritası, ${total} etiketli kayıt`}>
        <span />
        {BLOCKS.map((hour) => (
          <span className="heatmap-hour" key={hour}>
            {hour}
          </span>
        ))}
        {WEEKDAY_SHORT.map((day, dayIndex) => (
          <div className="heatmap-row" key={day}>
            <span className="heatmap-day">{day}</span>
            {BLOCKS.map((hour, block) => {
              const cell = cells[dayIndex * 6 + block];
              const ratio = cell.count ? cell.delayed / cell.count : 0;
              const tone = !cell.count ? 'empty' : ratio >= 0.67 ? 'high' : ratio >= 0.34 ? 'mid' : ratio > 0 ? 'low' : 'calm';
              return (
                <span
                  className={`heat-cell ${tone}`}
                  key={`${day}-${hour}`}
                  title={`${day} ${hour}:00 · ${cell.count} kayıt · ${cell.delayed} yüksek`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="heatmap-legend">
        <span>
          <i className="heat-cell calm" /> hedefte
        </span>
        <span>
          <i className="heat-cell low" /> az
        </span>
        <span>
          <i className="heat-cell mid" /> sık
        </span>
        <span>
          <i className="heat-cell high" /> çok
        </span>
        <span className="heatmap-total">{total} etiketli kayıt</span>
      </div>
      {total === 0 && (
        <p className="muted-line">4. saat etiketleri geldikçe haftalık desen burada görünür.</p>
      )}
    </div>
  );
}
