import { BusinessError } from "../errors/business.error.js";
export function createSeriesService({ seriesRepository, episodeRepository, uploadSessionRepository, auditRepository }) {
  return {
    create(title, adminId) {
      if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 100) throw new BusinessError("عنوان سریال باید بین ۲ تا ۱۰۰ کاراکتر باشد.");
      return seriesRepository.create(title, adminId);
    },
    listPublished(page = 0, pageSize = 8) { return seriesRepository.listPublished(pageSize, page * pageSize); },
    listAll(page = 0, pageSize = 8) { return seriesRepository.listAll(pageSize, page * pageSize); },
    get(id) { return seriesRepository.getById(id); },
    startUpload(seriesId, adminId) {
      const series = seriesRepository.getById(seriesId);
      if (!series) throw new BusinessError("سریال پیدا نشد.");
      if (uploadSessionRepository.getActive()) throw new BusinessError("یک فرایند آپلود دیگر در حال انجام است.");
      return uploadSessionRepository.create(seriesId, adminId);
    },
    publish(seriesId, adminId) {
      const series = seriesRepository.getById(seriesId);
      if (!series) throw new BusinessError("سریال پیدا نشد.");
      if (episodeRepository.countForSeries(seriesId) < 1) throw new BusinessError("برای انتشار، حداقل یک قسمت لازم است.");
      seriesRepository.setStatus(seriesId, "published");
      auditRepository.record(adminId,"series.publish","series",seriesId);
    },
    setStatus(seriesId, status, adminId) {
      if (!["published","unpublished","draft","archived"].includes(status)) throw new BusinessError("وضعیت نامعتبر است.");
      seriesRepository.setStatus(seriesId,status);
      auditRepository.record(adminId,`series.${status}`,"series",seriesId);
    },
    rename(seriesId,title,adminId) {
      if (title.trim().length < 2 || title.trim().length > 100) throw new BusinessError("عنوان باید بین ۲ تا ۱۰۰ کاراکتر باشد.");
      seriesRepository.rename(seriesId,title);
      auditRepository.record(adminId,"series.rename","series",seriesId,{title});
    },
  };
}
