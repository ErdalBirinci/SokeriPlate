import { Icon, Ring } from '../ui';

/** Static but detailed product mock used on the landing page. */
export function AppMock() {
  return (
    <div className="appmock">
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

        <div className="appmock-body">
          <aside className="appmock-side">
            <div className="ams-brand">
              <span className="ams-mark" />
              SokeriPlate
            </div>
            <div className="ams-nav">
              <span className="is-active">
                <Icon name="home" size={13} /> Journal
              </span>
              <span>
                <Icon name="book" size={13} /> Meals
              </span>
              <span>
                <Icon name="chart" size={13} /> Analytics
              </span>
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

          <div className="appmock-main">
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

            <div className="ams-alert">
              <span className="ams-alert-icon">
                <Icon name="bell" size={13} />
              </span>
              <div className="ams-alert-copy">
                <b>Margherita Pizza · 3–4 hour</b>
                <small>4 of 5 logs show a delayed rise.</small>
              </div>
              <span className="traffic traffic-yellow">
                <span className="traffic-dot" />
                Watch
              </span>
            </div>

            <div className="ams-section-title">
              Today <span>2 logs</span>
            </div>

            <div className="ams-rows">
              <div className="ams-row">
                <span className="ams-time">19:20</span>
                <span className="ams-emoji">🍕</span>
                <div className="ams-row-main">
                  <b>Margherita Pizza</b>
                  <small>58 g carbs · 5.8 U · dual wave</small>
                </div>
                <span className="traffic traffic-green">
                  <span className="traffic-dot" />2h
                </span>
                <span className="traffic traffic-empty">wait 4h</span>
              </div>
              <div className="ams-row">
                <span className="ams-time">13:05</span>
                <span className="ams-emoji">🍛</span>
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
                <span className="ams-emoji">🥑</span>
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
                <span>🍕</span>
                <div>
                  <b>Margherita Pizza</b>
                  <small>4/5 delayed rises · avg 5.8 U</small>
                </div>
                <Ring value={0.33} size={38} thickness={4} tone="peach">
                  33
                </Ring>
              </div>
              <div className="ams-memory-row">
                <span>🍛</span>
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
        </div>
      </div>

      <div className="appmock-toast">
        <span className="appmock-toast-icon">
          <Icon name="check" size={13} />
        </span>
        <div>
          <b>4-hour labelled</b>
          <small>Pizza · above target · added to memory</small>
        </div>
      </div>
    </div>
  );
}
