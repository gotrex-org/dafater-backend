import { Injectable } from '@nestjs/common';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDealDto, DealCommissionDto } from './dto/deals.dto';
import { DealsRepository } from './deals.repository';
import { PrismaService } from '../../prisma/prisma.service';
import { propagateDocParty } from '../../common/manifest-trip-sync';
import { syncDocCosts, syncManifestCosts } from '../../common/manifest-costs';

@Injectable()
export class DealsService {
  constructor(private repo: DealsRepository, private prisma: PrismaService) {}

  findAll(q: PaginationQueryDto) { return this.repo.findAll(q); }
  findOne(uid: string) { return this.repo.findOne(uid); }
  create(dto: CreateDealDto, createdById?: number) { return this.repo.create(dto, createdById); }
  async update(uid: string, dto: CreateDealDto, createdById?: number) {
    const prev = await this.repo.clientIdOf(uid);
    const deal = await this.repo.update(uid, dto, createdById);
    // عميل جديد: كشف العربية ورحلة السائق والعطلة وفرق الوزن ينتقلوا له.
    if (prev && deal && deal.clientId !== prev.clientId) {
      await propagateDocParty(this.prisma, { dealId: prev.id }, prev.clientId, deal.clientId);
    }
    if (prev) await syncDocCosts(this.prisma, { dealId: prev.id }, createdById);
    return deal;
  }
  updateCommission(uid: string, dto: DealCommissionDto) { return this.repo.updateCommission(uid, dto); }
  async remove(id: string) {
    const trucks = await this.prisma.manifest.findMany({ where: { deal: { uid: id } }, select: { id: true } });
    const res = await this.repo.remove(id);
    for (const t of trucks) await syncManifestCosts(this.prisma, t.id);
    return res;
  }
  peekNextNo(clientUid: string) { return this.repo.peekNextNo(clientUid); }
}
