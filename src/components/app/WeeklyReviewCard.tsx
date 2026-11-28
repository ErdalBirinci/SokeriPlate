import { useMemo } from 'react';
import { countLabel, formatPercent } from '../../lib/format';
import { buildWeeklyReview } from '../../lib/review';
import { navigate } from '../../lib/router';
import { useApp } from '../../state/app';
import { Icon } from '../ui';

interface WeeklyReviewCardProps {
  onOpenCoach: () => void;
  onOpenMeal: (id: string) => void;
  onLog: () => void;
}

export function WeeklyReviewCard({ onOpenCoach, onOpenMeal, onLog }: WeeklyReviewCardProps) {
  const { meals, entries } = useApp();
  const review = useMemo(() => buildWeeklyReview(meals, entries), [meals, entries]);

  const act = () => {
    if (review.action.kind === 'labels') onOpenCoach();
    else if (review.action.kind === 'meal' && review.action.mealId) onOpenMeal(review.action.mealId);
    else if (review.action.kind === 'context') navigate('/app/?tab=analytics');
    else onLog();
  };

  return (
    <section className="panel weekly-review">
      <div className="panel-head">
        <div>
          <h2>Weekly review</h2>
          <span className="weekly-sub">Two minutes to turn logs into one next step.</span>
        </div>
        <span className="count">last 7 days</span>
      </div>

      <div className="weekly-stats">
        <div>
          <b>{review.logs}</b>
          <span>logs</span>
        </div>
        <div>
          <b>{review.labelled}</b>
          <span>labelled</span>
        </div>
        <div>
          <b>{review.paired ? formatPercent(review.greenRate) : '—'}</b>
          <span>latest range</span>
        </div>
        <div className={review.pending ? 'is-warm' : ''}>
          <b>{review.pending}</b>
          <span>waiting</span>
        </div>
      </div>

      <p className="weekly-completion">
        <Icon name="check" size={13} />
        {review.eligible > 0
          ? `${review.complete} of ${countLabel(review.eligible, 'log')} older than 4 hours have both labels (${formatPercent(review.completionRate)}).`
          : 'No log older than 4 hours this week yet.'}
      </p>

      <div className="weekly-body">
        <div className="weekly-action">
          <span className="weekly-action-icon">
            <Icon name="spark" size={17} />
          </span>
          <div>
            <span className="weekly-eyebrow">Next best step</span>
            <b>{review.action.title}</b>
            <p>{review.action.text}</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={act}>
            {review.action.cta}
            <Icon name="arrow" size={13} />
          </button>
        </div>

        {review.contexts.length > 0 && (
          <div className="weekly-context">
            <span className="weekly-eyebrow">Context clues</span>
            {review.contexts.map((context) => (
              <div className="weekly-context-row" key={context.key}>
                <span>{context.label}</span>
                <span className="weekly-context-track">
                  <span style={{ width: `${Math.max(4, context.delayedRate * 100)}%` }} />
                </span>
                <b>
                  {context.delayed}/{context.pairs}
                </b>
              </div>
            ))}
            <small>
              {countLabel(review.paired, 'paired log')} this week ·{' '}
              {formatPercent(review.paired ? review.delayed / review.paired : 0)} delayed overall. Context clues are
              descriptive, not causal.
            </small>
          </div>
        )}
      </div>
    </section>
  );
}
