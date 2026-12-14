import { Search } from './search';

export interface BaseFilter {
  advancedSearch: Search | null;
  keyword: string | null;
}
