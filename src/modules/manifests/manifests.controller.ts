import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CartonsTopupDto, CreateManifestDto, LoadingPaymentDto, ShippingExpenseDto, UpdateManifestDto } from './dto/manifests.dto';
import { ManifestsService } from './manifests.service';

@Controller('manifests')
@Permissions('manifests')
export class ManifestsController {
  constructor(private service: ManifestsService) {}

  @Get('my')
  @Permissions()
  myManifests(@Req() req: Request) {
    const partyId = (req as any).user?.partyId;
    if (!partyId) throw new ForbiddenException('No party linked to this account');
    return this.service.findForParty(partyId);
  }

  @Get()
  findAll(@Query() q: PaginationQueryDto) {
    return this.service.findAll(q);
  }

  @Get('next-no')
  nextNo(@Query('clientName') clientName: string) {
    return this.service.peekNextNo(clientName);
  }

  // فواتير العميل المربوطة بعربية أو رحلة أخرى: لا تُربط مرة ثانية.
  @Get('linked-docs')
  linkedDocs(@Query('clientName') clientName: string, @Query('manifestId') manifestId?: string) {
    return this.service.linkedDocs(clientName, manifestId);
  }

  // صفحة «الشحن»: جدول العربيات في فترة، ولكل عربية ناولون وجمرك وتحميل وشفتنة وتطريد ومصاريف.
  @Get('shipping-grid')
  @Permissions('shipping')
  shippingGrid(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.shippingGrid(from, to);
  }

  // مصروف شحن على عربية من صفحة «الشحن» — نفس حركة صرف النقدية ← شحن.
  @Post(':id/shipping-expense')
  @Permissions('shipping')
  addShippingExpense(@Param('id') id: string, @Body() dto: ShippingExpenseDto, @CurrentUser() user: any) {
    return this.service.addShippingExpense(id, dto, user?.intId);
  }

  @Delete('shipping-expense/:txId')
  @Permissions('shipping')
  removeShippingExpense(@Param('txId') txId: string) {
    return this.service.removeShippingExpense(txId);
  }

  // الشفتنة المتوقعة للعربية من فاتورتها، وآخر سعر كرتونة وعمالة.
  @Get('shift-preview')
  shiftPreview(@Query() q: { invoiceId?: string; dealId?: string; manifestId?: string; load?: string }) {
    return this.service.shiftPreview(q);
  }

  // تاب «الكراتين» في صفحة الشحن: الرصيد والمسجّل والمستخدم.
  @Get('cartons')
  @Permissions('shipping')
  cartonsStatement(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.cartonsStatement(from, to);
  }

  @Post('cartons/topup')
  @Permissions('shipping')
  topupCartons(@Body() dto: CartonsTopupDto, @CurrentUser() user: any) {
    return this.service.topupCartons(dto, user?.intId);
  }

  @Delete('cartons/topup/:txId')
  @Permissions('shipping')
  removeCartonsTopup(@Param('txId') txId: string) {
    return this.service.removeCartonsTopup(txId);
  }

  // تاب «العمالة» في صفحة الشحن: حركات الحساب ورصيده.
  @Get('loading')
  @Permissions('shipping')
  loadingStatement(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.loadingStatement(from, to);
  }

  @Post('loading/pay')
  @Permissions('shipping')
  payLoading(@Body() dto: LoadingPaymentDto, @CurrentUser() user: any) {
    return this.service.payLoading(dto, user?.intId);
  }

  @Delete('loading/pay/:txId')
  @Permissions('shipping')
  removeLoadingPayment(@Param('txId') txId: string) {
    return this.service.removeLoadingPayment(txId);
  }

  // قسم «تكاليف الشحن» في كشف العربية — الإيراد والتكاليف والربح.
  @Get(':id/shipping')
  shipping(@Param('id') id: string) {
    return this.service.shipping(id);
  }

  // ربط بند شحن من فاتورة العربية بالعربية دي (لما الفاتورة عليها أكتر من عربية).
  @Patch(':id/charges/:chargeId')
  @Permissions('manifests.shipping')
  assignCharge(@Param('id') id: string, @Param('chargeId') chargeId: string, @Body() body: { assign?: boolean }) {
    return this.service.assignCharge(id, chargeId, body?.assign !== false);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateManifestDto, @CurrentUser() user: any) {
    return this.service.create(dto, user?.intId);
  }

  @Patch(':id')
  @Permissions('manifests.create')
  update(@Param('id') id: string, @Body() dto: UpdateManifestDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user?.intId);
  }

  @Delete(':id')
  @Permissions('manifests.delete')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
