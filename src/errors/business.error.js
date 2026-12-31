import { AppError } from "./app.error.js";

export class BusinessError extends AppError {
  constructor(message, code = "BUSINESS_ERROR") {
    super(message, { code, operational: true });
  }
}
