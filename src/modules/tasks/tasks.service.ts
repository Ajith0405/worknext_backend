import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateTaskDto } from './dto/create-task.dto';

import { CreateCommentDto } from './dto/create-comment.dto';
import { Task } from './entities/task.entity';
import { Comment } from './entities/comment.entity';
import { User } from '../users/entities/user.entity';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
    constructor(
        @InjectRepository(Task)
        private tasksRepository: Repository<Task>,
        @InjectRepository(Comment)
        private commentsRepository: Repository<Comment>,
    ) { }

    async create(createTaskDto: CreateTaskDto, user: User, file?: Express.Multer.File) {
        const attachments = createTaskDto.attachments || [];
        if (file) {
            attachments.push(file.filename);
        }

        const task = this.tasksRepository.create({
            ...createTaskDto,
            assignee: createTaskDto.assignee_id ? { id: createTaskDto.assignee_id } as User : undefined,
            board: { id: createTaskDto.board_id } as any,
            attachments,
            comments: [],
        });
        return this.tasksRepository.save(task);
    }

    async findAll(boardId: string) {
        return this.tasksRepository.find({
            where: { board: { id: boardId } },
            relations: ['assignee', 'comments', 'comments.user'],
            order: { created_at: 'DESC' },
        });
    }

    async findOne(id: number) {
        const task = await this.tasksRepository.findOne({
            where: { id },
            relations: ['assignee', 'comments', 'comments.user'],
        });

        if (!task) {
            throw new NotFoundException(`Task with ID ${id} not found`);
        }
        return task;
    }

    async update(id: number, updateTaskDto: UpdateTaskDto, file?: Express.Multer.File) {
        const task = await this.findOne(id);

        // Handle relationships if provided
        if (updateTaskDto.assignee_id) {
            task.assignee = { id: updateTaskDto.assignee_id } as User;
        }
        if (updateTaskDto.board_id) {
            task.board = { id: updateTaskDto.board_id } as any; // Cast as any to avoid full object need
        }

        // Handle file upload
        if (file) {
            const currentAttachments = task.attachments || [];
            // For now, let's just add it. If we wanted replace, we'd clear it.
            // But based on frontend "previewUrl" logic which takes existing[0], maybe we should prepend.
            task.attachments = [file.filename, ...currentAttachments];
            // If updateTaskDto has attachments (e.g. removing others), we might need to handle that.
            // But usually multipart update sends fields.
        } else if (updateTaskDto.attachments) {
            // If attachments explicitly passed (e.g. empty array to clear), use it.
            task.attachments = updateTaskDto.attachments;
        }

        Object.assign(task, updateTaskDto);
        // Ensure manual assignment of relationships didn't get overridden by Object.assign if they were undefined in DTO but handled above
        // Actually Object.assign will only copy enumerable own properties. If properties are undefined in DTO they might not be copied depending on how class-transformer works with PartialType, 
        // but here updateTaskDto comes from @Body. If it uses validation pipe, undefineds are skipped if skipMissingProperties is false? 
        // Actually ValidationPipe whitelist: true strips unknown. transform: true converts.
        // If a field is not in the request, it won't be in updateTaskDto.

        return this.tasksRepository.save(task);
    }

    async remove(id: number) {
        const task = await this.findOne(id);
        return this.tasksRepository.remove(task);
    }

    async addComment(taskId: number, createCommentDto: CreateCommentDto, user: User) {
        const task = await this.findOne(taskId);
        const comment = this.commentsRepository.create({
            ...createCommentDto,
            task,
            user,
        });
        return this.commentsRepository.save(comment);
    }
}
