-- Hospital rules the admin can change, such as ('head_start_minutes', '20').
CREATE TABLE settings (
  key text PRIMARY KEY,
  value text NOT NULL
);

-- Who opened whose record, and when.
CREATE TABLE access_log (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staff_id integer NOT NULL REFERENCES staff,
  patient_id integer NOT NULL REFERENCES patients,
  action text NOT NULL,
  at timestamptz NOT NULL
);
