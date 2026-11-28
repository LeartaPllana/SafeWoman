export class HttpError extends Error {
  constructor(status, code, fields) {
    super(code);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
export const notFound = () => new HttpError(404, 'not_found');
export const invalid = (fields) => new HttpError(422, 'validation_failed', fields);
export const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
