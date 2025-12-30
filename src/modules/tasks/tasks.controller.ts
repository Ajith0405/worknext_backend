import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query, Req, UseInterceptors, UploadedFiles, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';

import { User } from '../users/entities/user.entity';

import { CreateCommentDto } from './dto/create-comment.dto';

import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateTaskDto } from './dto/update-task.dto';
import { GetUser } from '../auth/decorators/get-user.decorator';

@ApiTags('tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
    constructor(private readonly tasksService: TasksService) { }

    @Post()
    @ApiOperation({ summary: 'Create a new task' })
    @ApiConsumes('multipart/form-data')
    @UseInterceptors(FilesInterceptor('attachments'))
    create(@Body() createTaskDto: CreateTaskDto, @Req() req: any, @UploadedFiles() files: Array<Express.Multer.File>) {
        return this.tasksService.create(createTaskDto, req.user, files);
    }

    @Get()
    @ApiOperation({ summary: 'Get all tasks for a specific board' })
    findAll(@Query('boardId') boardId: string) {
        return this.tasksService.findAll(boardId);
    }

    @Get('dashboard')
    @ApiOperation({ summary: 'Get dashboard overview tasks and stats' })
    getDashboardTasks(@GetUser() user: User) {
        return this.tasksService.getDashboardTasks(user);
    }

    @Get('completed/insights')
    getInsights(@GetUser() user: User) {
        return this.tasksService.getInsights(user);
    }

    @Get('weekly')
    @ApiOperation({ summary: 'Get weekly tasks for the planner' })
    getWeeklyTasks(
        @GetUser() user: User,
        @Query('week_start') weekStart: string,
        @Query('week_end') weekEnd: string,
    ) {
        return this.tasksService.getWeeklyTasks(user, weekStart, weekEnd);
    }

    @Get('completed')
    findCompleted(
        @GetUser() user: User,
        @Query('fromDate') fromDate?: string,
        @Query('toDate') toDate?: string,
        @Query('search') search?: string,
        @Query('page', new DefaultValuePipe(1), ParseIntPipe) page?: number,
        @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
    ) {
        return this.tasksService.findCompleted(user, { fromDate, toDate, search, page, limit });
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a specific task by ID' })
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.tasksService.findOne(id);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a task' })
    @ApiConsumes('multipart/form-data')
    @UseInterceptors(FilesInterceptor('attachments'))
    update(@Param('id', ParseIntPipe) id: number, @Body() updateTaskDto: UpdateTaskDto, @Req() req: any, @UploadedFiles() files: Array<Express.Multer.File>) {
        return this.tasksService.update(id, updateTaskDto, req.user, files);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a task' })
    remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
        return this.tasksService.remove(id, req.user);
    }

    @Post(':id/comments')
    @ApiOperation({ summary: 'Add a comment to a task' })
    addComment(
        @Param('id', ParseIntPipe) id: number,
        @Body() createCommentDto: CreateCommentDto,
        @Req() req: any,
    ) {
        return this.tasksService.addComment(id, createCommentDto, req.user);
    }
}
