import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateClosingDto } from './dto/treasury-closings.dto';
import { TreasuryClosingsService } from './treasury-closings.service';

@Controller('treasury-closings')
export class TreasuryClosingsController {
  constructor(private service: TreasuryClosingsService) {}

  @Get('status')
  status(@CurrentUser() user: any) { return this.service.status(user); }

  @Get()
  history(@Query() q: PaginationQueryDto, @CurrentUser() user: any) { return this.service.history(user, q); }

  @Post()
  close(@Body() dto: CreateClosingDto, @CurrentUser() user: any) { return this.service.close(user, dto); }
}
