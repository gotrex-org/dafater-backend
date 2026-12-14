import { HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { describeDeleteTarget } from '../audit/audit.interceptor';

// المسار بدون /api — مثلاً invoices/<uid>?cascade=true
const stripApi = (url: string) => url.replace(/^\/?api\//, '').replace(/^\//, '');

@Injectable()
export class DeleteRequestsService {
  constructor(private prisma: PrismaService) {}

  /** طلب واحد معلّق لكل مسار — الطلب الأحدث بيحل محل اللي قبله. */
  async request(url: string, userId?: number) {
    const path = stripApi(url);
    const parts = path.split('?')[0].split('/').filter(Boolean);
    const entity = parts[0] ?? '';
    const summary = await describeDeleteTarget(this.prisma, parts).catch(() => null);
    await this.prisma.deleteRequest.upsert({
      where: { path },
      create: { path, entity, summary, requestedById: userId ?? null },
      update: { summary, requestedById: userId ?? null, createdAt: new Date() },
    });
    return { deleteRequested: true, message: 'تم إرسال طلب الحذف إلى المالك للموافقة' };
  }

  async list() {
    const rows = await this.prisma.deleteRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: { requestedBy: { select: { name: true } } },
    });
    return rows.map((r) => ({
      id: r.uid, path: r.path, entity: r.entity, summary: r.summary,
      requestedBy: r.requestedBy?.name ?? null, createdAt: r.createdAt,
    }));
  }

  /**
   * الموافقة = تنفيذ نفس طلب الحذف بحساب المالك، فيمر بنفس التحقق والحذف المرتبط.
   * لو فيه سجلات مرتبطة (409) الطلب بيفضل، والمالك يختار الحذف معها أو الأرشفة.
   */
  async approve(uid: string, auth: string | undefined, mode?: 'cascade' | 'archive') {
    const r = await this.find(uid);
    const [base, query = ''] = r.path.split('?');
    const qs = new URLSearchParams(query);
    if (mode) qs.set(mode, 'true');
    const q = qs.toString();
    const port = Number(process.env.PORT) || 4000;
    const res = await fetch(`http://127.0.0.1:${port}/api/${base}${q ? `?${q}` : ''}`, {
      method: 'DELETE',
      headers: auth ? { authorization: auth } : {},
    });
    const body: any = await res.json().catch(() => ({}));
    // السجل اتحذف من قبل كده — الطلب ما بقالوش لازمة
    if (res.status === 404) {
      await this.prisma.deleteRequest.deleteMany({ where: { id: r.id } });
      throw new NotFoundException('العنصر غير موجود، ربما تم حذفه من قبل');
    }
    if (!res.ok) throw new HttpException(body, res.status);
    await this.prisma.deleteRequest.deleteMany({ where: { id: r.id } });
    return { ok: true };
  }

  async reject(uid: string) {
    const r = await this.find(uid);
    await this.prisma.deleteRequest.delete({ where: { id: r.id } });
    return { ok: true };
  }

  private async find(uid: string) {
    const r = await this.prisma.deleteRequest.findUnique({ where: { uid } });
    if (!r) throw new NotFoundException('طلب الحذف غير موجود، ربما تمت الموافقة عليه أو رفضه');
    return r;
  }
}
