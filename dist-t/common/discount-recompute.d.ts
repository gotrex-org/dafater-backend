import { PrismaService } from '../prisma/prisma.service';
export declare function goodsVolume(prisma: PrismaService, partyId: number, from: Date, to: Date, role?: string): Promise<number>;
export declare function recomputePercentDiscounts(prisma: PrismaService, partyIds: number[]): Promise<void>;
