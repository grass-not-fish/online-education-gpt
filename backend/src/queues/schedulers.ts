import type { Queue } from 'bullmq';

export async function installGroupSettlementScheduler(queue: Queue) {
  await queue.upsertJobScheduler(
    'expired-group-scan',
    { every: 60_000 },
    { name: 'scan', data: { batchSize: 100 } },
  );
}
