import { BusinessError } from "../errors/business.error.js";

export function createDeliveryService({ db, userRepository, seriesRepository, episodeRepository, deliveryRepository, creditRepository, env, logger }) {
  return {
    async deliver({ telegramUserId, seriesId, api }) {
      const user = userRepository.getByTelegramId(telegramUserId);
      if (!user || user.status !== "active") throw new BusinessError("حساب کاربری در دسترس نیست.");
      const series = seriesRepository.getById(seriesId);
      if (!series || series.status !== "published") throw new BusinessError("این سریال در حال حاضر در دسترس نیست.");
      const episodes = episodeRepository.getEpisodes(seriesId);
      if (!episodes.length || episodes.some(e => !e.messages.length)) throw new BusinessError("محتوای این سریال کامل نیست.");

      let delivery = deliveryRepository.getForUser(user.id,seriesId);
      const isExisting = Boolean(delivery);
      if (!delivery) {
        const tx = db.transaction(() => {
          const current = userRepository.getById(user.id);
          if (current.credit_balance < 1) throw new BusinessError("اعتبار کافی ندارید. ابتدا اعتبار تهیه کنید.");
          const created = deliveryRepository.createOrGet(user.id,seriesId);
          const ok = creditRepository.add({
            userId:user.id, amount:-1, type:"series_unlock", deliveryId:created.id,
            description:`فعال‌سازی سریال ${series.title}`, idempotencyKey:`delivery:${created.id}:unlock`,
          });
          if (!ok) throw new BusinessError("اعتبار کافی ندارید.");
          deliveryRepository.ensureItems(created.id,episodes);
          return deliveryRepository.getById(created.id);
        });
        delivery = tx();
      } else {
        deliveryRepository.ensureItems(delivery.id,episodes);
      }

      const items = deliveryRepository.getItems(delivery.id);
      const pending = items.filter(item => item.status !== "completed");
      deliveryRepository.setDeliveryStatus(delivery.id,"sending");
      let sentCount = 0;
      try {
        for (const item of pending) {
          deliveryRepository.setItemStatus(item.id,"sending");
          const episode = episodes.find(e => e.id === item.episode_id);
          try {
            const ids = episode.messages.map(m => m.source_message_id);
            // Telegram copyMessages accepts 1..100 message IDs. Preserve message order.
            for (let i=0; i<ids.length; i+=100) {
              await api.copyMessages(Number(telegramUserId), env.storageChannelId, ids.slice(i,i+100), { protect_content:true });
            }
            deliveryRepository.setItemStatus(item.id,"completed");
            sentCount += 1;
          } catch (error) {
            deliveryRepository.setItemStatus(item.id,"failed",String(error.message).slice(0,500));
            throw error;
          }
        }
        deliveryRepository.setDeliveryStatus(delivery.id,"completed");
        return { deliveryId:delivery.id, episodes:items.length, sent:sentCount, redelivery:isExisting };
      } catch (error) {
        const remaining = deliveryRepository.getItems(delivery.id);
        const completed = remaining.filter(x=>x.status==="completed").length;
        deliveryRepository.setDeliveryStatus(delivery.id,completed ? "partial" : "failed");
        logger.error({err:error,deliveryId:delivery.id,userId:telegramUserId,seriesId},"Delivery interrupted");
        // Credit is retained once any delivery attempt is created; retry resumes without another deduction.
        throw new BusinessError(completed
          ? `ارسال بخشی از سریال انجام شد (${completed}/${items.length}). برای ادامه دوباره همین سریال را انتخاب کنید.`
          : "ارسال سریال ناموفق بود. اعتبار شما کسر نشده است؛ دوباره تلاش کنید.");
      }
    },
  };
}
