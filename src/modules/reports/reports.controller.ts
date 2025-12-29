import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ReportsService } from './reports.service';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '../users/entities/user.entity';

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) { }

    @Get('summary')
    @ApiOperation({ summary: 'Get KPI metrics and trends' })
    getSummary(
        @GetUser() user: User,
        @Query('boardId') boardId: string,
        @Query('fromDate') fromDate?: string,
        @Query('toDate') toDate?: string,
    ) {
        return this.reportsService.getSummary(user, boardId, fromDate, toDate);
    }

    @Get('weekly-completion')
    @ApiOperation({ summary: 'Get weekly task completion vs pending trends' })
    getWeeklyCompletion(
        @GetUser() user: User,
        @Query('boardId') boardId: string,
    ) {
        return this.reportsService.getWeeklyCompletion(user, boardId);
    }

    @Get('status-distribution')
    @ApiOperation({ summary: 'Get task count by status' })
    getStatusDistribution(
        @GetUser() user: User,
        @Query('boardId') boardId: string,
    ) {
        return this.reportsService.getStatusDistribution(user, boardId);
    }
}
