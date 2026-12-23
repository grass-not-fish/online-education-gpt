import type { Prisma } from '../../generated/prisma/client';

export type TransactionClient = Prisma.TransactionClient;

export type TransactionWork<T> = (transaction: TransactionClient) => Promise<T>;
