CREATE TABLE appointments (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients,
  station_id integer NOT NULL REFERENCES stations,
  starts_at timestamptz NOT NULL,
  kind text NOT NULL CHECK (kind IN ('booking', 'follow_up')),
  status text NOT NULL DEFAULT 'booked'
    CHECK (status IN ('booked', 'arrived', 'missed', 'cancelled')),
  from_consultation_id integer, -- the visit this one follows. Linked at the end of this file
  -- This visit was free and had to move because the doctor was away, so it never costs a fee.
  stays_free boolean NOT NULL DEFAULT false
);

-- One visit to the hospital. The patient keeps this number until they go home.
CREATE TABLE tickets (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients,
  department_id integer NOT NULL REFERENCES departments,
  visit_date date NOT NULL,
  number integer NOT NULL, -- 14, used to find the next number
  code text NOT NULL,      -- 'M14', shown to people
  kind text NOT NULL CHECK (kind IN ('walk_in', 'booking', 'follow_up')),
  appointment_id integer REFERENCES appointments,
  checked_in_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'waiting_report', 'done', 'missed', 'cancelled'))
);

-- One wait in one line. A visit is a chain of these.
CREATE TABLE stops (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id integer NOT NULL REFERENCES tickets,
  department_id integer NOT NULL REFERENCES departments,
  station_id integer REFERENCES stations, -- empty while nobody is available
  previous_station_id integer REFERENCES stations,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'called', 'serving', 'done', 'missed', 'cancelled')),
  joined_at timestamptz NOT NULL,
  sort_time timestamptz NOT NULL,
  due_at timestamptz,
  has_head_start boolean NOT NULL DEFAULT false,
  can_move boolean NOT NULL,
  misses integer NOT NULL DEFAULT 0,
  predicted_minutes real NOT NULL CHECK (predicted_minutes > 0),
  called_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  est_from timestamptz,
  est_to timestamptz,
  CHECK (station_id IS NOT NULL OR status IN ('waiting', 'cancelled')),
  -- With no station there is nobody to stay with, so any station may take them.
  CHECK (station_id IS NOT NULL OR can_move)
);

-- What the doctor wrote.
CREATE TABLE consultations (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stop_id integer NOT NULL UNIQUE REFERENCES stops,
  private_notes text NOT NULL DEFAULT '', -- never sent to the patient
  patient_summary text NOT NULL DEFAULT '',
  follow_up_date date
);

-- Added last because the tables form a circle: a consultation belongs to a stop,
-- a stop to a ticket, a ticket to an appointment, and an appointment to a consultation.
ALTER TABLE appointments
  ADD FOREIGN KEY (from_consultation_id) REFERENCES consultations;

-- The rules below hold even if the code has a bug.

-- Two people can never be called to one station.
CREATE UNIQUE INDEX one_patient_at_a_station
  ON stops (station_id) WHERE status IN ('called', 'serving');

-- A patient waits in one place at a time.
CREATE UNIQUE INDEX one_open_stop_for_a_ticket
  ON stops (ticket_id) WHERE status IN ('waiting', 'called', 'serving');

-- Waiting for a slow report is not active, so that patient may come back sooner.
CREATE UNIQUE INDEX one_active_ticket_in_a_department
  ON tickets (patient_id, department_id) WHERE status = 'active';

CREATE UNIQUE INDEX one_ticket_for_a_number
  ON tickets (department_id, visit_date, number);

-- A cancelled time can be booked again.
CREATE UNIQUE INDEX one_patient_for_an_appointment_time
  ON appointments (station_id, starts_at) WHERE status <> 'cancelled';

-- The three below are only for speed.

-- Every open screen reads its department's line every 5 seconds.
CREATE INDEX open_stops_in_a_department
  ON stops (department_id) WHERE status IN ('waiting', 'called', 'serving');

-- Predicting a visit looks up the last 30 finished at one station.
CREATE INDEX finished_stops_at_a_station
  ON stops (station_id, finished_at) WHERE status = 'done';

-- One visit is a chain of stops. Following it must not read everyone else's.
CREATE INDEX stops_of_a_ticket ON stops (ticket_id);
