export function createStatisticsService({ db, seriesRepository, userRepository, paymentRepository, creditRepository, deliveryRepository }) {
  return {
    get() {
      return {
        users:userRepository.count(),
        activeUsers:db.prepare("SELECT COUNT(*) count FROM users WHERE status='active'").get().count,
        publishedSeries:seriesRepository.countPublished(),
        episodes:db.prepare("SELECT COUNT(*) count FROM episodes").get().count,
        approvedPayments:paymentRepository.count("approved"),
        pendingPayments:paymentRepository.count("pending_review"),
        rejectedPayments:paymentRepository.count("rejected"),
        creditsSold:creditRepository.totalCreditsSold(),
        unlockedSeries:db.prepare("SELECT COUNT(*) count FROM deliveries WHERE credit_transaction_id IS NOT NULL").get().count,
        completedDeliveries:deliveryRepository.countCompleted(),
      };
    },
  };
}
