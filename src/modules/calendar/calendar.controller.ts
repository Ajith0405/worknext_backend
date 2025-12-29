import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '../users/entities/user.entity';

@Controller('calendar')
@UseGuards(JwtAuthGuard)
export class CalendarController {
    constructor(private readonly calendarService: CalendarService) { }

    @Get('tasks')
    async getTasks(
        @GetUser() user: User,
        @Query('startDate') startDate: string,
        @Query('endDate') endDate: string,
        @Query('boardId') boardId?: string,
    ) {
        const tasks = await this.calendarService.getTasksInRange(user, startDate, endDate, boardId);
        return {
            status: true,
            message: 'Calendar tasks fetched successfully',
            data: tasks
        };
    }
}
