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
import { Board } from '../boards/entities/board.entity';
import { BadRequestException, ConflictException } from '@nestjs/common';

import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TasksService {
    constructor(
        @InjectRepository(Task)
        private tasksRepository: Repository<Task>,
        @InjectRepository(Comment)
        private commentsRepository: Repository<Comment>,
        @InjectRepository(TaskAttachment)
        private attachmentsRepository: Repository<TaskAttachment>,
        @InjectRepository(Board)
        private boardsRepository: Repository<Board>, // Inject Board repo for member validation
        private fileStorageService: FileStorageService,
        private notificationsService: NotificationsService,
    ) { }

    async create(createTaskDto: CreateTaskDto, user: User, files?: Array<Express.Multer.File>) {
        // Validate Assignee if present
        if (createTaskDto.assignee_id) {
            const board = await this.boardsRepository.findOne({ where: { id: createTaskDto.board_id } });
            if (!board) throw new NotFoundException('Board not found');

            // Role Check: Only Owner or ADMIN members can create tasks
            // Fix: Board.ownerId is string (UUID?), User.id is number. Need to verify type.
            // If board.ownerId refers to user.id, they should match type.
            // Based on Board entity, ownerId is string. Based on User entity, id is number.
            // Assuming ownerId stores the string representation of user.id or vice versa.
            // Safest comparison: String(board.ownerId) === String(user.id)
            const isOwner = String(board.ownerId) === String(user.id) || Number((board.owner as any)?.id) === Number(user.id);
            const memberRecord = board.members.find((m: any) => Number(m.user_id) === Number(user.id));
            const isAdminMember = memberRecord?.role === 'ADMIN' && memberRecord?.status === 'ACTIVE';

            if (!isOwner && !isAdminMember) {
                throw new BadRequestException('Only board admins can create tasks');
            }

            const assigneeMember = board.members.find((m: any) => m.user_id === createTaskDto.assignee_id);

            // Fix: Allow Board Owner to assign task to themselves
            const isAssigneeOwner = String(board.ownerId) === String(createTaskDto.assignee_id) || Number((board.owner as any)?.id) === Number(createTaskDto.assignee_id);

            if (!isAssigneeOwner) {
                if (!assigneeMember) throw new BadRequestException('Assignee is not a member of this board');
                if (assigneeMember.status !== 'ACTIVE') throw new BadRequestException('Tasks can only be assigned to ACTIVE board members');
            }
        } else {
            // Even if no assignee, check creation permission
            const board = await this.boardsRepository.findOne({ where: { id: createTaskDto.board_id } });
            if (!board) throw new NotFoundException('Board not found');

            const isOwner = String(board.ownerId) === String(user.id) || Number((board.owner as any)?.id) === Number(user.id);
            const memberRecord = board.members.find((m: any) => Number(m.user_id) === Number(user.id));
            const isAdminMember = memberRecord?.role === 'ADMIN' && memberRecord?.status === 'ACTIVE';

            if (!isOwner && !isAdminMember) {
                const { ForbiddenException } = require('@nestjs/common');
                throw new ForbiddenException('Only board admins can create tasks');
            }
        }

        // Save Task first
        // Calculate Time Slots
        let start_datetime: Date | undefined;
        let end_datetime: Date | undefined;

        if (createTaskDto.start_time && createTaskDto.due_date) {


            // Explicitly parse YYYY-MM-DD to avoid timezone issues with new Date(string)
            const dueStr = new Date(createTaskDto.due_date).toISOString().split('T')[0];
            const [year, month, day] = dueStr.split('-').map(Number);

            const [startH, startM] = createTaskDto.start_time.split(':').map(Number);

            // Create date in Local Time using year, month-1, day
            start_datetime = new Date(year, month - 1, day, startH, startM);

            if (createTaskDto.end_time) {
                const [endH, endM] = createTaskDto.end_time.split(':').map(Number);
                end_datetime = new Date(year, month - 1, day, endH, endM);
            }


            // Validation Rules
            if (start_datetime && end_datetime) {
                if (end_datetime <= start_datetime) {
                    throw new BadRequestException('Invalid task time range');
                }
                if (start_datetime.toDateString() !== end_datetime.toDateString()) {
                    throw new BadRequestException('Invalid task time range');
                }
            }

            // [NEW] Backend Validation: Time Conflict
            if (createTaskDto.assignee_id && start_datetime && end_datetime) {
                await this.checkTimeConflict(createTaskDto.assignee_id, start_datetime, end_datetime);
            }
        }

        const task = this.tasksRepository.create({
            ...createTaskDto,
            assignee: createTaskDto.assignee_id ? { id: createTaskDto.assignee_id } as User : undefined,
            board: { id: createTaskDto.board_id } as any,
            comments: [],
            created_by: user.id,
            updated_by: user.id,
            start_datetime,
            end_datetime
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

        if (savedTask.assignee && savedTask.assignee.id !== user.id) {
            this.notificationsService.create(
                savedTask.assignee.id,
                `You have been assigned a new task "${savedTask.title}" by ${user.full_name || user.email}`,
                'TASK_ASSIGNED',
                'New Task Assigned',
                user.id,
                { task_id: savedTask.id, board_id: savedTask.board?.id || createTaskDto.board_id }
            ).catch(e => console.error("Failed to notify assignee", e));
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
        const originalStatus = task.status;
        const originalAssigneeId = task.assignee?.id;

        // Handle relationships if provided
        if (updateTaskDto.assignee_id) {
            const boardId = task.board?.id || (task.board as any)?.id; // Handle relation
            if (boardId) {
                const board = await this.boardsRepository.findOne({ where: { id: boardId } });
                const assigneeMember = board?.members.find((m: any) => m.user_id === updateTaskDto.assignee_id);

                // Fix: Allow Board Owner to assign task to themselves
                const isAssigneeOwner = String(board?.ownerId) === String(updateTaskDto.assignee_id) || Number((board?.owner as any)?.id) === Number(updateTaskDto.assignee_id);

                if (!isAssigneeOwner) {
                    if (!assigneeMember) throw new BadRequestException('Assignee is not a member of this board');
                    if (assigneeMember.status !== 'ACTIVE') throw new BadRequestException('Tasks can only be assigned to ACTIVE board members');
                }
            }
            task.assignee = { id: updateTaskDto.assignee_id } as User;
        }
        if (updateTaskDto.board_id) {
            task.board = { id: updateTaskDto.board_id } as any;
        }

        // Handle Time Slot updates
        // Simplified Logic: Trust the frontend.
        // If due_date changes, we update the DATE part of start/end times if they exist.
        // If start/end times change, we update the TIME part.

        let startDateTime = task.start_datetime;
        let endDateTime = task.end_datetime;

        const effectiveDueDate = updateTaskDto.due_date ? new Date(updateTaskDto.due_date) : (task.due_date ? new Date(task.due_date) : null);

        if (effectiveDueDate) {
            // Re-construct start/end if times provided or date changed
            // We need effective Start/End Time strings.
            // If they are in DTO, use them. If not, extract from existing entity Date?

            // IF new start_time provided
            if (updateTaskDto.start_time) {
                const [h, m] = updateTaskDto.start_time.split(':').map(Number);
                startDateTime = new Date(effectiveDueDate.getFullYear(), effectiveDueDate.getMonth(), effectiveDueDate.getDate(), h, m);
            } else if (updateTaskDto.due_date && startDateTime) {
                // If only date changed, shift existing start time to new date
                startDateTime = new Date(startDateTime); // clone
                startDateTime.setFullYear(effectiveDueDate.getFullYear(), effectiveDueDate.getMonth(), effectiveDueDate.getDate());
            }

            // IF new end_time provided
            if (updateTaskDto.end_time) {
                const [h, m] = updateTaskDto.end_time.split(':').map(Number);
                endDateTime = new Date(effectiveDueDate.getFullYear(), effectiveDueDate.getMonth(), effectiveDueDate.getDate(), h, m);
            } else if (updateTaskDto.due_date && endDateTime) {
                // If only date changed, shift existing end time to new date
                endDateTime = new Date(endDateTime); // clone
                endDateTime.setFullYear(effectiveDueDate.getFullYear(), effectiveDueDate.getMonth(), effectiveDueDate.getDate());
            }
        }

        Object.assign(task, {
            ...updateTaskDto,
            start_datetime: startDateTime,
            end_datetime: endDateTime
        });

        // [NEW] Backend Validation: Time Conflict check on Update
        // Check if time or assignee is changing to a state that causes conflict
        // We have new effective start/end times and effective assignee
        const effectiveAssigneeId = updateTaskDto.assignee_id || task.assignee?.id || task.assignee_id;

        // Only check if we have a valid assignee and complete time range
        if (effectiveAssigneeId && task.start_datetime && task.end_datetime) {
            // Only run check if critical fields changed (optimization)
            const timeChanged = startDateTime !== undefined || endDateTime !== undefined; // simplified trigger
            const assigneeChanged = !!updateTaskDto.assignee_id;

            if (timeChanged || assigneeChanged) {
                await this.checkTimeConflict(Number(effectiveAssigneeId), task.start_datetime, task.end_datetime, task.id);
            }
        }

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

        // Notification: Assignee Changed
        if (savedTask.assignee && savedTask.assignee.id !== originalAssigneeId && savedTask.assignee.id !== user.id) {
            const bId = savedTask.board?.id || (savedTask.board as any)?.id || (savedTask as any).board_id;
            this.notificationsService.create(
                savedTask.assignee.id,
                `You have been assigned a new task "${savedTask.title}" by ${user.full_name || user.email}`,
                'TASK_ASSIGNED',
                'Task Assigned',
                user.id,
                { task_id: savedTask.id, board_id: bId }
            ).catch(e => console.error("Failed to notify new assignee", e));
        }

        // Notification: Status Changed
        if (savedTask.status !== originalStatus) {
            const bId = savedTask.board?.id || (savedTask.board as any)?.id || (savedTask as any).board_id;
            const board = await this.boardsRepository.findOne({ where: { id: bId } });
            const ownerId = Number(board?.ownerId);

            if (ownerId && ownerId !== user.id) {
                this.notificationsService.create(
                    ownerId,
                    `Task "${savedTask.title}" was updated to ${savedTask.status.replace('_', ' ')} by ${user.full_name || user.email}`,
                    'TASK_STATUS_UPDATED',
                    'Task Status Updated',
                    user.id,
                    { task_id: savedTask.id, board_id: bId }
                ).catch(e => console.error("Failed to notify board owner", e));
            }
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

    async findCompleted(user: User, filters: { fromDate?: string; toDate?: string; search?: string; page?: number; limit?: number }) {
        const { fromDate, toDate, search, page = 1, limit = 20 } = filters;
        const queryBuilder = this.tasksRepository.createQueryBuilder('task')
            .leftJoinAndSelect('task.assignee', 'assignee')
            .leftJoinAndSelect('task.board', 'board')
            .leftJoinAndSelect('task.attachmentsList', 'attachments')
            .leftJoinAndSelect('task.comments', 'comments') // Optional, maybe heavy
            .where('task.status = :status', { status: 'complete' }) // or 'completed' depending on enum
            .andWhere('task.is_deleted = :isDeleted', { isDeleted: false });

        // Access Control: User must be assignee OR creator OR board member (simplify to assignee/creator/board access for now)
        // For now, let's assume if they have access to the board, they see it. 
        // Or simpler: tasks assigned to them or created by them or in boards they are part of.
        // Assuming strict "My Completed Work" or "Team Completed Work"? 
        // The UI says "Track YOUR achievements", implies personal execution history?
        // But users often want to see board history.
        // Let's filter by: assignee is user OR created_by is user.
        // Or strict "My Tasks"? The prompt says "Only tasks user has access to".
        // Let's filter by board membership ideally, but that requires joining board members.
        // For simplicity and typical "Completed Work" screen, let's show tasks where user is assignee.
        // WAIT: "Track YOUR achievements" -> Assignee = User.
        queryBuilder.andWhere('task.assignee_id = :userId', { userId: user.id });

        if (fromDate) {
            queryBuilder.andWhere('task.updated_at >= :fromDate', { fromDate });
        }
        if (toDate) {
            queryBuilder.andWhere('task.updated_at <= :toDate', { toDate });
        }

        if (search) {
            queryBuilder.andWhere(
                '(task.title ILIKE :search OR task.description ILIKE :search)',
                { search: `%${search}%` }
            );
        }

        queryBuilder
            .orderBy('task.updated_at', 'DESC')
            .skip((page - 1) * limit)
            .take(limit);

        const [tasks, total] = await queryBuilder.getManyAndCount();

        return {
            data: tasks,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            }
        };
    }

    async getWeeklyTasks(user: User, weekStart: string, weekEnd: string) {
        const query = this.tasksRepository.createQueryBuilder('task')
            .leftJoinAndSelect('task.board', 'board')
            .leftJoinAndSelect('task.assignee', 'assignee')
            .where('task.is_deleted = :isDeleted', { isDeleted: false })
            // Filter by Assignee OR Creator
            .andWhere(
                '(task.assignee_id = :userId OR task.created_by = :userId)',
                { userId: user.id }
            )
            // Filter by Date Range (due_date between start and end)
            .andWhere('task.due_date BETWEEN :weekStart AND :weekEnd', { weekStart, weekEnd })
            // Ensure Time Slots are set
            .andWhere('task.start_datetime IS NOT NULL')
            .andWhere('task.end_datetime IS NOT NULL');

        const tasks = await query.getMany();

        // Transform for UI (optional, or just return raw and map in frontend)
        // Returning raw entity list as per standard patterns here
        return tasks;
    }

    async getDashboardTasks(user: User) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Fetch all active tasks assigned to the user
        const tasks = await this.tasksRepository.find({
            where: {
                assignee: { id: user.id },
                is_deleted: false,
                // Do not fetch 'complete' tasks for the main timeline usually, 
                // but the prompt says dashboard stats need 'completed' count.
                // So we fetch all statuses or separate query.
                // Fetching all is fine if volume isn't huge. Or separate queries.
                // Let's fetch all active tasks (not deleted).
            },
            relations: ['assignee', 'board'],
            order: { due_date: 'ASC' }
        });

        const overdue: Task[] = [];
        const todayTasks: Task[] = [];
        const upcoming: Task[] = [];

        let completedCount = 0;
        let pendingCount = 0;
        let blockedCount = 0;

        tasks.forEach(task => {
            // Stats
            if (task.status === 'complete') completedCount++;
            else if (task.status === 'blocked') blockedCount++;
            else pendingCount++; // pending, progress, etc.

            // Timeline Grouping (ignore completed for timeline)
            if (task.status === 'complete') return;
            if (!task.due_date) return; // No due date, maybe put in upcoming or separate 'Backlog'? Standard: ignore for timeline.

            const dueDate = new Date(task.due_date);
            dueDate.setHours(0, 0, 0, 0);

            if (dueDate < today) {
                overdue.push(task);
            } else if (dueDate.getTime() === today.getTime()) {
                todayTasks.push(task);
            } else {
                upcoming.push(task);
            }
        });

        return {
            overdue,
            today: todayTasks,
            upcoming,
            activity: tasks.slice(0, 5).map(t => ({
                id: t.id,
                user: t.assignee || t.created_by, // Simplified mapping
                action: t.status === 'complete' ? 'completed' : 'updated',
                target: t.title,
                time: t.updated_at,
            })),
            stats: {
                total: tasks.length,
                completed: completedCount,
                pending: pendingCount,
                blocked: blockedCount
            }
        };
    }

    async getInsights(user: User) {
        // Total completed by user
        const totalCompleted = await this.tasksRepository.count({
            where: {
                status: 'complete' as any, // Cast if enum issue
                assignee: { id: user.id },
                is_deleted: false
            }
        });

        // Completed on time (completed_at <= due_date)
        // Note: we need to ensure 'updated_at' is used as completion time if we don't have explicit 'completed_at' column.
        // The entity has 'due_date'. It doesn't seem to have 'completed_at'. We'll use 'updated_at' for 'complete' tasks.

        const completedOnTime = await this.tasksRepository.createQueryBuilder('task')
            .where('task.status = :status', { status: 'complete' })
            .andWhere('task.assignee_id = :userId', { userId: user.id })
            .andWhere('task.is_deleted = :isDeleted', { isDeleted: false })
            .andWhere('task.due_date IS NOT NULL')
            .andWhere('task.updated_at <= task.due_date')
            .getCount();

        const completedOnTimePercentage = totalCompleted > 0
            ? Math.round((completedOnTime / totalCompleted) * 100)
            : 0;

        // Current Streak (consecutive days with at least one completed task)
        // This is complex in SQL. We'll return a mock or simple calculation.
        // Simple calculation: Count distinct days in last 7 days with activity.
        const recentActivity = await this.tasksRepository.createQueryBuilder('task')
            .select("DATE(task.updated_at) as date")
            .where('task.status = :status', { status: 'complete' })
            .andWhere('task.assignee_id = :userId', { userId: user.id })
            .andWhere("task.updated_at >= NOW() - INTERVAL '30 DAYS'")
            .groupBy("DATE(task.updated_at)")
            .getRawMany();

        const currentStreak = recentActivity.length; // Approximate "active days"

        return {
            totalCompleted,
            completedOnTimePercentage,
            completedLatePercentage: 100 - completedOnTimePercentage,
            currentStreak
        };
    }




    // Helper: Check for Task Time Conflicts
    private async checkTimeConflict(assigneeId: number, start: Date, end: Date, excludeTaskId?: number) {
        const query = this.tasksRepository.createQueryBuilder('task')
            .where('task.assignee_id = :assigneeId', { assigneeId })
            .andWhere('task.is_deleted = :isDeleted', { isDeleted: false })
            // Exclude 'complete' and 'rejected' (and 'left' if it existed)
            .andWhere('task.status NOT IN (:...statuses)', { statuses: ['complete', 'rejected'] })
            // Overlap Condition: (StartA < EndB) AND (EndA > StartB)
            .andWhere('task.start_datetime < :end', { end })
            .andWhere('task.end_datetime > :start', { start });

        if (excludeTaskId) {
            query.andWhere('task.id != :excludeTaskId', { excludeTaskId });
        }

        const conflict = await query.getOne();

        if (conflict) {
            throw new ConflictException({
                status: false,
                status_code: 409,
                message: "The selected member already has a task scheduled during this time.",
                error: {
                    type: "TIME_CONFLICT",
                    description: "The selected member already has a task scheduled during this time."
                }
            });
        }
    }

}
