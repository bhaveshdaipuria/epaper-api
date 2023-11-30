import { excludedFields2, regexFields } from './utilVars';

export const getFilters = (query: any) => {
  const tempQuery = JSON.parse(JSON.stringify(query));
  const filters = {};

  for (const key in tempQuery) {
    if (!excludedFields2.includes(key)) {
      if (regexFields.includes(key)) {
        filters[key] = new RegExp(tempQuery[key], 'i');
      } else if (/date/i.test(key)) {
        const start = new Date(tempQuery[key]);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(tempQuery[key]);
        end.setUTCHours(23, 59, 59, 999);
        filters[key === 'date' ? 'publishedDate' : key] = {
          $gte: start,
          $lte: end,
        };
      } else {
        filters[key] = tempQuery[key];
      }
    }
  }

  return filters;
};
