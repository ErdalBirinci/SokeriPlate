import { useEffect, useState } from 'react';
import { Icon, Ring } from '../ui';
import { FoodArt, type FoodName } from './FoodArt';

type View = 'journal' | 'history' | 'memory';

const VIEWS: View[] = ['journal', 'history', 'memory'];

const HISTORY_ROWS: Array<{
  time: string;
  food: FoodName;
  name: string;
  meta: string;
  two: string;
  four: string;
}> = [
  { time: '20:40', food: 'padthai', name: 'Pad Thai', meta: '61 g carbs · 4.8 U · extended', two: 'green', four: 'green' },
  { time: '19:20', food: 'pizza', name: 'Margherita Pizza', meta: '58 g carbs · 5.8 U · dual wave', two: 'green', four: 'red' },
  { time: '13:05', food: 'biryani', name: 'Chicken Biryani', meta: '64 g carbs · 5.8 U · dual wave', two: 'green', four: 'green' },
  { time: '12:20', food: 'salad', name: 'Greek Salad & Pita', meta: '38 g carbs · 3.2 U · standard', two: 'green', four: 'green' },
  { time: '08:10', food: 'avocado', name: 'Avocado Toast & Egg', meta: '34 g carbs · 3.7 U · standard', two: 'yellow', four: 'yellow' },
  { time: '07:40', food: 'yogurt', name: 'Berry Yogurt Bowl', meta: '26 g carbs · 2.8 U · standard', two: 'green', four: 'yellow' },
];

const MEMORY_ROWS: Array<{ food: FoodName; name: string; rate: number; note: string }> = [
  { food: 'pizza', name: 'Margherita Pizza', rate: 0.33, note: '4/5 delayed · n=5' },
  { food: 'biryani', name: 'Chicken Biryani', rate: 1, note: '4/4 in range · n=4' },
  { food: 'padthai', name: 'Pad Thai', rate: 0.75, note: '3/4 in range · n=4' },
];

/** A small, interactive product preview that cycles through three real screens. */
export function AppMock() {
  const [view, setView] = useState<View>('journal');
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [compact, setCompact] = useState(false);
  const [pizza4h, setPizza4h] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 1024px)');
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (
      paused ||
      hovered ||
      compact ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setView((current) => VIEWS[(VIEWS.indexOf(current) + 1) % VIEWS.length]);
    }, 5600);
    return () => window.clearInterval(timer);
  }, [paused, hovered, compact]);

  const selectView = (next: View) => {
    setPaused(true);
    setView(next);
  };

  return (
    <div
      className="appmock"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setPaused(true)}
    >
      <div className="appmock-window">
        <div className="appmock-bar">
          <span className="appmock-dot" />
          <span className="appmock-dot" />
          <span className="appmock-dot" />
          <div className="appmock-url">
            <Icon name="shield" size={11} />
            sokeriplate.local/app
          </div>
          <div className="appmock-local">Local</div>
        </div>

        <div className="appmock-tabs" role="tablist" aria-label="Product preview screens">
          {VIEWS.map((item) => (
            <button
              key={item}
              id={`appmock-tab-${item}`}
              type="button"
              role="tab"
              aria-selected={view === item}
              aria-controls="appmock-panel"
              className={view === item ? 'is-active' : ''}
              onClick={() => selectView(item)}
            >
              {item === 'journal' ? 'Journal' : item === 'history' ? 'History' : 'Memory'}
            </button>
          ))}
          <span className={`appmock-tour-label${paused || hovered || compact ? ' is-paused' : ''}`}>
            <span className="appmock-tour-dot" />
            {paused || hovered ? 'Paused' : compact ? 'Tap tabs' : 'Auto tour'}
          </span>
        </div>

        <div className="appmock-body">
          <aside className="appmock-side">
            <div className="ams-brand">
              <span className="ams-mark" />
              SokeriPlate
            </div>
            <div className="ams-nav">
              <button
                type="button"
                className={view === 'journal' ? 'is-active' : ''}
                onClick={() => selectView('journal')}
              >
                <Icon name="home" size={13} /> Journal
              </button>
              <button
                type="button"
                className={view === 'history' ? 'is-active' : ''}
                onClick={() => selectView('history')}
              >
                <Icon name="book" size={13} /> History
              </button>
              <button
                type="button"
                className={view === 'memory' ? 'is-active' : ''}
                onClick={() => selectView('memory')}
              >
                <Icon name="chart" size={13} /> Memory
              </button>
              <span>
                <Icon name="settings" size={13} /> Settings
              </span>
            </div>
            <div className="ams-note">
              <span className="ams-note-dot" />
              <b>Local vault</b>
              <small>128 KB · on this device</small>
            </div>
          </aside>

          <div
            className="appmock-main"
            id="appmock-panel"
            role="tabpanel"
            aria-labelledby={`appmock-tab-${view}`}
          >
            {view === 'journal' && (
              <div className="appmock-view">
                <div className="ams-head">
                  <div>
                    <small>Friday, November 27</small>
                    <b>Good evening, Alex</b>
                  </div>
                  <span className="ams-btn">
                    <Icon name="plus" size={12} /> Log a meal
                  </span>
                </div>

                <div className="ams-stats">
                  <div>
                    <span>In range in 30 days</span>
                    <b>72%</b>
                    <em>+8 points</em>
                  </div>
                  <div>
                    <span>Delayed rises</span>
                    <b>6</b>
                    <em>4-hour logs</em>
                  </div>
                  <div>
                    <span>Average bolus</span>
                    <b>5.4 U</b>
                    <em>9 meals</em>
                  </div>
                </div>

                <div className={`ams-alert${pizza4h ? ' is-labelled' : ''}`}>
                  <span className="ams-alert-icon">
                    <Icon name={pizza4h ? 'check' : 'bell'} size={13} />
                  </span>
                  <div className="ams-alert-copy">
                    <b>Margherita Pizza · {pizza4h ? '4-hour saved' : '3–4 hour'}</b>
                    <small>{pizza4h ? 'Added to this meal’s memory.' : '4 of 5 logs show a delayed rise.'}</small>
                  </div>
                  {pizza4h ? (
                    <span className="traffic traffic-green">
                      <span className="traffic-dot" />
                      Labelled
                    </span>
                  ) : (
                    <button type="button" className="ams-label-btn" onClick={() => setPizza4h(true)}>
                      Label 4h
                    </button>
                  )}
                </div>

                <div className="ams-section-title">
                  Today <span>2 logs</span>
                </div>

                <div className="ams-rows">
                  <div className="ams-row">
                    <span className="ams-time">19:20</span>
                    <span className="ams-emoji">
                      <FoodArt name="pizza" size={22} />
                    </span>
                    <div className="ams-row-main">
                      <b>Margherita Pizza</b>
                      <small>58 g carbs · 5.8 U · dual wave</small>
                    </div>
                    <span className="traffic traffic-green">
                      <span className="traffic-dot" />2h
                    </span>
                    {pizza4h ? (
                      <span className="traffic traffic-green">
                        <span className="traffic-dot" />4h
                      </span>
                    ) : (
                      <button type="button" className="ams-wait" onClick={() => setPizza4h(true)}>
                        wait 4h
                      </button>
                    )}
                  </div>
                  <div className="ams-row">
                    <span className="ams-time">13:05</span>
                    <span className="ams-emoji">
                      <FoodArt name="biryani" size={22} />
                    </span>
                    <div className="ams-row-main">
                      <b>Chicken Biryani</b>
                      <small>64 g carbs · 5.8 U · dual wave</small>
                    </div>
                    <span className="traffic traffic-green">
                      <span className="traffic-dot" />2h
                    </span>
                    <span className="traffic traffic-green">
                      <span className="traffic-dot" />4h
                    </span>
                  </div>
                  <div className="ams-row">
                    <span className="ams-time">08:10</span>
                    <span className="ams-emoji">
                      <FoodArt name="avocado" size={22} />
                    </span>
                    <div className="ams-row-main">
                      <b>Avocado Toast &amp; Egg</b>
                      <small>34 g carbs · 3.7 U · standard</small>
                    </div>
                    <span className="traffic traffic-yellow">
                      <span className="traffic-dot" />2h
                    </span>
                    <span className="traffic traffic-yellow">
                      <span className="traffic-dot" />4h
                    </span>
                  </div>
                </div>

                <div className="ams-memory">
                  <div className="ams-memory-head">
                    <b>Memory</b>
                    <small>most delayed</small>
                  </div>
                  <div className="ams-memory-row">
                    <FoodArt name="pizza" size={22} />
                    <div>
                      <b>Margherita Pizza</b>
                      <small>{pizza4h ? '5/5 delayed rises' : '4/5 delayed rises'} · avg 5.8 U</small>
                    </div>
                    <Ring value={pizza4h ? 0.66 : 0.33} size={38} thickness={4} tone="peach">
                      {pizza4h ? 66 : 33}
                    </Ring>
                  </div>
                  <div className="ams-memory-row">
                    <FoodArt name="biryani" size={22} />
                    <div>
                      <b>Chicken Biryani</b>
                      <small>4/4 in range · avg 5.8 U</small>
                    </div>
                    <Ring value={1} size={38} thickness={4}>
                      100
                    </Ring>
                  </div>
                </div>
              </div>
            )}

            {view === 'history' && (
              <div className="appmock-view">
                <div className="ams-head">
                  <div>
                    <small>Last 30 days</small>
                    <b>History</b>
                  </div>
                  <span className="ams-filter">All meals · 2h + 4h</span>
                </div>
                <div className="ams-search">
                  <Icon name="book" size={12} />
                  Search meals, dates or labels
                  <kbd>⌘ K</kbd>
                </div>
                <div className="ams-section-title">
                  Recent logs <span>24 meals</span>
                </div>
                <div className="ams-history">
                  {HISTORY_ROWS.map((row) => (
                    <div className="ams-history-row" key={`${row.time}-${row.name}`}>
                      <span className="ams-time">{row.time}</span>
                      <FoodArt name={row.food} size={24} />
                      <div>
                        <b>{row.name}</b>
                        <small>{row.meta}</small>
                      </div>
                      <span className={`traffic traffic-${row.two}`}>
                        <span className="traffic-dot" />2h
                      </span>
                      <span className={`traffic traffic-${row.four}`}>
                        <span className="traffic-dot" />4h
                      </span>
                    </div>
                  ))}
                </div>
                <div className="ams-history-foot">
                  <span>
                    <span className="traffic-dot" /> 2-hour green
                  </span>
                  <span>
                    <span className="traffic-dot" /> 4-hour delayed
                  </span>
                  <b>Export JSON</b>
                </div>
              </div>
            )}

            {view === 'memory' && (
              <div className="appmock-view">
                <div className="ams-head">
                  <div>
                    <small>Built from your own logs</small>
                    <b>What repeats</b>
                  </div>
                  <span className="ams-filter">n=13 labels</span>
                </div>
                <div className="ams-memory-grid">
                  {MEMORY_ROWS.map((row) => (
                    <div className="ams-memory-tile" key={row.name}>
                      <div className="ams-memory-tile-head">
                        <FoodArt name={row.food} size={26} />
                        <Ring value={row.rate} size={42} thickness={4} tone={row.rate < 0.5 ? 'peach' : 'mint'}>
                          {Math.round(row.rate * 100)}
                        </Ring>
                      </div>
                      <b>{row.name}</b>
                      <small>{row.note}</small>
                      <div className="ams-confidence" aria-label={`${row.note}, sample ${row.name}`}>
                        {Array.from({ length: 5 }).map((_, index) => (
                          <i key={index} className={index < Math.max(2, Math.round(row.rate * 5)) ? 'on' : ''} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="ams-recent-labels">
                  <div className="ams-recent-head">
                    <b>Recent 4-hour labels</b>
                    <small>last 7 days</small>
                  </div>
                  <div className="ams-recent-row">
                    <span>Today</span>
                    <FoodArt name="pizza" size={18} />
                    <b>Margherita Pizza</b>
                    <span className="traffic traffic-red">
                      <span className="traffic-dot" />4h
                    </span>
                  </div>
                  <div className="ams-recent-row">
                    <span>Yesterday</span>
                    <FoodArt name="biryani" size={18} />
                    <b>Chicken Biryani</b>
                    <span className="traffic traffic-green">
                      <span className="traffic-dot" />4h
                    </span>
                  </div>
                  <div className="ams-recent-row">
                    <span>Mon</span>
                    <FoodArt name="padthai" size={18} />
                    <b>Pad Thai</b>
                    <span className="traffic traffic-green">
                      <span className="traffic-dot" />4h
                    </span>
                  </div>
                </div>
                <div className="ams-memory-chart">
                  <div>
                    <b>When the rise happens</b>
                    <small>Most late labels land at 3–4 hours</small>
                  </div>
                  <div className="ams-memory-bars" aria-hidden="true">
                    {[0.22, 0.38, 0.82, 1].map((height, index) => (
                      <i key={height} className={index >= 2 ? 'is-hot' : ''} style={{ height: `${height * 100}%` }} />
                    ))}
                  </div>
                  <div className="ams-chart-axis" aria-hidden="true">
                    <span>0h</span>
                    <span>2h</span>
                    <span>3h</span>
                    <span>4h</span>
                  </div>
                </div>
                <div className="ams-memory-note">
                  <Icon name="info" size={12} />
                  One meal is a result. Five are a pattern. Averages only, never a dose suggestion.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {view === 'journal' && (
        <div className="appmock-toast" aria-live="polite">
          <span className="appmock-toast-icon">
            <Icon name={pizza4h ? 'check' : 'clock'} size={13} />
          </span>
          <div>
            <b>{pizza4h ? '4-hour labelled' : '2-hour labelled'}</b>
            <small>{pizza4h ? 'Pizza · above target · added to memory' : 'Pizza · still needs a 4-hour check'}</small>
          </div>
        </div>
      )}
    </div>
  );
}
