import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query, Req, UseInterceptors, UploadedFiles } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';

import { CreateCommentDto } from './dto/create-comment.dto';

import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateTaskDto } from './dto/update-task.dto';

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

    @Get(':id')
    @ApiOperation({ summary: 'Get a specific task by ID' })
    findOne(@Param('id') id: string) {
        return this.tasksService.findOne(+id);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a task' })
    @ApiConsumes('multipart/form-data')
    @UseInterceptors(FilesInterceptor('attachments'))
    update(@Param('id') id: string, @Body() updateTaskDto: UpdateTaskDto, @Req() req: any, @UploadedFiles() files: Array<Express.Multer.File>) {
        return this.tasksService.update(+id, updateTaskDto, req.user, files);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a task' })
    remove(@Param('id') id: string, @Req() req: any) {
        return this.tasksService.remove(+id, req.user);
    }

    @Post(':id/comments')
    @ApiOperation({ summary: 'Add a comment to a task' })
    addComment(
        @Param('id') id: string,
        @Body() createCommentDto: CreateCommentDto,
        @Req() req: any,
    ) {
        return this.tasksService.addComment(+id, createCommentDto, req.user);
    }
}
