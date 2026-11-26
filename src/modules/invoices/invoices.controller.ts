import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { InvoiceKind } from '@prisma/client';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateInvoiceDto, UpdateInvoiceDto, CommissionDto, ManifestTabClosedDto, InvoiceArchivedDto } from './dto/invoices.dto';
import { InvoicesService } from './invoices.service';
import { InvoiceEditsService } from './invoice-edits.service';
import { PrimaryGuard } from '../../auth/guards/primary.guard';

@Controller('invoices')
@Permissions('invoices')
export class InvoicesController {
  constructor(private service: InvoicesService, private edits: InvoiceEditsService) {}

  @Get()
  findAll(
    @Query() q: PaginationQueryDto,
    @Query('kind') kind?: InvoiceKind,
    @Query('partyId') partyId?: string,
    @Query('includeHidden') includeHidden?: string,
  ) {
    return this.service.findAll(q, kind, partyId, includeHidden === 'true');
  }

  @Get('next-no')
  nextNo(@Query('partyId') partyId: string) {
    return this.service.peekNextNo(partyId);
  }

  // بوابة العميل — أي مستخدم داخل يقدر يفتح فاتورة طرفه هو بس (الفحص جوّه الخدمة).
  // ملاحظة ترتيب: 'my' و'my/:uid/manifest-tabs' لازم يبقوا قبل 'my/:uid' وقبل ':id'
  // عشان Nest بيطابق أول راوت مناسب.
  @Get('my')
  @Permissions()
  myInvoices(@Req() req: Request) {
    return this.service.myInvoices((req as any).user?.partyId);
  }

  @Get('my/:uid/manifest-tabs')
  @Permissions()
  myManifestTabs(@Req() req: Request, @Param('uid') uid: string) {
    return this.service.myManifestTabs((req as any).user?.partyId, uid);
  }

  @Get('my/:uid')
  @Permissions()
  myInvoice(@Req() req: Request, @Param('uid') uid: string) {
    return this.service.myInvoice((req as any).user?.partyId, uid);
  }

  // بيانات شكل الشيت: حساب قديم + سدادات الفترة + الباقي عليه
  // تعديلات غير المالك المعلّقة — المالك بس يشوفها ويوافق أو يرفض.
  // لازم قبل ':id' عشان Nest بيطابق أول راوت مناسب.
  @Get('edit-requests')
  @UseGuards(PrimaryGuard)
  editRequests() {
    return this.edits.list();
  }

  @Get('edit-requests/:uid')
  @UseGuards(PrimaryGuard)
  editRequest(@Param('uid') uid: string) {
    return this.edits.detail(uid);
  }

  @Post('edit-requests/:uid/approve')
  @UseGuards(PrimaryGuard)
  approveEdit(@Param('uid') uid: string) {
    return this.edits.approve(uid);
  }

  @Post('edit-requests/:uid/reject')
  @UseGuards(PrimaryGuard)
  rejectEdit(@Param('uid') uid: string) {
    return this.edits.reject(uid);
  }

  @Get(':id/sheet')
  sheet(@Param('id') id: string) {
    return this.service.sheet(id);
  }

  // أرشفة/استعادة فاتورة — بتختفي من القوايم والتابات والبوابة، وحركاتها وأرقامها
  // في كشف الحساب والتقارير بتفضل زي ما هي بالظبط.
  @Patch(':id/archived')
  @Permissions('invoices.edit')
  setArchived(@Param('id') id: string, @Body() dto: InvoiceArchivedDto) {
    return this.service.setArchived(id, dto.archived);
  }

  // ترحيل فاتورة بيع معلقة — بيتطلب رصيد فعلي في مخزن الفاتورة. ما بيغيّرش بياناتها،
  // فبيتنفّذ مباشرة من غير موافقة المالك. الإلغاء = حذف الفاتورة (DELETE :id).
  @Patch(':id/post')
  @Permissions('invoices.edit')
  post(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.post(id, user?.intId);
  }

  // تابات العربيات: تاب لكل عربية بأصنافها ومصاريفها في نافذتها الزمنية
  @Get(':id/manifest-tabs')
  manifestTabs(@Param('id') id: string) {
    return this.service.manifestTabs(id);
  }

  // قفل/فتح تاب عربية — بعد القفل ما بياخدش مصاريف جديدة بالتاريخ
  @Patch('manifest-tabs/:uid/closed')
  @Permissions('manifests.close')
  setManifestTabClosed(@Param('uid') uid: string, @Body() dto: ManifestTabClosedDto, @CurrentUser() user: any) {
    return this.service.setManifestTabClosed(uid, dto.closed, user?.name);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateInvoiceDto, @CurrentUser() user: any) {
    return this.service.create(dto, user?.intId);
  }

  @Patch(':id/commission')
  @Permissions('invoices.commission')
  updateCommission(@Param('id') id: string, @Body() dto: CommissionDto) {
    return this.service.updateCommission(id, dto);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateInvoiceDto, @CurrentUser() user: any) {
    // المالك بس بيعدّل مباشرة — أي حد تاني تعديله بيستنى موافقة المالك.
    // «حفظ وترحيل» من غير تغيير في البيانات = ترحيل بس، ومش محتاج موافقة.
    if (!user?.isPrimary) {
      // نفس صلاحية زرار «ترحيل» (PATCH :id/post): تعديل فاتورة
      const canPost = !!user?.admin || !!user?.views?.includes('invoices.edit');
      if (canPost && (await this.service.isPostOnly(id, dto))) return this.service.post(id, user?.intId);
      this.service.validate(dto);
      return this.edits.request(id, dto, user?.intId);
    }
    return this.service.update(id, dto, user?.intId);
  }

  @Delete(':id')
  @Permissions('invoices.delete')
  remove(@Param('id') id: string, @Query('cascade') cascade?: string) {
    return this.service.remove(id, cascade === 'true');
  }
}
