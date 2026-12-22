-- One phone number is one account. It can hold a whole family.
CREATE TABLE accounts (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone text NOT NULL UNIQUE CHECK (phone ~ '^[0-9]{10}$')
);

-- One row per phone, so a new code always replaces the old one.
CREATE TABLE login_codes (
  phone text PRIMARY KEY,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  tries integer NOT NULL DEFAULT 0
);

CREATE TABLE patients (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id integer REFERENCES accounts,
  name text NOT NULL,
  birth_year integer NOT NULL,
  sex text NOT NULL CHECK (sex IN ('female', 'male', 'other')),
  -- What they are to the account holder, such as 'son'. The account holder is 'self'.
  relation text NOT NULL DEFAULT 'self',
  -- When the account holder said that this adult agreed to be added.
  -- Empty for children and for the account holder.
  agreed_at timestamptz
);

CREATE TABLE staff (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staff_no text NOT NULL UNIQUE,
  name text NOT NULL,
  role text NOT NULL
    CHECK (role IN ('reception', 'doctor', 'payment', 'lab', 'pharmacy', 'admin')),
  pin_hash text NOT NULL,
  department_id integer REFERENCES departments,
  wrong_pins integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  CHECK (role <> 'doctor' OR department_id IS NOT NULL)
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  account_id integer REFERENCES accounts,
  staff_id integer REFERENCES staff,
  expires_at timestamptz NOT NULL,
  CHECK (num_nonnulls(account_id, staff_id) = 1)
);

-- A card that reception has seen. It gives the patient a head start.
CREATE TABLE priorities (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients,
  kind text NOT NULL CHECK (kind IN ('senior', 'disability', 'pregnancy', 'injury')),
  valid_until date,
  verified_by integer NOT NULL REFERENCES staff,
  removed_at timestamptz,
  CHECK (kind IN ('senior', 'disability') OR valid_until IS NOT NULL)
);
