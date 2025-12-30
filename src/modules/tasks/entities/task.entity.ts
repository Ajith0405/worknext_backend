import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    OneToMany,
    JoinColumn,
    Index
} from 'typeorm';
import { Board } from '../../boards/entities/board.entity';
import { User } from '../../users/entities/user.entity';
import { Comment } from './comment.entity';
import { BaseEntity } from '../../../common/entities/base.entity';
import { TaskAttachment } from './task-attachment.entity';

export enum TaskStatus {
    PENDING = 'pending',
    PROGRESS = 'progress',
    COMPLETE = 'complete',
    BLOCKED = 'blocked',
    REJECTED = 'rejected',
}

export enum TaskPriority {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high',
}

@Entity('tasks')
@Index(['board_id', 'due_date'])
@Index(['assignee_id', 'due_date'])
export class Task extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    title: string;

    @Column('text', { nullable: true })
    description: string;

    @Column({
        type: 'enum',
        enum: TaskStatus,
        default: TaskStatus.PENDING,
    })
    status: TaskStatus;

    @Column({
        type: 'enum',
        enum: TaskPriority,
        default: TaskPriority.MEDIUM,
    })
    priority: TaskPriority;

    @Column({ type: 'timestamp', nullable: true, name: 'due_date' })
    due_date: Date;

    @Column({ type: 'timestamp', nullable: true, name: 'start_datetime' })
    start_datetime: Date;

    @Column({ type: 'timestamp', nullable: true, name: 'end_datetime' })
    end_datetime: Date;

    @Column('simple-json', { nullable: true })
    attachments: string[];

    @OneToMany(() => TaskAttachment, (attachment) => attachment.task)
    attachmentsList: TaskAttachment[];

    // Relationships

    @ManyToOne(() => Board, (board) => board.id, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'board_id' })
    board: Board;

    @Column({ type: 'uuid' })
    board_id: string;

    @ManyToOne(() => User, (user) => user.id, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'assignee_id' })
    assignee: User;

    @Column({ nullable: true })
    assignee_id: number;

    @OneToMany(() => Comment, (comment) => comment.task)
    comments: Comment[];
}
