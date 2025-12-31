import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere, Brackets } from 'typeorm';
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

        const query = this.taskRepository.createQueryBuilder('task')
            .leftJoinAndSelect('task.assignee', 'assignee')
            .leftJoinAndSelect('task.board', 'board')
            // Removed invalid join

            .where('task.due_date BETWEEN :start AND :end', { start, end })
            // Ensure deleted tasks are excluded if not handled globally, usually handled by deletedAt check if using SoftDelete
            // Assuming is_deleted column exists from previous context
            // .andWhere('task.is_deleted = :isDeleted', { isDeleted: false }) 

            // Visibility Filter: Owner OR Assignee OR Active Board Member
            .andWhere(new Brackets((qb: any) => {
                qb.where('task.created_by = :userId', { userId: user.id })
                    .orWhere('task.assignee_id = :userId', { userId: user.id })
                    .orWhere('board.ownerId = :userId', { userId: user.id })
                    .orWhere("board.members ::jsonb @> :memberCriteria", {
                        memberCriteria: JSON.stringify([{ user_id: user.id, status: 'ACTIVE' }])
                    });
            }));

        if (boardId) {
            query.andWhere('task.board_id = :boardId', { boardId });
        }

        query.orderBy('task.due_date', 'ASC')
            .select([
                'task.id',
                'task.title',
                'task.status',
                'task.priority',
                'task.due_date',
                'task.description',
                'task.board_id',
                'board.id',
                'board.title',
                'assignee.id',
                'assignee.full_name', // standard column might be full_name or first_name/last_name? 
                // Original select had full_name, checking entity if needed. 
                // Previous find had: assignee: { full_name: true }
                'assignee.profile_image',
                'assignee.email'
            ]);

        return query.getMany();
    }
}
