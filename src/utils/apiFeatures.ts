import { regexFields, excludedFields } from './utilVars';

export class APIFeatures {
  public query: any;
  public queryString: any;
  constructor(query: any, queryString: any) {
    this.query = query;
    this.queryString = queryString;
  }

  filter(type?: 'aggregate' | 'find') {
    const queryObj = { ...this.queryString };

    excludedFields.forEach((el) => delete queryObj[el]);

    let queryStr = JSON.stringify(queryObj);
    queryStr = queryStr.replace(/\b(gte|gt|lte|lt)\b/g, (match) => `$${match}`);

    const filter = JSON.parse(queryStr);

    for (const key in filter) {
      if (regexFields.includes(key)) {
        filter[key] = new RegExp(filter[key], 'i');
      }
    }

    console.log({ filter });

    if (type && type === 'aggregate') {
      this.query = this.query.match(filter);
    } else {
      this.query = this.query.find(filter);
    }

    return this;
  }

  sort() {
    if (this.queryString.sort) {
      const sortBy = this.queryString.sort.split(',').join(' ');
      this.query = this.query.sort(sortBy);
    } else {
      this.query = this.query.sort('-_id');
    }

    return this;
  }

  search() {
    if (this.queryString.searchField) {
      const searchField = this.queryString.searchField;
      const searchInput = this.queryString.search;
      const reguex: string = this.queryString.reguex || 'yes';
      const date: string = this.queryString.date || 'false';

      if (this.queryString.search && date !== 'false') {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setHours(23, 59, 59, 999);

        this.query = this.query.find({
          [searchField]: searchInput,
          publishedDate: {
            $gte: start,
            $lt: end,
          },
        });
      } else if (this.queryString.search && reguex === 'yes') {
        this.query = this.query.find({
          [searchField]: new RegExp(searchInput, 'i'),
        });
      } else if (this.queryString.search && reguex === 'no') {
        this.query = this.query.find({
          [searchField]: searchInput,
        });
      } else if (this.queryString.exists) {
        const exists = this.queryString.exists ? true : false;

        if (exists) {
          this.query = this.query.find({ [searchField]: { $exists: exists } });
        } else {
          this.query = this.query.find({
            [searchField]: { $size: 0 },
          });
        }
      } else if (this.queryString.includes) {
        const includesArr = this.queryString.includes;
        console.log({ includesArr });

        this.query = this.query.find({ [searchField]: { $in: includesArr } });
      }
    } else if (this.queryString.date) {
      const date = this.queryString.date;
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);

      this.query = this.query.find({
        publishedDate: {
          $gte: start,
          $lt: end,
        },
      });
    }

    return this;
  }

  limitFields() {
    if (this.queryString.fields) {
      const fields = this.queryString.fields.split(',').join(' ');
      this.query = this.query.select(fields);
    } else {
      this.query = this.query.select('-__v');
    }

    return this;
  }

  paginate() {
    const page = this.queryString.page * 1;
    const limit = this.queryString.limit * 1;

    if (page && limit) {
      const skip = (page - 1) * limit * 1;
      this.query = this.query.skip(skip).limit(limit);
    }

    return this;
  }
}
