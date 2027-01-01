import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
export declare class NotificationsQueryDto extends PaginationQueryDto {
    status?: 'read' | 'unread';
}
