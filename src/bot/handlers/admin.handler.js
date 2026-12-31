import { InlineKeyboard } from "grammy";
import {
  adminMenuKeyboard,
  adminBackKeyboard,
} from "../keyboards/admin.keyboard.js";
import { adminOnly } from "../middlewares/auth.middleware.js";

export function registerAdminHandlers(bot, services) {
  const auth = adminOnly(services.adminRepository);
  bot.command("admin", auth, async (ctx) => {
    const active = services.uploadSessionRepository.getActive();
    if (active && String(active.admin_telegram_id) === String(ctx.from.id)) {
      await ctx.reply(
        `یک جلسه آپلود فعال دارید: ${active.series_title} (شناسه ${active.id})`,
        {
          reply_markup: new InlineKeyboard()
            .text("پایان آپلود", "admin:finish-upload:" + active.id)
            .text("لغو آپلود", "admin:cancel-upload:" + active.id),
        },
      );
      return;
    }
    await ctx.reply("پنل مدیریت ویستا", { reply_markup: adminMenuKeyboard() });
  });
  bot.callbackQuery(
    /^admin:(home|add-series|stats|settings|payments|users|credits)$/,
    auth,
    async (ctx) => {
      await ctx.answerCallbackQuery();
      const data = ctx.callbackQuery.data;
      if (data === "admin:home") {
        await ctx.editMessageText("پنل مدیریت ویستا", {
          reply_markup: adminMenuKeyboard(),
        });
        return;
      }
      if (data === "admin:add-series") {
        ctx.session.flow = { type: "admin:create-series" };
        await ctx.reply("عنوان سریال جدید را ارسال کنید:");
        return;
      }
      if (data === "admin:stats") {
        const s = services.statisticsService.get();
        await ctx.reply(
          `آمار ویستا\nکاربران: ${s.users}\nکاربران فعال: ${s.activeUsers}\nسریال منتشرشده: ${s.publishedSeries}\nقسمت‌ها: ${s.episodes}\nپرداخت تأییدشده: ${s.approvedPayments}\nپرداخت در انتظار: ${s.pendingPayments}\nپرداخت ردشده: ${s.rejectedPayments}\nاعتبار فروخته‌شده: ${s.creditsSold}\nسریال فعال‌شده: ${s.unlockedSeries}\nارسال موفق: ${s.completedDeliveries}`,
          { reply_markup: adminBackKeyboard() },
        );
        return;
      }
      if (data === "admin:settings") {
        ctx.session.flow = { type: "admin:setting-key" };
        await ctx.reply(
          "کلید تنظیم را ارسال کنید:\npayment_card, payment_holder, package_name, package_price, package_credits, payment_instructions, support_contact",
        );
        return;
      }
      if (data === "admin:payments") {
        const rows = services.paymentRepository.list("pending_review", 10);
        await ctx.reply(
          rows.length
            ? rows
                .map(
                  (p) => `${p.id} — ${p.payment_reference} — ${p.amount} تومان`,
                )
                .join("\n")
            : "پرداخت در انتظاری وجود ندارد.",
          { reply_markup: adminBackKeyboard() },
        );
        return;
      }
      if (data === "admin:users") {
        ctx.session.flow = { type: "admin:search-user" };
        await ctx.reply("شناسه تلگرام یا username کاربر را ارسال کنید:");
        return;
      }
      if (data === "admin:credits") {
        ctx.session.flow = { type: "admin:credit-user" };
        await ctx.reply("شناسه تلگرام کاربر را ارسال کنید:");
        return;
      }
    },
  );
  bot.callbackQuery(/^admin:series:(\d+)$/, auth, async (ctx) => {
    await ctx.answerCallbackQuery();

    const page = Number(ctx.match[1]);
    const rows = services.seriesService.listAll(page, 8);

    const kb = new InlineKeyboard();

    for (const s of rows) {
      kb.text(
        `${s.title} (${s.episode_count})`,
        `admin:manage-series:${s.id}`,
      ).row();
    }

    kb.text("بازگشت", "admin:home");

    await ctx.reply(rows.length ? "سریال‌ها:" : "سریالی ثبت نشده است.", {
      reply_markup: kb,
    });
  });
  bot.callbackQuery(/^admin:manage-series:(\d+)$/, auth, async (ctx) => {
    await ctx.answerCallbackQuery();
    const id = Number(ctx.match[1]);
    const s = services.seriesService.get(id);
    if (!s) {
      await ctx.reply("سریال پیدا نشد.");
      return;
    }
    const kb = new InlineKeyboard()
      .text("شروع/افزودن آپلود", "admin:upload:" + id)
      .row()
      .text("انتشار", "admin:publish:" + id)
      .text("عدم انتشار", "admin:unpublish:" + id)
      .row()
      .text("تغییر عنوان", "admin:rename:" + id)
      .text("آرشیو", "admin:archive:" + id)
      .row()
      .text("بازگشت", "admin:series:0");
    await ctx.reply(`${s.title}\nوضعیت: ${s.status}`, { reply_markup: kb });
  });
  bot.callbackQuery(
    /^admin:(upload|publish|unpublish|rename|archive):(\d+)$/,
    auth,
    async (ctx) => {
      await ctx.answerCallbackQuery();
      const action = ctx.match[1],
        id = Number(ctx.match[2]),
        adminId = ctx.from.id;
      if (action === "upload") {
        try {
          const session = services.seriesService.startUpload(id, adminId);
          ctx.session.flow = null;
          await ctx.reply(
            `جلسه آپلود #${session.id} آغاز شد.\nاکنون ویدیوها را در کانال ذخیره‌سازی منتشر کنید. پس از پایان، به اینجا برگردید.`,
            {
              reply_markup: new InlineKeyboard()
                .text("پایان آپلود", "admin:finish-upload:" + session.id)
                .text("لغو", "admin:cancel-upload:" + session.id),
            },
          );
        } catch (e) {
          await ctx.reply(e.message);
        }
        return;
      }
      if (action === "publish") {
        try {
          services.seriesService.publish(id, adminId);
          await ctx.reply("سریال منتشر شد.");
        } catch (e) {
          await ctx.reply(e.message);
        }
        return;
      }
      if (action === "unpublish") {
        services.seriesService.setStatus(id, "unpublished", adminId);
        await ctx.reply("سریال از دسترس کاربران خارج شد.");
        return;
      }
      if (action === "archive") {
        services.seriesService.setStatus(id, "archived", adminId);
        await ctx.reply("سریال آرشیو شد.");
        return;
      }
      if (action === "rename") {
        ctx.session.flow = { type: "admin:rename-series", seriesId: id };
        await ctx.reply("عنوان جدید را ارسال کنید:");
      }
    },
  );
  bot.callbackQuery(
    /^admin:(finish|cancel)-upload:(\d+)$/,
    auth,
    async (ctx) => {
      await ctx.answerCallbackQuery();
      const action = ctx.match[1],
        id = Number(ctx.match[2]);
      try {
        if (action === "cancel") {
          services.uploadService.cancel(id, ctx.from.id);
          await ctx.reply("آپلود لغو شد.");
          return;
        }
        const result = services.uploadService.finish(id, ctx.from.id);
        await ctx.reply(
          `آپلود ثبت شد.\nتعداد قسمت‌ها: ${result.episodes}\nتعداد پیام‌های رسانه‌ای: ${result.messages}\n\nبرای انتشار سریال از بخش مدیریت سریال‌ها اقدام کنید.`,
        );
      } catch (e) {
        await ctx.reply(e.message);
      }
    },
  );
  bot.on("message:text", async (ctx) => {
    const flow = ctx.session.flow;
    if (!flow?.type?.startsWith("admin:")) return;
    if (!services.adminRepository.isAdmin(ctx.from.id)) return;
    const value = ctx.message.text.trim();
    try {
      if (flow.type === "admin:create-series") {
        const s = services.seriesService.create(value, ctx.from.id);
        ctx.session.flow = null;
        const kb = new InlineKeyboard().text(
          "شروع آپلود",
          "admin:upload:" + s.id,
        );
        await ctx.reply(`سریال ساخته شد: ${s.title}\nشناسه: ${s.id}`, {
          reply_markup: kb,
        });
        return;
      }
      if (flow.type === "admin:setting-key") {
        const allowed = [
          "payment_card",
          "payment_holder",
          "package_name",
          "package_price",
          "package_credits",
          "payment_instructions",
          "support_contact",
        ];
        if (!allowed.includes(value)) {
          await ctx.reply(
            "کلید نامعتبر است. یکی از کلیدهای فهرست‌شده را ارسال کنید.",
          );
          return;
        }
        ctx.session.flow = { type: "admin:setting-value", key: value };
        await ctx.reply(`مقدار جدید برای ${value} را ارسال کنید:`);
        return;
      }
      if (flow.type === "admin:setting-value") {
        if (flow.key === "package_price" || flow.key === "package_credits") {
          const numericValue = value.trim();

          if (!/^\d+$/.test(numericValue) || Number(numericValue) <= 0) {
            await ctx.reply("مقدار باید عدد صحیح مثبت باشد.");
            return;
          }
        }
        services.settingsRepository.set(flow.key, value);
        services.auditRepository.record(
          ctx.from.id,
          "settings.update",
          "setting",
          flow.key,
        );
        ctx.session.flow = null;
        await ctx.reply("تنظیم ذخیره شد.", {
          reply_markup: adminMenuKeyboard(),
        });
        return;
      }
      if (flow.type === "admin:rename-series") {
        services.seriesService.rename(flow.seriesId, value, ctx.from.id);
        ctx.session.flow = null;
        await ctx.reply("عنوان سریال تغییر کرد.");
        return;
      }
      if (flow.type === "admin:search-user") {
        const users = services.userRepository.search(value);
        ctx.session.flow = null;
        await ctx.reply(
          users.length
            ? users
                .map(
                  (u) =>
                    `ID: ${u.id}\nTelegram: ${u.telegram_id}\nUsername: @${u.username || "-"}\nاعتبار: ${u.credit_balance}\nوضعیت: ${u.status}`,
                )
                .join("\n\n")
            : "کاربری پیدا نشد.",
        );
        return;
      }
      if (flow.type === "admin:credit-user") {
        const user = services.userRepository.getByTelegramId(value);
        if (!user) {
          await ctx.reply("کاربر پیدا نشد.");
          return;
        }
        ctx.session.flow = { type: "admin:credit-amount", userId: user.id };
        await ctx.reply(
          `موجودی فعلی: ${user.credit_balance}\nمقدار تغییر اعتبار را با علامت + یا - ارسال کنید:`,
        );
        return;
      }
      if (flow.type === "admin:credit-amount") {
        if (!/^-?\d+$/.test(value) || Number(value) === 0) {
          await ctx.reply("عدد صحیح غیرصفر ارسال کنید.");
          return;
        }
        services.creditService.adjust(flow.userId, Number(value), ctx.from.id);
        ctx.session.flow = null;
        await ctx.reply("اعتبار کاربر به‌روزرسانی شد.");
        return;
      }
    } catch (e) {
      await ctx.reply(e.message || "عملیات انجام نشد.");
    }
  });
}
