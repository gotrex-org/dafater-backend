import { PrismaService } from '../prisma/prisma.service';
export declare function deleteTransactionAndEffects(prisma: PrismaService, transactionId: number): Promise<void>;
