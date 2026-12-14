import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { registerActivityMiddleware } from '../common/activity';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();
    // كل حركة مالية بتتكتب بتاخد نشاطها (تجارة/شحن) تلقائي — شوف common/activity.ts
    registerActivityMiddleware(this);

    // رصيد الخزنة ما ينزلش تحت الصفر (migration treasury_no_negative). الفحص في قاعدة
    // البيانات بيتأجّل للـ commit، وPrisma في الـ interactive $transaction بيبلع خطأ
    // الـ commit ويرجّع نجاح. فبنفحص جوّه العملية قبل الـ commit، والخطأ يوصل للمستخدم.
    const original = this.$transaction.bind(this);
    (this as any).$transaction = (arg: any, options?: any) =>
      typeof arg === 'function'
        ? original(async (tx: any) => {
            const result = await arg(tx);
            await tx.$executeRawUnsafe('SELECT treasury_cash_assert()');
            return result;
          }, options)
        : original(arg, options);
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
