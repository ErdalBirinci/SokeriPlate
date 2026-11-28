import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Meal } from '../../lib/types';
import { Icon } from '../ui';

interface MealComboboxProps {
  meals: Meal[];
  value: string;
  recentIds: string[];
  onChange: (id: string) => void;
}

export function MealCombobox({ meals, value, recentIds, onChange }: MealComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = meals.find((meal) => meal.id === value);

  const ordered = useMemo(() => {
    const recentRank = new Map(recentIds.map((id, index) => [id, index]));
    return [...meals].sort((a, b) => {
      const rankA = recentRank.get(a.id) ?? 999;
      const rankB = recentRank.get(b.id) ?? 999;
      return rankA - rankB || a.name.localeCompare(b.name, 'en');
    });
  }, [meals, recentIds]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('en-US');
    if (!needle) return ordered;
    return ordered.filter((meal) => `${meal.name} ${meal.category}`.toLocaleLowerCase('en-US').includes(needle));
  }, [ordered, query]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const choose = (meal: Meal) => {
    onChange(meal.id);
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="meal-combobox" ref={rootRef}>
      <div className={`meal-combobox-input${open ? ' is-open' : ''}`}>
        <Icon name="search" size={15} />
        <input
          className="input"
          role="combobox"
          aria-label="Choose a meal"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && filtered[active] ? `${listId}-option-${active}` : undefined
          }
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="Search your meals…"
          value={open ? query : selected ? `${selected.emoji} ${selected.name}` : ''}
          onFocus={() => {
            setOpen(true);
            setQuery('');
            setActive(0);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setOpen(true);
              setActive((current) => Math.min(filtered.length - 1, current + 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((current) => Math.max(0, current - 1));
            } else if (event.key === 'Enter' && open && filtered[active]) {
              event.preventDefault();
              choose(filtered[active]);
            } else if (event.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        <Icon name="chevron" size={14} className="meal-combobox-chevron" />
      </div>
      {open && (
        <div className="meal-combobox-list" id={listId} role="listbox">
          {filtered.length ? (
            filtered.map((meal, index) => (
              <button
                type="button"
                key={meal.id}
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={meal.id === value}
                className={`meal-combobox-option${index === active ? ' is-active' : ''}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(meal)}
              >
                <span className="meal-combobox-emoji">{meal.emoji}</span>
                <span>
                  <b>{meal.name}</b>
                  <small>
                    {meal.carbsG} g carbs · {meal.portionLabel}
                  </small>
                </span>
                {recentIds.slice(0, 5).includes(meal.id) && <em>Recent</em>}
              </button>
            ))
          ) : (
            <p className="meal-combobox-empty">No meals match “{query}”. Try another word.</p>
          )}
        </div>
      )}
    </div>
  );
}