import { excludedFields, regexFields } from './utilVars';

export const getFilters = (query: any) => {
  const tempQuery = JSON.parse(JSON.stringify(query));
  const filters = {};

  for (const key in tempQuery) {
    if (!excludedFields.includes(key)) {
      if (regexFields.includes(key)) {
        filters[key] = new RegExp(filters[key], 'i');
      } else {
        filters[key] = tempQuery[key];
      }
    }
  }

  return filters;
};
