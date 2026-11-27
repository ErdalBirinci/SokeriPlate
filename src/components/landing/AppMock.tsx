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
          <div className="appmock-local">Yerel</div>
        </div>

        <div className="appmock-body">
          <aside className="appmock-side">
            <div className="ams-brand">
              <span className="ams-mark" />
              SokeriPlate
            </div>
            <div className="ams-nav">
              <span className="is-active">
                <Icon name="home" size={13} /> Günlük
              </span>
              <span>
                <Icon name="book" size={13} /> Yemekler
              </span>
              <span>
                <Icon name="chart" size={13} /> Analiz
              </span>
              <span>
                <Icon name="settings" size={13} /> Ayarlar
              </span>
            </div>
            <div className="ams-note">
              <span className="ams-note-dot" />
              <b>Yerel kasa</b>
              <small>128 KB · bu cihazda</small>
            </div>
          </aside>

          <div className="appmock-main">
            <div className="ams-head">
              <div>
                <small>Cuma, 27 Kasım</small>
                <b>İyi akşamlar, Ece</b>
              </div>
              <span className="ams-btn">
                <Icon name="plus" size={12} /> Öğün kaydet
              </span>
            </div>

            <div className="ams-stats">
              <div>
                <span>30 günde hedefte</span>
                <b>72%</b>
                <em>+8 puan</em>
              </div>
              <div>
                <span>Gecikmeli pik</span>
                <b>6</b>
                <em>4. saat kaydı</em>
              </div>
              <div>
                <span>Ortalama bolus</span>
                <b>5.4 Ü</b>
                <em>9 yemek</em>
              </div>
            </div>

            <div className="ams-alert">
              <span className="ams-alert-icon">
                <Icon name="bell" size={13} />
              </span>
              <div className="ams-alert-copy">
                <b>Pizza Margherita · 3–4. saat</b>
                <small>5 kaydının 4&apos;ünde gecikmeli yükseliş var.</small>
              </div>
              <span className="traffic traffic-yellow">
                <span className="traffic-dot" />
                İzle
              </span>
            </div>

            <div className="ams-section-title">
              Bugün <span>2 kayıt</span>
            </div>

            <div className="ams-rows">
              <div className="ams-row">
                <span className="ams-time">19:20</span>
                <span className="ams-emoji">🍕</span>
                <div className="ams-row-main">
                  <b>Pizza Margherita</b>
                  <small>58 g KH · 5.8 Ü · çift dalga</small>
                </div>
                <span className="traffic traffic-green">
                  <span className="traffic-dot" />2s
                </span>
                <span className="traffic traffic-empty">4s bekle</span>
              </div>
              <div className="ams-row">
                <span className="ams-time">13:05</span>
                <span className="ams-emoji">🍗</span>
                <div className="ams-row-main">
                  <b>Izgara Tavuk &amp; Bulgur</b>
                  <small>46 g KH · 4.6 Ü · standart</small>
                </div>
                <span className="traffic traffic-green">
                  <span className="traffic-dot" />2s
                </span>
                <span className="traffic traffic-green">
                  <span className="traffic-dot" />4s
                </span>
              </div>
              <div className="ams-row">
                <span className="ams-time">08:10</span>
                <span className="ams-emoji">🥨</span>
                <div className="ams-row-main">
                  <b>Simit &amp; Beyaz Peynir</b>
                  <small>47 g KH · 4.5 Ü · standart</small>
                </div>
                <span className="traffic traffic-yellow">
                  <span className="traffic-dot" />2s
                </span>
                <span className="traffic traffic-yellow">
                  <span className="traffic-dot" />4s
                </span>
              </div>
            </div>

            <div className="ams-memory">
              <div className="ams-memory-head">
                <b>Hafıza</b>
                <small>en yüksek risk</small>
              </div>
              <div className="ams-memory-row">
                <span>🍕</span>
                <div>
                  <b>Pizza Margherita</b>
                  <small>4/5 gecikmeli yükseliş · ort. 5.8 Ü</small>
                </div>
                <Ring value={0.33} size={38} thickness={4} tone="peach">
                  33
                </Ring>
              </div>
              <div className="ams-memory-row">
                <span>🍗</span>
                <div>
                  <b>Izgara Tavuk &amp; Bulgur</b>
                  <small>4/4 hedefte · ort. 4.6 Ü</small>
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
          <b>4. saat etiketlendi</b>
          <small>Pizza · hedef üstü · hafızaya eklendi</small>
        </div>
      </div>
    </div>
  );
}
