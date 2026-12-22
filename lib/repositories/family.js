/**
 * Everyone in an account, the account holder first. `card` is the kind of card that reception
 * has seen, or null. `numbers` are the visits going on now, as { ticketId, code, isInLine }.
 */
export async function findFamilyNow(db, { accountId, today }) {
  const { rows } = await db.query(
    `SELECT
       patients.id, patients.name, birth_year AS "birthYear", relation,
       (
         SELECT kind FROM priorities
         WHERE patient_id = patients.id AND removed_at IS NULL
           AND (valid_until IS NULL OR valid_until >= $2)
         ORDER BY kind = 'senior' DESC
         LIMIT 1
       ) AS card,
       (
         SELECT coalesce(json_agg(json_build_object(
           'ticketId', tickets.id,
           'code', tickets.code,
           'isInLine', EXISTS (
             SELECT 1 FROM stops
             WHERE ticket_id = tickets.id AND stops.status IN ('waiting', 'called', 'serving')
           )
         ) ORDER BY tickets.id), '[]')
         FROM tickets
         WHERE patient_id = patients.id AND tickets.status = 'active'
       ) AS numbers
     FROM patients
     WHERE account_id = $1
     ORDER BY relation <> 'self', patients.id`,
    [accountId, today],
  );
  return rows;
}

/** The names of the people in an account who were born in this year. */
export async function findNamesByBirthYear(db, { accountId, birthYear }) {
  const { rows } = await db.query(
    'SELECT name FROM patients WHERE account_id = $1 AND birth_year = $2',
    [accountId, birthYear],
  );
  return rows.map(({ name }) => name);
}

/** Adds someone to an account. `agreedAt` is empty for a child. */
export async function insertFamilyMember(db, person) {
  const { accountId, name, birthYear, sex, relation, agreedAt } = person;
  await db.query(
    `INSERT INTO patients (account_id, name, birth_year, sex, relation, agreed_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [accountId, name, birthYear, sex, relation, agreedAt],
  );
}
