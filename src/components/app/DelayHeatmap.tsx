import { buildDelayHeatmap, WEEKDAY_SHORT } from '../../lib/insights';
import { countLabel } from '../../lib/format';
import type { Entry } from '../../lib/types';

const BLOCKS = ['00', '04', '08', '12', '16', '20'];

export function DelayHeatmap({ entries }: { entries: Entry[] }) {
  const cells = buildDelayHeatmap(entries);
  const total = cells.reduce((sum, cell) => sum + cell.count, 0);

  return (
    <div className="heatmap-wrap">
      <div className="heatmap" role="group" aria-label={`Weekly delayed-rise map, ${countLabel(total, 'labelled log')}`}>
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
                  role="img"
                  tabIndex={cell.count ? 0 : -1}
                  aria-label={`${day} ${hour}:00–${String(Number(hour) + 4).padStart(2, '0')}:00, ${countLabel(cell.count, 'log')}, ${cell.delayed} with a delayed rise`}
                  data-tip={`${day} ${hour}:00 · ${countLabel(cell.count, 'log')} · ${cell.delayed} delayed`}
                  title={`${day} ${hour}:00 · ${countLabel(cell.count, 'log')} · ${cell.delayed} delayed`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="heatmap-legend">
        <span>
          <i className="heat-cell calm" /> no delayed rise
        </span>
        <span>
          <i className="heat-cell low" /> few
        </span>
        <span>
          <i className="heat-cell mid" /> frequent
        </span>
        <span>
          <i className="heat-cell high" /> many
        </span>
        <span className="heatmap-total">{total} labelled logs · hover or focus a cell for counts</span>
      </div>
      <p className="heatmap-definition">
        Delayed rise = the 2-hour label is not red and the 4-hour label is not green. The map shows your own logs only.
      </p>
      {total === 0 && (
        <p className="muted-line">Your weekly pattern appears here as 4-hour labels come in.</p>
      )}
    </div>
  );
}
