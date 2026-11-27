import { useEffect } from 'react';
import { AppMock } from '../components/landing/AppMock';
import { GlucoseCurve } from '../components/landing/GlucoseCurve';
import { HeroArt } from '../components/landing/HeroArt';
import { Icon, Logo, Ring, type IconName } from '../components/ui';
import { navigate } from '../lib/router';

const NAV_LINKS = [
  { href: '#pizza-etkisi', label: 'Pizza Etkisi' },
  { href: '#nasil-calisir', label: 'Nasıl çalışır' },
  { href: '#ozellikler', label: 'Özellikler' },
  { href: '#gizlilik', label: 'Gizlilik' },
  { href: '#sss', label: 'SSS' },
];

const MARQUEE_MEALS = [
  '🍕 Pizza Margherita',
  '🍝 Makarna Bolonez',
  '🫓 Lahmacun',
  '🍛 Kuru Fasulye & Pilav',
  '🍣 Sushi · 8 parça',
  '🥨 Simit & Peynir',
  '🍗 Izgara Tavuk & Bulgur',
  '🥣 Mercimek Çorbası',
  '🍓 Yoğurtlu Meyve Kâsesi',
  '🍔 Ev yapımı burger',
];

const STORY_NOTES = [
  {
    title: '2. saat · iyi görünüyor',
    text: 'Standart bolus çalıştı, etiket yeşil. Eğri düz ve güven verici.',
  },
  {
    title: '3–4. saat · gecikmeli pik',
    text: 'Yağ ve protein karbonhidratın emilimini geciktirdi. Bolusun etkisi bitti, yükseliş yeni başladı.',
  },
  {
    title: 'Sonraki sefer · kişisel hafıza',
    text: 'SokeriPlate aynı yemekteki gecikme oranını ve ortalama bolusunu hatırlatır. Tahmin değil, geçmiş.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Öğünü bir kez tanımla',
    text: 'Yemeğin karbonhidrat, protein ve yağ değerlerini gir. Porsiyon etiketiyle birlikte kütüphanende kalsın.',
    art: (
      <div className="step-art step-art-meal">
        <span className="step-emoji">🍕</span>
        <div className="step-macro">
          <span>58 g KH</span>
          <span>17 g yağ</span>
          <span>16 g protein</span>
        </div>
      </div>
    ),
  },
  {
    number: '02',
    title: 'Bolusu ve saatini yaz',
    text: 'Standart, uzatılmış ya da çift dalga. Kaç ünite yaptığını ve öğünün saatini kaydet.',
    art: (
      <div className="step-art step-art-bolus">
        <div className="step-bolus-value">
          5.8<small>Ü</small>
        </div>
        <span className="step-bolus-tag">çift dalga · %35 / 3 sa</span>
      </div>
    ),
  },
  {
    number: '03',
    title: '2. ve 4. saati etiketle',
    text: 'Yeşil, sarı, kırmızı. Tek dokunuş. Uygulama hangi öğünlerin takip beklediğini kendisi hatırlatır.',
    art: (
      <div className="step-art step-art-tags">
        <span className="traffic traffic-green">
          <span className="traffic-dot" />2s · Yeşil
        </span>
        <span className="traffic traffic-red">
          <span className="traffic-dot" />4s · Yüksek
        </span>
      </div>
    ),
  },
];

const FEATURES: Array<{
  title: string;
  text: string;
  art: React.ReactNode;
  className: string;
}> = [
  {
    title: 'Pizza Etkisi skoru',
    text: 'Makro yükü ile kendi 4. saat sonuçlarını tek bir 0–100 risk skorunda birleştirir. Kayıt arttıkça kişiselleşir.',
    className: 'bento-wide',
    art: (
      <div className="bento-art bento-art-score">
        <Ring value={0.74} size={104} thickness={9} tone="peach">
          74
        </Ring>
        <div className="bento-score-notes">
          <span>Makro yükü</span>
          <strong>Yüksek</strong>
          <em>Geçmiş: 4/5 gecikmeli</em>
        </div>
      </div>
    ),
  },
  {
    title: 'Gecikmeli pik uyarısı',
    text: 'Yüksek riskli bir öğünden sonra 3–4. saat aralığını hatırlatır. Etiket bekleyen kayıtlar günlükte görünür.',
    className: 'bento-wide',
    art: (
      <div className="bento-art bento-art-alert">
        <div className="mini-alert">
          <span className="mini-alert-icon">
            <Icon name="bell" size={14} />
          </span>
          <div>
            <strong>3–4. saat</strong>
            <small>Gecikmeli pik riski</small>
          </div>
          <span className="traffic traffic-red">
            <span className="traffic-dot" />
            Yüksek
          </span>
        </div>
        <div className="mini-timeline">
          <span className="is-done">0s</span>
          <span className="is-done">2s</span>
          <span className="is-hot">4s</span>
        </div>
      </div>
    ),
  },
  {
    title: 'Bolus hafızası',
    text: 'Aynı yemekte geçmişte kaç ünite yaptığını, 10 g karbonhidrat başına ortalamanı gösterir. Reçete değil, kendi kaydın.',
    className: '',
    art: (
      <div className="bento-art bento-art-bolus">
        <div className="mini-bolus-row">
          <span>🍕 Pizza</span>
          <b>5.8 Ü</b>
        </div>
        <div className="mini-bolus-row">
          <span>🍗 Tavuk</span>
          <b>4.6 Ü</b>
        </div>
        <div className="mini-bolus-row muted">
          <span>🍝 Makarna</span>
          <b>6.2 Ü</b>
        </div>
      </div>
    ),
  },
  {
    title: 'İki etiket, tek bakış',
    text: '2. saat ve 4. saat sonucu ayrı ayrı. Gecikmeli yükselişi ilk iki saatlik iyi sonuçtan ayırt edebilirsin.',
    className: '',
    art: (
      <div className="bento-art bento-art-tags">
        <div className="tag-hour">
          <span>2. saat</span>
          <span className="traffic traffic-green">
            <span className="traffic-dot" />
            Yeşil
          </span>
        </div>
        <div className="tag-hour">
          <span>4. saat</span>
          <span className="traffic traffic-yellow">
            <span className="traffic-dot" />
            Sarı
          </span>
        </div>
        <div className="tag-arrow">
          <Icon name="arrow" size={15} />
        </div>
      </div>
    ),
  },
  {
    title: 'Yerel kasa + JSON yedek',
    text: 'Veriler IndexedDB’de. İstediğin an tek dosya olarak dışa aktar, başka bir tarayıcıya taşı. Hesap gerekmez.',
    className: '',
    art: (
      <div className="bento-art bento-art-local">
        <div className="mini-device">
          <Icon name="device" size={20} />
          <span>Bu tarayıcı</span>
          <b>128 KB</b>
        </div>
        <div className="mini-file">
          <Icon name="download" size={15} />
          sokeriplate-yedek.json
        </div>
      </div>
    ),
  },
];

const MEMORY_CARDS = [
  {
    emoji: '🍕',
    name: 'Pizza Margherita',
    tag: 'Gecikmeli pik',
    tone: 'peach' as const,
    rate: 0.33,
    rows: ['5 kayıt · 4 gecikmeli', 'Genelde 2. saat yeşil', 'Ort. bolus 5.8 Ü'],
    note: '4. saat etiketini eklemek bu yemeğin tahminini güçlendiriyor.',
  },
  {
    emoji: '🍗',
    name: 'Izgara Tavuk & Bulgur',
    tag: 'Öngörülebilir',
    tone: 'mint' as const,
    rate: 1,
    rows: ['4 kayıt · 4 hedefte', 'Gecikmeli yükseliş yok', 'Ort. bolus 4.6 Ü'],
    note: 'Aynı porsiyon ve bolusla tekrar edilebilir bir öğün.',
  },
  {
    emoji: '🥣',
    name: 'Mercimek Çorbası',
    tag: 'Dengeli',
    tone: 'mint' as const,
    rate: 0.75,
    rows: ['4 kayıt · 3 hedefte', 'Lif yükü yüksek', 'Ort. bolus 4.8 Ü'],
    note: 'Ekmek miktarı değiştiğinde sonuç da değişiyor.',
  },
];

const FAQS = [
  {
    q: 'Verilerim tam olarak nerede saklanıyor?',
    a: 'Öğünler, boluslar ve etiketler yalnızca bu tarayıcının IndexedDB veritabanında tutulur. SokeriPlate’in bir sunucusu, hesabı veya senkronizasyonu yoktur; öğün verisi hiçbir yere gönderilmez.',
  },
  {
    q: 'Hesap açmam veya e-posta vermem gerekiyor mu?',
    a: 'Hayır. İlk açılışta yalnızca hedef aralığını ve tercih ettiğin birimi seçersin. İsim vermek isteğe bağlıdır.',
  },
  {
    q: 'Bolus dozu öneriyor mu?',
    a: 'Hayır. Gösterilen değerler yalnızca kendi geçmiş kayıtlarının ortalamasıdır; tıbbi tavsiye veya doz önerisi değildir. İnsülin dozlarını her zaman diyabet ekibinle birlikte belirle.',
  },
  {
    q: 'Telefonum ve bilgisayarım arasında senkron var mı?',
    a: 'Bilerek yok. Yerel öncelikli tasarım, verinin cihazdan çıkmamasını garanti eder. Cihaz değiştirmek istersen JSON yedeğini indirip yeni cihazda geri yükleyebilirsin.',
  },
  {
    q: 'Tarayıcı verilerini silersem ne olur?',
    a: 'Kayıtlar tarayıcıyla birlikte silinir. Önemli veriler için birkaç haftada bir JSON yedeği almanı öneririz. Uygulama, kalıcı depolama izni isteyerek beklenmedik temizliğe karşı ek koruma sağlar.',
  },
  {
    q: 'CGM cihazıma bağlanıyor mu?',
    a: 'Bu sürümde hayır. Sonuçları sen etiketlersin; bu sayede uygulama yalnızca ihtiyaç duyduğu üç bilgiyi ister ve bağlantı kurulumu gerektirmez.',
  },
  {
    q: 'İnternet olmadan çalışır mı?',
    a: 'İlk açılıştan sonra evet. Uygulama kurulabilir bir PWA olarak önbelleğe alınır; uçak modunda da günlük tutmaya devam edebilirsin.',
  },
];

const FOOTER_LINKS: Array<{ title: string; links: Array<{ label: string; href: string; external?: boolean }> }> = [
  {
    title: 'Ürün',
    links: [
      { label: 'Günlüğü aç', href: '/app/' },
      { label: 'Pizza Etkisi', href: '#pizza-etkisi' },
      { label: 'Özellikler', href: '#ozellikler' },
      { label: 'SSS', href: '#sss' },
    ],
  },
  {
    title: 'Veri',
    links: [
      { label: 'Yerel öncelikli', href: '#gizlilik' },
      { label: 'JSON yedeği', href: '#ozellikler' },
      { label: 'Analiz', href: '/app/?tab=analiz' },
    ],
  },
];

function useRevealOnScroll() {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.forEach((element) => element.classList.add('is-in'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
}

function openApp(path = '/app/') {
  navigate(path);
}

export function Landing() {
  useRevealOnScroll();

  return (
    <div className="landing">
      <div className="landing-aurora" aria-hidden="true">
        <span className="aurora aurora-a" />
        <span className="aurora aurora-b" />
        <span className="aurora aurora-c" />
        <span className="aurora-grid" />
      </div>

      <header className="nav">
        <div className="container nav-inner">
          <button type="button" className="logo-button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="SokeriPlate ana sayfa">
            <Logo />
          </button>
          <nav className="nav-links" aria-label="Ana menü">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <span className="nav-local">
              <span className="nav-local-dot" />
              Hesapsız · yerel
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openApp()}>
              Uygulamayı aç
              <Icon name="arrow" size={15} />
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero container">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              T1D için kişisel öğün hafızası
            </span>
            <h1 className="hero-title">
              Öğününün <em>4. saatini</em>
              <br />
              de hatırla.
            </h1>
            <p className="hero-lede">
              Yağ ve proteini yüksek yemekler 3–4 saat sonra sürpriz yapar. SokeriPlate her öğünü, bolusu ve 2./4. saat
              sonucunu kaydeder; aynı yemeği bir dahaki sefere <strong>senin geçmişin</strong> konuşur.
            </p>

            <div className="hero-cta">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => openApp()}>
                Günlüğümü aç
                <Icon name="arrow" size={17} />
              </button>
              <a className="btn btn-secondary btn-lg" href="#pizza-etkisi">
                Pizza Etkisi nasıl çalışır?
              </a>
            </div>

            <ul className="hero-points">
              <li>
                <span className="point-check">
                  <Icon name="check" size={12} />
                </span>
                Kayıt yok, e-posta yok
              </li>
              <li>
                <span className="point-check">
                  <Icon name="check" size={12} />
                </span>
                Veriler bu tarayıcıda
              </li>
              <li>
                <span className="point-check">
                  <Icon name="check" size={12} />
                </span>
                Çevrimdışı çalışır
              </li>
            </ul>

            <div className="hero-metrics">
              <div>
                <strong>25–30</strong>
                <span>yıl içinde dönen yemek</span>
              </div>
              <div>
                <strong>2 + 4</strong>
                <span>saatlik kişisel etiket</span>
              </div>
              <div>
                <strong>0</strong>
                <span>sunucuya giden veri</span>
              </div>
            </div>
          </div>

          <HeroArt />
        </section>

        <div className="marquee" aria-label="SokeriPlate hafızasındaki yemekler">
          <div className="marquee-label">
            <Icon name="spark" size={13} />
            Hafızada tutulan öğünler
          </div>
          <div className="marquee-track">
            {[...MARQUEE_MEALS, ...MARQUEE_MEALS].map((meal, index) => (
              <span className="meal-chip" key={`${meal}-${index}`} aria-hidden={index >= MARQUEE_MEALS.length}>
                {meal}
              </span>
            ))}
          </div>
        </div>

        <section id="pizza-etkisi" className="section">
          <div className="container story-grid">
            <div className="story-copy reveal">
              <span className="section-eyebrow">Pizza Etkisi</span>
              <h2 className="section-title">İlk iki saat iyi görünüp üçüncü saatte bozulan eğri.</h2>
              <p className="section-sub">
                Yağ ve protein mide boşalmasını yavaşlatır. Karbonhidrat bağırsağa daha geç ulaşır: standart bolusun etkisi
                biterken yükseliş yeni başlar. Bu bir istisna değil, aynı yemekte tekrar eden bir örüntüdür.
              </p>
              <ol className="story-notes">
                {STORY_NOTES.map((note, index) => (
                  <li key={note.title}>
                    <span className={`story-num${index === 2 ? ' accent' : ''}`}>{index + 1}</span>
                    <div>
                      <h3>{note.title}</h3>
                      <p>{note.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="story-footnote">
                <Icon name="info" size={14} />
                Grafik örnektir; kendi eğrini yalnızca kendi kayıtlarınla oluşturursun.
              </p>
            </div>

            <div className="curve-panel reveal" style={{ transitionDelay: '120ms' }}>
              <div className="curve-head">
                <div>
                  <span className="curve-kicker">Örnek seyir</span>
                  <h3>Pizza sonrası 4 saat</h3>
                </div>
                <div className="curve-legend">
                  <span className="lg lg-actual" />
                  Gerçek
                  <span className="lg lg-expected" />
                  Beklenen
                </div>
              </div>
              <GlucoseCurve />
              <div className="curve-foot">
                <span className="curve-foot-chip">
                  <span className="traffic-dot" />
                  2. saat yeşil
                </span>
                <span className="curve-foot-chip hot">
                  <span className="traffic-dot" />
                  4. saat hedef üstü
                </span>
                <span className="curve-foot-note">Hedef aralık 70–180 mg/dL</span>
              </div>
              <div className="curve-float">
                <Icon name="flame" size={16} />
                <div>
                  <b>+70 mg/dL</b>
                  <span>gecikmeli yükseliş</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="nasil-calisir" className="section section-how">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">Nasıl çalışır</span>
              <h2 className="section-title">Üç adım, her öğünde 30 saniye.</h2>
              <p className="section-sub">
                Günlük tutmak zor değil; doğru üç bilgiyi tutmak önemli. SokeriPlate bunun için tasarlandı.
              </p>
            </div>
            <div className="steps">
              {STEPS.map((step, index) => (
                <article className="step-card reveal" key={step.number} style={{ transitionDelay: `${index * 90}ms` }}>
                  <div className="step-top">
                    <span className="step-number">{step.number}</span>
                    <span className="step-icon">
                      <Icon name={index === 0 ? 'book' : index === 1 ? 'bolt' : 'target'} size={16} />
                    </span>
                  </div>
                  {step.art}
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="ozellikler" className="section">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">Özellikler</span>
              <h2 className="section-title">Hafıza büyüdükçe tahmin küçülür.</h2>
              <p className="section-sub">
                Tek bir öğünün sonucu tesadüf olabilir. Aynı yemeğin beşinci kaydı ise senin için bir kural.
              </p>
            </div>
            <div className="bento">
              {FEATURES.map((feature, index) => (
                <article
                  className={`bento-card reveal ${feature.className}`.trim()}
                  key={feature.title}
                  style={{ transitionDelay: `${index * 70}ms` }}
                >
                  {feature.art}
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section product-section">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">Günlük</span>
              <h2 className="section-title">Sabah simitten akşam pizzasına kadar tek ekran.</h2>
              <p className="section-sub">
                Bugünün kayıtları, takip bekleyen etiketler ve en riskli yemeklerin aynı yerde. Yeni bir sekme, yeni bir
                hesap, yeni bir alışkanlık yok.
              </p>
            </div>
            <div className="reveal">
              <AppMock />
            </div>
            <div className="product-points">
              <div>
                <Icon name="clock" size={17} />
                <b>Takip kuyruğu</b>
                <span>2. ve 4. saati gelen öğünler günlükte bekler, kaçırmazsın.</span>
              </div>
              <div>
                <Icon name="chart" size={17} />
                <b>Kişisel analiz</b>
                <span>Hangi yemek, hangi saat, kaç gecikmeli pik. Hepsi kendi verinden.</span>
              </div>
              <div>
                <Icon name="device" size={17} />
                <b>Kurulabilir uygulama</b>
                <span>Ana ekrana ekle, internet olmadan da aç. Tarayıcı yeterli.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">Kişisel hafıza</span>
              <h2 className="section-title">“Bu yemek bende ne yapıyor?” sorusunun cevabı.</h2>
              <p className="section-sub">
                Her yemek kartı; başarı oranını, gecikmeli pik eğilimini ve geçmiş bolus ortalamanı gösterir.
              </p>
            </div>
            <div className="memory-grid">
              {MEMORY_CARDS.map((card, index) => (
                <article className="memory-card reveal" key={card.name} style={{ transitionDelay: `${index * 90}ms` }}>
                  <div className="memory-top">
                    <span className="memory-emoji">{card.emoji}</span>
                    <span className={`memory-tag memory-tag-${card.tone}`}>{card.tag}</span>
                  </div>
                  <h3>{card.name}</h3>
                  <div className="memory-body">
                    <Ring value={card.rate} size={72} thickness={7} tone={card.tone}>
                      {Math.round(card.rate * 100)}
                      <small>%</small>
                    </Ring>
                    <ul>
                      {card.rows.map((row) => (
                        <li key={row}>{row}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="memory-note">{card.note}</p>
                </article>
              ))}
            </div>
            <p className="memory-disclaimer reveal">
              <Icon name="info" size={14} />
              Kartlardaki değerler örnek verilerdir. Kendi hafızan ilk kayıtla birlikte oluşur.
            </p>
          </div>
        </section>

        <section id="gizlilik" className="section">
          <div className="container">
            <div className="vault reveal">
              <span className="vault-glow" aria-hidden="true" />
              <div className="vault-copy">
                <span className="vault-eyebrow">
                  <Icon name="shield" size={14} />
                  Local-first
                </span>
                <h2>Bulut yok. Hesap yok. Sadece tarayıcın.</h2>
                <p>
                  Sağlık verisi, sahibinde kalmalı. SokeriPlate’in sunucusu yok; öğünler, boluslar ve etiketler cihazından
                  çıkmaz.
                </p>
                <ul className="vault-list">
                  <li>
                    <Icon name="check" size={15} />
                    Veriler IndexedDB’de, cihazın kalıcı depolamasında.
                  </li>
                  <li>
                    <Icon name="check" size={15} />
                    Yedek dosyası yalnızca sen indirdiğinde oluşur.
                  </li>
                  <li>
                    <Icon name="check" size={15} />
                    Çevrimdışı çalışır; uçak modunda bile kayıt alır.
                  </li>
                  <li>
                    <Icon name="check" size={15} />
                    Silmek istediğinde tek tuş: her şey bu cihazdan gider.
                  </li>
                </ul>
                <div className="vault-pills">
                  <span>IndexedDB</span>
                  <span>JSON yedek</span>
                  <span>Kurulabilir PWA</span>
                </div>
              </div>
              <div className="vault-art" aria-hidden="true">
                <div className="vault-orbit" />
                <div className="vault-device">
                  <span className="vault-device-icon">
                    <Icon name="device" size={30} />
                  </span>
                  <b>Bu cihaz</b>
                  <small>128 KB · yerel</small>
                  <span className="vault-lock">
                    <Icon name="shield" size={15} />
                  </span>
                </div>
                <div className="vault-zero">
                  <b>0</b>
                  <span>sunucu isteği</span>
                </div>
                <span className="vault-spark vault-spark-a" />
                <span className="vault-spark vault-spark-b" />
              </div>
            </div>
          </div>
        </section>

        <section id="sss" className="section">
          <div className="container faq-grid">
            <div className="faq-head reveal">
              <span className="section-eyebrow">SSS</span>
              <h2 className="section-title">Merak edilenler.</h2>
              <p className="section-sub">
                Başka bir sorun varsa cevabı büyük olasılıkla uygulamanın içindeki ayarlar ve bilgi kartlarında.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openApp('/app/?tab=ayarlar')}>
                Veri ve gizlilik ayarları
                <Icon name="arrow" size={15} />
              </button>
            </div>
            <div className="faq-list reveal">
              {FAQS.map((item) => (
                <details className="faq-item" key={item.q}>
                  <summary>
                    <span>{item.q}</span>
                    <span className="faq-plus">
                      <Icon name="plus" size={16} />
                    </span>
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="section cta-section">
          <div className="container">
            <div className="cta-band reveal">
              <span className="cta-orb cta-orb-a" aria-hidden="true" />
              <span className="cta-orb cta-orb-b" aria-hidden="true" />
              <span className="cta-plate" aria-hidden="true" />
              <span className="section-eyebrow">Sıradaki öğün</span>
              <h2>
                Bir sonraki pizza,
                <br />
                <em>ilk pizza gibi olmasın.</em>
              </h2>
              <p>İlk kaydını bugün al. Hafıza, ikinci öğünden itibaren konuşmaya başlar.</p>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => openApp()}>
                Günlüğümü aç
                <Icon name="arrow" size={17} />
              </button>
              <span className="cta-note">Hesap yok · 30 saniyede başla · çevrimdışı çalışır</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Logo />
            <p>
              T1D’li bireyler için yerel öncelikli öğün, bolus ve gecikmeli pik hafızası. Tahmin etme; hatırla.
            </p>
            <span className="footer-badge">
              <Icon name="shield" size={13} />
              Veriler cihazında
            </span>
          </div>
          {FOOTER_LINKS.map((column) => (
            <div className="footer-col" key={column.title}>
              <h4>{column.title}</h4>
              <ul>
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith('/') ? (
                      <button type="button" onClick={() => openApp(link.href)}>
                        {link.label}
                      </button>
                    ) : (
                      <a href={link.href}>{link.label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="footer-col footer-col-wide">
            <h4>Önemli not</h4>
            <p className="footer-disclaimer">
              SokeriPlate bir tıbbi cihaz değildir; tanı, tedavi veya insülin dozu önerisi sunmaz. Gösterilen ortalamalar
              yalnızca kendi kayıtlarından türetilir. Tedavi kararlarını diyabet ekibinle birlikte ver.
            </p>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} SokeriPlate · Yerel öncelikli, hesapsız.</span>
          <span className="footer-meta">
            <Icon name="leaf" size={13} />
            Reklam yok · takip yok · abonelik yok
          </span>
        </div>
      </footer>
    </div>
  );
}
