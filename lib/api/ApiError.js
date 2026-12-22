/**
 * An error whose message is safe to show to a person.
 * `fields` holds one message for each wrong input, such as { phone: 'Type 10 digits' }.
 */
export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
