import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class NotificationsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['read', 'unread']) status?: 'read' | 'unread';
}
