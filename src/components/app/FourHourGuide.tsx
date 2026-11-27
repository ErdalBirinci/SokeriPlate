import { Icon, Modal } from '../ui';

const STEPS = [
  {
    hour: '0',
    title: 'Öğünü kaydet',
    text: 'Yemeği seç, porsiyonu ve uyguladığın bolusu yaz. Pre-bolus süresi ve bağlam etiketleri isteğe bağlı.',
  },
  {
    hour: '2',
    title: 'İlk etiketi ver',
    text: 'Yemekten iki saat sonra sonucu işaretle. Sayıyı da yazarsan CGM köprüsü ileride eşleştirebilir.',
  },
  {
    hour: '4',
    title: 'Gecikmeli piki yakala',
    text: 'Dört saat sonra ikinci etiket. 2. saat iyi, 4. saat yüksekse bu bir gecikmeli pik olarak hafızaya işlenir.',
  },
  {
    hour: 'DNA',
    title: 'Kendi örüntünü gör',
    text: 'Etiketler biriktikçe yemek kartlarında güven düzeyi, analizde haftalık harita ve yemek DNA’sı açılır.',
  },
];

export function FourHourGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="İlk dört saat rehberi"
      subtitle="SokeriPlate’in bir öğünü nasıl hatırladığı, dört adımda."
      size="md"
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Anladım, başlayalım
        </button>
      }
    >
      <ol className="guide-steps">
        {STEPS.map((step) => (
          <li key={step.hour}>
            <span className="guide-hour">{step.hour}</span>
            <div>
              <b>{step.title}</b>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="settings-footnote">
        <Icon name="shield" size={13} />
        Bu rehber yalnızca uygulamanın nasıl çalıştığını anlatır; doz veya tedavi önerisi vermez.
      </p>
    </Modal>
  );
}
