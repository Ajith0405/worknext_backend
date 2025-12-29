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
            created_by: user.id,
            updated_by: user.id,
        });
        return this.tasksRepository.save(task);
    }

    async findAll(boardId: string) {
        return this.tasksRepository.find({
            where: { board: { id: boardId }, is_deleted: false },
            relations: ['assignee', 'comments', 'comments.user'],
            order: { created_at: 'DESC' },
        });
    }

    async findOne(id: number) {
        const task = await this.tasksRepository.findOne({
            where: { id, is_deleted: false },
            relations: ['assignee', 'comments', 'comments.user'],
        });

        if (!task) {
            throw new NotFoundException(`Task with ID ${id} not found`);
        }
        return task;
    }

    async update(id: number, updateTaskDto: UpdateTaskDto, user: User, file?: Express.Multer.File) {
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
            task.attachments = [file.filename, ...currentAttachments];
        } else if (updateTaskDto.attachments) {
            task.attachments = updateTaskDto.attachments;
        }

        Object.assign(task, updateTaskDto);
        task.updated_by = user.id;

        return this.tasksRepository.save(task);
    }

    async remove(id: number, user: User) {
        const task = await this.findOne(id);
        task.is_deleted = true;
        task.deleted_by = user.id;
        task.deleted_at = new Date();
        return this.tasksRepository.save(task);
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
