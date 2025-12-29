import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateTaskDto } from './dto/create-task.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { Task } from './entities/task.entity';
import { Comment } from './entities/comment.entity';
import { TaskAttachment } from './entities/task-attachment.entity';
import { User } from '../users/entities/user.entity';
import { UpdateTaskDto } from './dto/update-task.dto';
import { FileStorageService } from '../files/file-storage.service';

@Injectable()
export class TasksService {
    constructor(
        @InjectRepository(Task)
        private tasksRepository: Repository<Task>,
        @InjectRepository(Comment)
        private commentsRepository: Repository<Comment>,
        @InjectRepository(TaskAttachment)
        private attachmentsRepository: Repository<TaskAttachment>,
        private fileStorageService: FileStorageService,
    ) { }

    async create(createTaskDto: CreateTaskDto, user: User, files?: Array<Express.Multer.File>) {
        // Save Task first
        const task = this.tasksRepository.create({
            ...createTaskDto,
            assignee: createTaskDto.assignee_id ? { id: createTaskDto.assignee_id } as User : undefined,
            board: { id: createTaskDto.board_id } as any,
            comments: [],
            created_by: user.id,
            updated_by: user.id,
        });

        const savedTask = await this.tasksRepository.save(task);

        // Handle Attachments
        if (files && files.length > 0) {
            const attachmentEntities: TaskAttachment[] = [];
            for (const file of files) {
                const storedFile = await this.fileStorageService.saveFile(file);

                const attachment = this.attachmentsRepository.create({
                    task: savedTask,
                    task_id: savedTask.id,
                    original_name: storedFile.originalName,
                    stored_name: storedFile.storedName,
                    mime_type: storedFile.mimeType,
                    file_extension: storedFile.extension,
                    file_size: storedFile.size,
                    storage_path: storedFile.storagePath,
                    uploaded_by: user,
                });
                attachmentEntities.push(attachment);
            }
            await this.attachmentsRepository.save(attachmentEntities);

            // Update simple-json for backward compatibility or simple retrieval
            const attachmentNames = attachmentEntities.map(a => a.original_name);
            await this.tasksRepository.update(savedTask.id, { attachments: attachmentNames });
        }

        return this.findOne(savedTask.id);
    }

    async findAll(boardId: string) {
        return this.tasksRepository.find({
            where: { board: { id: boardId }, is_deleted: false },
            relations: ['assignee', 'comments', 'comments.user', 'attachmentsList'],
            order: { created_at: 'DESC' },
        });
    }

    async findOne(id: number) {
        const task = await this.tasksRepository.findOne({
            where: { id, is_deleted: false },
            relations: ['assignee', 'comments', 'comments.user', 'attachmentsList'],
        });

        if (!task) {
            throw new NotFoundException(`Task with ID ${id} not found`);
        }
        return task;
    }

    async update(id: number, updateTaskDto: UpdateTaskDto, user: User, files?: Array<Express.Multer.File>) {
        const task = await this.findOne(id);

        // Handle relationships if provided
        if (updateTaskDto.assignee_id) {
            task.assignee = { id: updateTaskDto.assignee_id } as User;
        }
        if (updateTaskDto.board_id) {
            task.board = { id: updateTaskDto.board_id } as any;
        }

        Object.assign(task, updateTaskDto);
        task.updated_by = user.id;

        const savedTask = await this.tasksRepository.save(task);

        // Handle new files
        if (files && files.length > 0) {
            const attachmentEntities: TaskAttachment[] = [];
            for (const file of files) {
                const storedFile = await this.fileStorageService.saveFile(file);

                const attachment = this.attachmentsRepository.create({
                    task: savedTask,
                    task_id: savedTask.id,
                    original_name: storedFile.originalName,
                    stored_name: storedFile.storedName,
                    mime_type: storedFile.mimeType,
                    file_extension: storedFile.extension,
                    file_size: storedFile.size,
                    storage_path: storedFile.storagePath,
                    uploaded_by: user,
                });
                attachmentEntities.push(attachment);
            }
            await this.attachmentsRepository.save(attachmentEntities);

            // Update simple-json - append (could be optimized)
            // Combine existing list (from loaded task) and new entities
            const existingAttachments = task.attachmentsList || [];
            const allAttachments = [...existingAttachments, ...attachmentEntities];
            const attachmentNames = allAttachments.map(a => a.original_name);

            await this.tasksRepository.update(savedTask.id, { attachments: attachmentNames });
        }

        return this.findOne(savedTask.id);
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
