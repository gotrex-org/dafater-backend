import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { CreateSectionDto, UpdateSectionDto } from './whatsapp.dto';

const LINK = { select: { uid: true, name: true } } as const;

/** أقسام الوارد (المخزن، طلبيات عميل…). التعليمات تُحفظ فقط، ولا شيء ينفذها الآن. */
@Injectable()
export class WhatsAppSectionsService {
  constructor(private prisma: PrismaService) {}

  /** التعليمات للمالك فقط */
  list(owner: boolean) {
    return this.prisma.whatsAppSection.findMany({
      select: { uid: true, name: true, active: true, party: LINK, warehouse: LINK, ...(owner ? { instructions: true } : {}) },
      orderBy: { id: 'asc' },
    });
  }

  async create(dto: CreateSectionDto) {
    await this.check(dto);
    return this.prisma.whatsAppSection.create({
      data: {
        name: dto.name.trim(), instructions: dto.instructions?.trim() ?? '',
        ...(dto.partyId ? { party: { connect: { uid: dto.partyId } } } : {}),
        ...(dto.warehouseId ? { warehouse: { connect: { uid: dto.warehouseId } } } : {}),
      },
      select: { uid: true, name: true },
    });
  }

  async update(uid: string, dto: UpdateSectionDto) {
    const old = await this.prisma.whatsAppSection.findUnique({ where: { uid }, select: { id: true } });
    if (!old) throw new NotFoundException('القسم غير موجود');
    await this.check(dto, old.id);
    const link = (id: string | null | undefined) => (id === undefined ? undefined : id ? { connect: { uid: id } } : { disconnect: true });
    return this.prisma.whatsAppSection.update({
      where: { uid },
      data: {
        name: dto.name?.trim(), instructions: dto.instructions?.trim(), active: dto.active,
        party: link(dto.partyId), warehouse: link(dto.warehouseId),
      },
      select: { uid: true, name: true },
    });
  }

  private async check(dto: UpdateSectionDto, exceptId?: number) {
    if (dto.partyId && dto.warehouseId) throw new BadRequestException('اربط القسم بعميل أو بمخزن، وليس بالاثنين');
    if (dto.name === undefined) return;
    if (!dto.name.trim()) throw new BadRequestException('اكتب اسم القسم');
    const taken = await this.prisma.whatsAppSection.findFirst({ where: { name: dto.name.trim(), id: { not: exceptId } }, select: { id: true } });
    if (taken) throw new BadRequestException('يوجد قسم بهذا الاسم');
  }
}
