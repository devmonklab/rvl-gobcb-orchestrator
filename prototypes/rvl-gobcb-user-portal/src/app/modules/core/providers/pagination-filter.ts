import { BaseFilter } from './base-filter';

export interface PaginationFilter extends BaseFilter {
  pageNumber: number;
  pageSize: number;
  orderBy: string[] | null;
}
