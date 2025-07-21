import {
  PipeTransform,
  Injectable,
  BadRequestException,
  ArgumentMetadata,
} from '@nestjs/common';

@Injectable()
export class RequireParamsPipe implements PipeTransform {
  constructor(private requiredParams: string[]) {}

  transform(value: any, metadata: ArgumentMetadata) {
    for (const param of this.requiredParams) {
      if (
        value[param] === undefined ||
        value[param] === null ||
        value[param] === ''
      ) {
        throw new BadRequestException(`${param} is required`);
      }
    }

    return value;
  }
}
