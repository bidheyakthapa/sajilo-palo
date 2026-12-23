-- Something the patient must pay for. There are no bills, only paid or not paid.
CREATE TABLE payments (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id integer NOT NULL REFERENCES tickets,
  reason text NOT NULL CHECK (reason IN ('ticket', 'lab', 'pharmacy')),
  status text NOT NULL DEFAULT 'due' CHECK (status IN ('due', 'paid', 'free')),
  -- The clinic that a ticket fee is for. Someone sent to a second clinic may pay twice.
  department_id integer REFERENCES departments,
  -- The last free day, filled in when the fee is paid or marked free. Any visit to that clinic is
  -- free, but from the day after a doctor there has seen the patient, only follow-ups are.
  covers_until date,
  -- The one visit that an unused fee waits for, because the doctor was away. While it waits, the
  -- fee pays for nothing else.
  kept_for_id integer REFERENCES appointments ON DELETE SET NULL,
  amount integer CHECK (amount >= 0),
  marked_by integer REFERENCES staff,
  marked_at timestamptz,
  -- Only the ticket has a price in this system.
  CHECK ((reason = 'ticket') = (amount IS NOT NULL)),
  CHECK ((reason = 'ticket') = (department_id IS NOT NULL)),
  CHECK (reason = 'ticket' OR covers_until IS NULL)
);

CREATE TABLE tests (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  usual_days integer NOT NULL CHECK (usual_days >= 0) -- 0 means the same day
);

CREATE TABLE lab_orders (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consultation_id integer NOT NULL REFERENCES consultations,
  test_id integer NOT NULL REFERENCES tests,
  status text NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'sampled', 'reported')),
  expected_on date, -- filled in when the sample is taken
  reported_at timestamptz,
  result text,
  file text,
  CHECK (status <> 'reported' OR num_nonnulls(result, file) > 0)
);

CREATE TABLE medicines (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  unit text NOT NULL CHECK (unit IN ('tablet', 'spoon', 'packet', 'bottle')), -- what one dose is
  how_to_take text NOT NULL DEFAULT '' -- such as 'after food'
);

CREATE TABLE prescriptions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consultation_id integer NOT NULL REFERENCES consultations,
  medicine_id integer NOT NULL REFERENCES medicines,
  morning boolean NOT NULL,
  day boolean NOT NULL,
  night boolean NOT NULL,
  days integer NOT NULL CHECK (days > 0),
  given_at timestamptz,
  CHECK (morning OR day OR night)
);
