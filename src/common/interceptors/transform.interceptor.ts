import {
    Injectable,
    NestInterceptor,
    ExecutionContext,
    CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { IAPIResponse } from '../interfaces/api-response.interface';

@Injectable()
export class TransformInterceptor<T>
    implements NestInterceptor<T, IAPIResponse<T>> {
    intercept(
        context: ExecutionContext,
        next: CallHandler,
    ): Observable<IAPIResponse<T>> {
        return next.handle().pipe(
            map((data) => ({
                status: true,
                status_code: context.switchToHttp().getResponse().statusCode,
                message: 'Success',
                data: data,
            })),
        );
    }
}
