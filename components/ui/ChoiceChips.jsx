import { useId } from 'react';
import { Chip } from '@/components/ui/Chip';
import { FieldError } from '@/components/ui/FieldError';

const COLUMNS = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

/**
 * A question with a few answers, where one can be chosen.
 * `options` is a list of { value, label, detail, faded }. For several choices at once, use Chip.
 * With `hidesLabel` only a screen reader says the question. `describedBy` is the id
 * of a message that stands somewhere else on the page.
 */
export function ChoiceChips(props) {
  const {
    label,
    options,
    value,
    onChange,
    columns = 3,
    size,
    error,
    describedBy,
    hidesLabel,
  } = props;
  const errorId = useId();

  return (
    <fieldset aria-describedby={error ? errorId : describedBy}>
      <legend className={hidesLabel ? 'sr-only' : 'mb-1.5 text-label font-semibold'}>
        {label}
      </legend>
      <div className={`grid gap-2 ${COLUMNS[columns]}`}>
        {options.map((option) => (
          <Chip
            key={option.value}
            chosen={option.value === value}
            detail={option.detail}
            faded={option.faded}
            size={size}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}
