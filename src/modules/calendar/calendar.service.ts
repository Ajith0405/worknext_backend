import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere } from 'typeorm';
import { Task } from '../tasks/entities/task.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class CalendarService {
    constructor(
        @InjectRepository(Task)
        private readonly taskRepository: Repository<Task>,
    ) { }

    async getTasksInRange(user: User, startDate: string, endDate: string, boardId?: string) {
        const start = new Date(startDate);
        const end = new Date(endDate);

        const where: FindOptionsWhere<Task> = {
            due_date: Between(start, end),
            // Ensure deleted tasks are excluded (handled by TypeORM if soft delete is enabled, ensuring explicitly here)
            // is_deleted is handled by BaseEntity soft delete if configured, or we can check here.
        };

        if (boardId) {
            where.board_id = boardId;
        }

        // Implicitly filter by user's board access permissions if needed.
        // For now, assuming user has access to requested board or returning all if authorized.
        // TODO: Enforce board membership check if RBAC is strict per board.

        return this.taskRepository.find({
            where,
            relations: ['assignee', 'board'],
            select: {
                id: true,
                title: true,
                status: true,
                priority: true,
                due_date: true,
                description: true,
                board_id: true,
                board: {
                    id: true,
                    title: true
                },
                assignee: {
                    id: true,
                    full_name: true,
                    profile_image: true,
                    email: true
                }
            },
            order: {
                due_date: 'ASC'
            }
        });
    }
}
