import { Prisma } from '@prisma/client';
import { AgentRate } from './usd-fifo';
type Db = Prisma.TransactionClient;
export declare function agentRates(db: Db): Promise<AgentRate[]>;
export declare function requireAgentRate(db: Db, date: Date): Promise<number>;
export declare function repriceAgentRows(db: Db): Promise<void>;
export {};
