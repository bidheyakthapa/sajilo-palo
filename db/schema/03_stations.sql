-- Any place with a line: a doctor, payment window, lab desk or pharmacy counter.
CREATE TABLE stations (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  department_id integer NOT NULL REFERENCES departments,
  -- A doctor keeps their station for good. A desk has whoever sits there today.
  staff_id integer UNIQUE REFERENCES staff,
  status text NOT NULL DEFAULT 'closed' CHECK (status IN ('open', 'paused', 'break', 'closed')),
  status_until timestamptz,
  CHECK (status NOT IN ('paused', 'break') OR status_until IS NOT NULL)
);

-- A doctor's working days. The room is here because it can change from day to day.
CREATE TABLE schedules (
  station_id integer NOT NULL REFERENCES stations,
  weekday integer NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 is Sunday
  starts_at time NOT NULL,
  ends_at time NOT NULL CHECK (ends_at > starts_at),
  room_id integer NOT NULL REFERENCES rooms,
  PRIMARY KEY (station_id, weekday)
);

-- The one doctor in each department who sees booked patients on that day.
CREATE TABLE booking_duty (
  department_id integer NOT NULL REFERENCES departments,
  weekday integer NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  station_id integer NOT NULL REFERENCES stations,
  PRIMARY KEY (department_id, weekday)
);

-- Breaks planned for every working day, such as tea at 11:30.
CREATE TABLE breaks (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  station_id integer NOT NULL REFERENCES stations,
  label text NOT NULL,
  starts_at time NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0)
);

CREATE TABLE leaves (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  station_id integer NOT NULL REFERENCES stations,
  from_date date NOT NULL,
  to_date date NOT NULL CHECK (to_date >= from_date)
);
