import { Icon, Modal } from '../ui';

const STEPS = [
  {
    hour: '0',
    title: 'Log the meal',
    text: 'Pick the meal, then enter the portion and the bolus you took. Pre-bolus timing and context tags are optional.',
  },
  {
    hour: '2',
    title: 'Add the first label',
    text: 'Mark the result two hours after the meal. Add the number too if you want the CGM label import to match it later.',
  },
  {
    hour: '4',
    title: 'Catch the delayed rise',
    text: 'Add the second label four hours later. If the 2-hour is good and the 4-hour is high, it is stored as a delayed rise.',
  },
  {
    hour: '∞',
    title: 'See your own pattern',
    text: 'As labels build up, meal cards show confidence, and analytics unlock the weekly map and your own meal patterns.',
  },
];

export function FourHourGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="The first four hours"
      subtitle="How SokeriPlate remembers a meal, in four steps."
      size="md"
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Got it, let’s start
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
        This guide only explains how the app works; it does not recommend doses or treatment.
      </p>
    </Modal>
  );
}
