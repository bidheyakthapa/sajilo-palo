-- Medicine, Dental, Payment, Lab and so on. Its row is also the lock for its lines.
CREATE TABLE departments (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  code text UNIQUE,
  kind text NOT NULL CHECK (kind IN ('clinic', 'payment', 'lab', 'pharmacy')),
  ticket_fee integer CHECK (ticket_fee >= 0),
  daily_limit integer CHECK (daily_limit >= 0),
  slot_minutes integer CHECK (slot_minutes > 0),
  closes_at time NOT NULL,
  location text NOT NULL DEFAULT '', -- how to get there, such as 'Ground floor, next to the stairs'
  -- Only clinics give out numbers and appointments.
  CHECK (kind <> 'clinic' OR num_nulls(code, ticket_fee, daily_limit, slot_minutes) = 0)
);

CREATE TABLE rooms (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);
