import { PrismaClient } from '../generated/client';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const Client = process.env.TWIGGY_LOCAL_TEST === '1'
  ? (require('../generated/local-client') as typeof import('../generated/client')).PrismaClient
  : PrismaClient;
export const prisma = globalForPrisma.prisma ?? new Client();
globalForPrisma.prisma = prisma;
