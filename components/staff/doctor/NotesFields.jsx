import { QUICK_TEXTS, toggleQuickText } from '@/components/staff/doctor/quickTexts';
import { Chip } from '@/components/ui/Chip';
import { TextArea } from '@/components/ui/TextArea';

/** The text for the patient, the private notes, and ready texts to tap. */
export function NotesFields({ form }) {
  const { values, field, change } = form;
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <TextArea
          label={<Label text="For the patient" hint="goes to their phone" />}
          rows={2}
          {...field('patientSummary')}
        />
        <TextArea
          label={<Label text="Private notes" hint="staff only" />}
          rows={2}
          {...field('privateNotes')}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-label font-semibold text-muted">Tap to fill in</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_TEXTS.map(({ label, text }) => (
            <Chip
              key={label}
              chosen={values.patientSummary.includes(text)}
              onClick={() => change('patientSummary', toggleQuickText(values.patientSummary, text))}
            >
              {label}
            </Chip>
          ))}
        </div>
      </div>
    </>
  );
}

function Label({ text, hint }) {
  return (
    <>
      <span className="text-small font-bold">{text}</span>{' '}
      <span className="font-medium text-muted">{hint}</span>
    </>
  );
}
