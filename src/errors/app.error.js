export class AppError extends Error {
  constructor(message, { code = "APP_ERROR", operational = true, cause } = {}) {
    super(message, { cause });
    this.name = this.constructor.name;
    this.code = code;
    this.isOperational = operational;
  }
}
