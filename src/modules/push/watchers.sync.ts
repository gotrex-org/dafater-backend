import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveWatchers } from './resolve-watchers';
import { WATCHERS } from './watchers.config';

/** عند تشغيل السيرفر: User.notifyTreasuryIds وcloseTreasuryIds يطابقان watchers.config.ts. */
@Injectable()
export class WatchersSync implements OnApplicationBootstrap {
  private readonly log = new Logger(WatchersSync.name);

  constructor(private prisma: PrismaService) {}

  async onApplicationBootstrap() {
    try {
      await this.sync();
    } catch (e: any) {
      this.log.error(`sync failed: ${e?.message}`); // لا يمنع تشغيل السيرفر
    }
  }

  private async sync() {
    const [users, treasuries] = await Promise.all([
      this.prisma.user.findMany({ select: { id: true, name: true } }),
      this.prisma.treasuryAccount.findMany({ select: { uid: true, name: true } }),
    ]);
    const { watch, closers, problems } = resolveWatchers(WATCHERS, users, treasuries);
    for (const p of problems) this.log.warn(p);
    for (const [id, uids] of watch) {
      if (!uids.length) continue;
      await this.prisma.user.update({ where: { id }, data: { notifyTreasuryIds: uids, closeTreasuryIds: closers.get(id) ?? [] } });
    }
    // اسم لم يُعرف (تغيّر مثلاً): لا نلغي أحداً حتى لا تتوقف إشعاراته بصمت
    if (!problems.length) {
      await this.prisma.user.updateMany({
        where: { id: { notIn: [...watch.keys()] } }, data: { notifyTreasuryIds: [], closeTreasuryIds: [] },
      });
    }
    this.log.log(`watchers: ${watch.size}, treasuries: ${[...watch.values()].flat().length}, problems: ${problems.length}`);
  }
}
