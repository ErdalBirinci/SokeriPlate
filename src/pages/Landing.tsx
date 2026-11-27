import { useEffect } from 'react';
import { AppMock } from '../components/landing/AppMock';
import { GlucoseCurve } from '../components/landing/GlucoseCurve';
import { HeroArt } from '../components/landing/HeroArt';
import { Icon, Logo, Ring, type IconName } from '../components/ui';
import { navigate } from '../lib/router';

const NAV_LINKS = [
  { href: '#pizza-effect', label: 'Delayed-rise tendency' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#privacy', label: 'Privacy' },
  { href: '#faq', label: 'FAQ' },
];

const MARQUEE_MEALS = [
  '🍕 Margherita Pizza',
  '🍛 Chicken Biryani',
  '🍝 Pasta Bolognese',
  '🌮 Beef Tacos',
  '🍣 Salmon Sushi',
  '🥗 Greek Salad & Pita',
  '🍜 Pad Thai',
  '🥑 Avocado Toast & Egg',
  '🍓 Berry Yogurt Bowl',
  '🍔 Homemade burger',
];

const STORY_NOTES = [
  {
    title: '2-hour · looks good',
    text: 'The standard bolus worked and the label is green. The curve is flat and reassuring.',
  },
  {
    title: '3–4 hour · delayed rise',
    text: 'Fat and protein slowed carb absorption. The bolus has worn off, and the rise is just beginning.',
  },
  {
    title: 'Next time · personal memory',
    text: 'SokeriPlate shows the delayed-rise rate and average bolus for the same meal. Not a guess; your history.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Define the meal once',
    text: 'Enter the meal’s carbs, protein and fat. Keep it in your library with a portion label.',
    art: (
      <div className="step-art step-art-meal">
        <span className="step-emoji">🍕</span>
        <div className="step-macro">
          <span>58 g carbs</span>
          <span>17 g fat</span>
          <span>16 g protein</span>
        </div>
      </div>
    ),
  },
  {
    number: '02',
    title: 'Log the bolus and time',
    text: 'Standard, extended or dual wave. Record how many units you took and when you ate.',
    art: (
      <div className="step-art step-art-bolus">
        <div className="step-bolus-value">
          5.8<small>U</small>
        </div>
        <span className="step-bolus-tag">dual wave · 35% / 3 hr</span>
      </div>
    ),
  },
  {
    number: '03',
    title: 'Label the 2nd and 4th hour',
    text: 'Green, yellow, red. One tap. The app remembers which meals need follow-up.',
    art: (
      <div className="step-art step-art-tags">
        <span className="traffic traffic-green">
          <span className="traffic-dot" />2h · Green
        </span>
        <span className="traffic traffic-red">
          <span className="traffic-dot" />4h · High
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
    title: 'Delayed-rise tendency',
    text: 'Combines macro load with your own 4-hour results into one 0–100 tendency score. It becomes more personal as logs grow.',
    className: 'bento-wide',
    art: (
      <div className="bento-art bento-art-score">
        <Ring value={0.74} size={104} thickness={9} tone="peach">
          74
        </Ring>
        <div className="bento-score-notes">
          <span>Macro load</span>
          <strong>High</strong>
          <em>History: 4/5 delayed</em>
        </div>
      </div>
    ),
  },
  {
    title: 'Delayed-rise warning',
    text: 'Reminds you about the 3–4 hour window after a meal with a higher delayed-rise tendency. Logs waiting for labels appear in the journal.',
    className: 'bento-wide',
    art: (
      <div className="bento-art bento-art-alert">
        <div className="mini-alert">
          <span className="mini-alert-icon">
            <Icon name="bell" size={14} />
          </span>
          <div>
            <strong>3–4 hour</strong>
            <small>Delayed-rise tendency</small>
          </div>
          <span className="traffic traffic-red">
            <span className="traffic-dot" />
            High
          </span>
        </div>
        <div className="mini-timeline">
          <span className="is-done">0h</span>
          <span className="is-done">2h</span>
          <span className="is-hot">4h</span>
        </div>
      </div>
    ),
  },
  {
    title: 'Bolus memory',
    text: 'Shows how many units you took for the same meal before, and your average per 10 g carbs. Not a prescription; your own record.',
    className: '',
    art: (
      <div className="bento-art bento-art-bolus">
        <div className="mini-bolus-row">
          <span>🍕 Pizza</span>
          <b>5.8 U</b>
        </div>
        <div className="mini-bolus-row">
          <span>🍛 Biryani</span>
          <b>4.6 U</b>
        </div>
        <div className="mini-bolus-row muted">
          <span>🍝 Pasta</span>
          <b>6.2 U</b>
        </div>
      </div>
    ),
  },
  {
    title: 'Two labels, one glance',
    text: 'The 2-hour and 4-hour results are separate. You can tell a delayed rise apart from a good first two hours.',
    className: '',
    art: (
      <div className="bento-art bento-art-tags">
        <div className="tag-hour">
          <span>2-hour</span>
          <span className="traffic traffic-green">
            <span className="traffic-dot" />
            Green
          </span>
        </div>
        <div className="tag-hour">
          <span>4-hour</span>
          <span className="traffic traffic-yellow">
            <span className="traffic-dot" />
            Yellow
          </span>
        </div>
        <div className="tag-arrow">
          <Icon name="arrow" size={15} />
        </div>
      </div>
    ),
  },
  {
    title: 'Local vault + JSON backup',
    text: 'Data lives in IndexedDB. Export it as a single file anytime and move it to another browser. No account needed.',
    className: '',
    art: (
      <div className="bento-art bento-art-local">
        <div className="mini-device">
          <Icon name="device" size={20} />
          <span>This browser</span>
          <b>128 KB</b>
        </div>
        <div className="mini-file">
          <Icon name="download" size={15} />
          sokeriplate-backup.json
        </div>
      </div>
    ),
  },
];

const MEMORY_CARDS = [
  {
    emoji: '🍕',
    name: 'Margherita Pizza',
    tag: 'Delayed rise',
    tone: 'peach' as const,
    rate: 0.33,
    rows: ['5 logs · 4 delayed', 'Usually green at 2 hours', 'Avg bolus 5.8 U'],
    note: 'Adding the 4-hour label strengthens this meal’s prediction.',
  },
  {
    emoji: '🍛',
    name: 'Chicken Biryani',
    tag: 'Predictable',
    tone: 'mint' as const,
    rate: 1,
    rows: ['4 logs · 4 in range', 'No delayed rises', 'Avg bolus 4.6 U'],
    note: 'A repeatable meal with the same portion and bolus.',
  },
  {
    emoji: '🍜',
    name: 'Pad Thai',
    tag: 'Balanced',
    tone: 'mint' as const,
    rate: 0.75,
    rows: ['4 logs · 3 in range', 'High fiber load', 'Avg bolus 4.8 U'],
    note: 'The result changes when the noodle portion changes.',
  },
];

const FAQS = [
  {
    q: 'Where exactly is my data stored?',
    a: 'Meals, boluses and labels are kept only in this browser’s IndexedDB database. SokeriPlate has no server, account or sync; meal data is never sent anywhere.',
  },
  {
    q: 'Do I need an account or email?',
    a: 'No. On first launch you only choose a target range and preferred unit. A name is optional.',
  },
  {
    q: 'Does it recommend bolus doses?',
    a: 'No. The values shown are only averages of your own past logs; they are not medical advice or dose recommendations. Always set insulin doses with your diabetes team.',
  },
  {
    q: 'Is there sync between my phone and computer?',
    a: 'Deliberately not. The local-first design guarantees your data never leaves the device. To change devices, download a JSON backup and restore it on the new one.',
  },
  {
    q: 'What happens if I clear my browser data?',
    a: 'Your records are deleted with the browser data. For important data, we recommend a JSON backup every few weeks. The app can request persistent storage for extra protection against unexpected cleanup.',
  },
  {
    q: 'Does it connect to my CGM?',
    a: 'Not in this version. You add the labels yourself, so the app asks only for the three things it needs and requires no device setup.',
  },
  {
    q: 'Does it work without internet?',
    a: 'Yes, after the first launch. The app is cached as an installable PWA, so you can keep logging in airplane mode.',
  },
];

const FOOTER_LINKS: Array<{ title: string; links: Array<{ label: string; href: string; external?: boolean }> }> = [
  {
    title: 'Product',
    links: [
      { label: 'Open journal', href: '/app/' },
      { label: 'Delayed-rise tendency', href: '#pizza-effect' },
      { label: 'Features', href: '#features' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
  {
    title: 'Data',
    links: [
      { label: 'Local-first', href: '#privacy' },
      { label: 'JSON backup', href: '#features' },
      { label: 'Analytics', href: '/app/?tab=analytics' },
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
          <button type="button" className="logo-button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="SokeriPlate home">
            <Logo />
          </button>
          <nav className="nav-links" aria-label="Main menu">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <span className="nav-local">
              <span className="nav-local-dot" />
              No account · local
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openApp()}>
              Open app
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
              Personal meal memory for T1D
            </span>
            <h1 className="hero-title">
              Remember the <em>4th hour</em>
              <br />
              of your meal.
            </h1>
            <p className="hero-lede">
              High-fat, high-protein meals can surprise you 3–4 hours later. SokeriPlate logs every meal, bolus and
              2/4-hour result; next time, <strong>your own history</strong> does the talking.
            </p>

            <div className="hero-cta">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => openApp()}>
                Open my journal
                <Icon name="arrow" size={17} />
              </button>
              <a className="btn btn-secondary btn-lg" href="#pizza-effect">
                How does the delayed-rise tendency work?
              </a>
            </div>

            <ul className="hero-points">
              <li>
                <span className="point-check">
                  <Icon name="check" size={12} />
                </span>
                No sign-up, no email
              </li>
              <li>
                <span className="point-check">
                  <Icon name="check" size={12} />
                </span>
                Data stays in this browser
              </li>
              <li>
                <span className="point-check">
                  <Icon name="check" size={12} />
                </span>
                Works offline
              </li>
            </ul>

            <div className="hero-metrics">
              <div>
                <strong>25–30</strong>
                <span>meals that repeat over years</span>
              </div>
              <div>
                <strong>2 + 4</strong>
                <span>hour personal labels</span>
              </div>
              <div>
                <strong>0</strong>
                <span>data sent to a server</span>
              </div>
            </div>
          </div>

          <HeroArt />
        </section>

        <div className="marquee" aria-label="Meals in SokeriPlate memory">
          <div className="marquee-label">
            <Icon name="spark" size={13} />
            Meals kept in memory
          </div>
          <div className="marquee-track">
            {[...MARQUEE_MEALS, ...MARQUEE_MEALS].map((meal, index) => (
              <span className="meal-chip" key={`${meal}-${index}`} aria-hidden={index >= MARQUEE_MEALS.length}>
                {meal}
              </span>
            ))}
          </div>
        </div>

        <section id="pizza-effect" className="section">
          <div className="container story-grid">
            <div className="story-copy reveal">
              <span className="section-eyebrow">Delayed-rise tendency</span>
              <h2 className="section-title">The curve that looks fine for two hours, then rises at three.</h2>
              <p className="section-sub">
                Fat and protein slow gastric emptying. Carbs reach the gut later: just as the standard bolus wears off,
                the rise begins. This is not an exception; it is a pattern that repeats with the same meal.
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
                The chart is an example; your own curve comes only from your own logs.
              </p>
            </div>

            <div className="curve-panel reveal" style={{ transitionDelay: '120ms' }}>
              <div className="curve-head">
                <div>
                  <span className="curve-kicker">Sample course</span>
                  <h3>4 hours after pizza</h3>
                </div>
                <div className="curve-legend">
                  <span className="lg lg-actual" />
                  Actual
                  <span className="lg lg-expected" />
                  Expected
                </div>
              </div>
              <GlucoseCurve />
              <div className="curve-foot">
                <span className="curve-foot-chip">
                  <span className="traffic-dot" />
                  2-hour green
                </span>
                <span className="curve-foot-chip hot">
                  <span className="traffic-dot" />
                  4-hour above target
                </span>
                <span className="curve-foot-note">Target range 70–180 mg/dL</span>
              </div>
              <div className="curve-float">
                <Icon name="flame" size={16} />
                <div>
                  <b>+70 mg/dL</b>
                  <span>delayed rise</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="section section-how">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">How it works</span>
              <h2 className="section-title">Three steps, 30 seconds per meal.</h2>
              <p className="section-sub">
                Logging is not hard; logging the right three things matters. SokeriPlate was designed for exactly that.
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

        <section id="features" className="section">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">Features</span>
              <h2 className="section-title">The more memory grows, the less you guess.</h2>
              <p className="section-sub">
                One meal’s result can be chance. The fifth log of the same meal becomes a rule for you.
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
              <span className="section-eyebrow">Journal</span>
              <h2 className="section-title">One screen from morning toast to evening pizza.</h2>
              <p className="section-sub">
                Today’s logs, labels waiting for follow-up and your riskiest meals in one place. No new tab, no new
                account, no new habit.
              </p>
            </div>
            <div className="reveal">
              <AppMock />
            </div>
            <div className="product-points">
              <div>
                <Icon name="clock" size={17} />
                <b>Follow-up queue</b>
                <span>Meals due for a 2-hour or 4-hour label wait in the journal, so you do not miss them.</span>
              </div>
              <div>
                <Icon name="chart" size={17} />
                <b>Personal analytics</b>
                <span>Which meal, which hour, how many delayed rises. All from your own data.</span>
              </div>
              <div>
                <Icon name="device" size={17} />
                <b>Installable app</b>
                <span>Add it to your home screen and open it without internet. A browser is enough.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section-head reveal">
              <span className="section-eyebrow">Personal memory</span>
              <h2 className="section-title">The answer to “What does this meal do to me?”</h2>
              <p className="section-sub">
                Every meal card shows its success rate, delayed-rise tendency and average past bolus.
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
              Values on these cards are sample data. Your own memory starts with the first log.
            </p>
          </div>
        </section>

        <section id="privacy" className="section">
          <div className="container">
            <div className="vault reveal">
              <span className="vault-glow" aria-hidden="true" />
              <div className="vault-copy">
                <span className="vault-eyebrow">
                  <Icon name="shield" size={14} />
                  Local-first
                </span>
                <h2>No cloud. No account. Just your browser.</h2>
                <p>
                  Health data should stay with its owner. SokeriPlate has no server; meals, boluses and labels never
                  leave your device.
                </p>
                <ul className="vault-list">
                  <li>
                    <Icon name="check" size={15} />
                    Data lives in IndexedDB, in the device’s persistent storage.
                  </li>
                  <li>
                    <Icon name="check" size={15} />
                    A backup file is created only when you download it.
                  </li>
                  <li>
                    <Icon name="check" size={15} />
                    Works offline; it logs even in airplane mode.
                  </li>
                  <li>
                    <Icon name="check" size={15} />
                    One tap to delete: everything leaves this device.
                  </li>
                </ul>
                <div className="vault-pills">
                  <span>IndexedDB</span>
                  <span>JSON backup</span>
                  <span>Installable PWA</span>
                </div>
              </div>
              <div className="vault-art" aria-hidden="true">
                <div className="vault-orbit" />
                <div className="vault-device">
                  <span className="vault-device-icon">
                    <Icon name="device" size={30} />
                  </span>
                  <b>This device</b>
                  <small>128 KB · local</small>
                  <span className="vault-lock">
                    <Icon name="shield" size={15} />
                  </span>
                </div>
                <div className="vault-zero">
                  <b>0</b>
                  <span>server requests</span>
                </div>
                <span className="vault-spark vault-spark-a" />
                <span className="vault-spark vault-spark-b" />
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="section">
          <div className="container faq-grid">
            <div className="faq-head reveal">
              <span className="section-eyebrow">FAQ</span>
              <h2 className="section-title">Common questions.</h2>
              <p className="section-sub">
                For anything else, the answer is probably in the app’s settings and info cards.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openApp('/app/?tab=settings')}>
                Data and privacy settings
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
              <span className="section-eyebrow">The next meal</span>
              <h2>
                Let the next pizza
                <br />
                <em>not be like the first.</em>
              </h2>
              <p>Log your first meal today. Your memory starts speaking from the second meal.</p>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => openApp()}>
                Open my journal
                <Icon name="arrow" size={17} />
              </button>
              <span className="cta-note">No account · start in 30 seconds · works offline</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Logo />
            <p>
              Local-first meal, bolus and delayed-rise memory for people with T1D. Don’t guess; remember.
            </p>
            <span className="footer-badge">
              <Icon name="shield" size={13} />
              Data on your device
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
            <h4>Important note</h4>
            <p className="footer-disclaimer">
              SokeriPlate is not a medical device; it does not provide diagnosis, treatment or insulin dose recommendations.
              All averages shown come only from your own logs. Make treatment decisions with your diabetes team.
            </p>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} SokeriPlate · Local-first, no account.</span>
          <span className="footer-meta">
            <Icon name="leaf" size={13} />
            No ads · no tracking · no subscription
          </span>
        </div>
      </footer>
    </div>
  );
}
