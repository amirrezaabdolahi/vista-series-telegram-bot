import { BusinessError } from "../errors/business.error.js";
export function createUserService({ userRepository }) {
  return {
    register(telegramUser) {
      const user = userRepository.upsertFromTelegram(telegramUser);
      if (user.status === "blocked") throw new BusinessError("دسترسی حساب شما مسدود شده است.", "USER_BLOCKED");
      return user;
    },
    getByTelegramId(id) { return userRepository.getByTelegramId(id); },
  };
}
