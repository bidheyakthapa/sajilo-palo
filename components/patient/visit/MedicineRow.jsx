import {
  DashPicture,
  MoonPicture,
  SunPicture,
  SunrisePicture,
} from '@/components/ui/pictures/dayPictures';

const TIMES = [
  { key: 'morning', label: 'Morning', Picture: SunrisePicture },
  { key: 'day', label: 'Day', Picture: SunPicture },
  { key: 'night', label: 'Night', Picture: MoonPicture },
];

/** One medicine, with a picture for each time of day to take it and a dash for the others. */
export function MedicineRow({ medicine }) {
  const { name, days, isGiven } = medicine;
  return (
    <li className="pt-3.5 pb-3 leading-tight">
      <h2 className="text-button font-bold">{name}</h2>
      <p className="mt-0.5 mb-2.5 text-small text-muted">
        For {days} {days === 1 ? 'day' : 'days'}
        {!isGiven && '. You do not have it yet'}
      </p>
      <ul className="grid grid-cols-3 gap-2">
        {TIMES.map(({ key, label, Picture }) => {
          const isTime = medicine[key];
          return (
            <li
              key={key}
              className={`flex flex-col items-center gap-1 text-label leading-none ${isTime ? 'font-semibold' : 'font-medium text-muted'}`}
            >
              {isTime ? <Picture size={44} /> : <DashPicture size={44} />}
              {label}
              {!isTime && <span className="sr-only">: none</span>}
            </li>
          );
        })}
      </ul>
    </li>
  );
}
