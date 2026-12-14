import { PaginationFilter } from './pagination-filter';
import { Search } from './search';

export class SearchAreaMastersRequest implements PaginationFilter {
  pageNumber: number;
  pageSize: number;
  orderBy: string[];
  advancedSearch: Search = null;
  keyword: string;

  constructor(pageNumber: number, pageSize: number, orderBy?: string[]) {
    this.pageNumber = pageNumber;
    this.pageSize = pageSize;
    if (orderBy) {
      this.orderBy = orderBy;
    }
  }
}
