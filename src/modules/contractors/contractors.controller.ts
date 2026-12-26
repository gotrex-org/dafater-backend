import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  ContractorDto, ContractorStatementQueryDto, ContractorTripDto, LoadableQueryDto, PayContractorDto,
  UpdateContractorDto, UpdateContractorTripDto,
} from './dto/contractors.dto';
import { ContractorsService } from './contractors.service';

@Controller('contractors')
export class ContractorsController {
  constructor(private service: ContractorsService) {}

  @Get()
  @Permissions('contractors', 'entry', 'treasury.settle')
  list() {
    return this.service.list();
  }

  @Post()
  @Permissions('contractors.edit')
  create(@Body() dto: ContractorDto) {
    return this.service.create(dto);
  }

  // قبل `:id` عشان «loadable» و«trips» و«payments» ماتتقريش كـ id.
  // فواتير الشراء اللي فيها كمية لسه ماتحمّلتش على نقلة.
  @Get('loadable')
  @Permissions('contractors.edit')
  loadable(@Query() q: LoadableQueryDto) {
    return this.service.loadable(q.search, q.from, q.to, q.excludeTrip);
  }

  @Patch('trips/:tripId')
  @Permissions('contractors.edit')
  updateTrip(@Param('tripId') tripId: string, @Body() dto: UpdateContractorTripDto) {
    return this.service.updateTrip(tripId, dto);
  }

  @Delete('trips/:tripId')
  @Permissions('contractors.edit')
  removeTrip(@Param('tripId') tripId: string) {
    return this.service.removeTrip(tripId);
  }

  @Delete('payments/:txId')
  @Permissions('contractors.pay')
  removePayment(@Param('txId') txId: string) {
    return this.service.removePayment(txId);
  }

  @Get(':id')
  @Permissions('contractors')
  statement(@Param('id') id: string, @Query() q: ContractorStatementQueryDto) {
    return this.service.statement(id, q);
  }

  @Patch(':id')
  @Permissions('contractors.edit')
  update(@Param('id') id: string, @Body() dto: UpdateContractorDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Permissions('contractors.edit')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Post(':id/trips')
  @Permissions('contractors.edit', 'entry', 'treasury.settle')
  addTrip(@Param('id') id: string, @Body() dto: ContractorTripDto, @CurrentUser() user: any) {
    return this.service.addTrip(id, dto, user?.intId);
  }

  @Post(':id/payments')
  @Permissions('contractors.pay')
  pay(@Param('id') id: string, @Body() dto: PayContractorDto, @CurrentUser() user: any) {
    return this.service.pay(id, dto, user?.intId);
  }
}
