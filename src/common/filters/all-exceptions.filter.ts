import {
    ExceptionFilter,
    Catch,
    ArgumentsHost,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import { IAPIResponse } from '../interfaces/api-response.interface';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse();
        // const request = ctx.getRequest(); // Could log request info

        const status =
            exception instanceof HttpException
                ? exception.getStatus()
                : HttpStatus.INTERNAL_SERVER_ERROR;

        const message =
            exception instanceof HttpException
                ? exception.getResponse()
                : 'Internal server error';

        // Normalize message if it's an object from NestJS (e.g. DTO validation errors)
        let finalMessage = typeof message === 'string' ? message : (message as any).message || JSON.stringify(message);
        if (Array.isArray(finalMessage)) {
            finalMessage = finalMessage.join(', ');
        }

        if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
            this.logger.error(exception);
        }

        const responseBody: IAPIResponse<null> = {
            status: false,
            status_code: status,
            message: finalMessage,
            data: null,
        };

        response.status(status).json(responseBody);
    }
}
