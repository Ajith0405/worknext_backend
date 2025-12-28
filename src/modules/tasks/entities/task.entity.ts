import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    ManyToOne,
    OneToMany,
    JoinColumn
} from 'typeorm';
import { Board } from '../../boards/entities/board.entity';
import { User } from '../../users/entities/user.entity';
import { Comment } from './comment.entity';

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
export class Task {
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

    @Column('simple-json', { nullable: true })
    attachments: string[];

    @CreateDateColumn({ name: 'created_at' })
    created_at: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updated_at: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deleted_at: Date;

    // Relationships

    @ManyToOne(() => Board, (board) => board.id, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'board_id' })
    board: Board;

    @Column({ type: 'uuid' }) // Explicitly set type to uuid
    board_id: string;

    @ManyToOne(() => User, (user) => user.id, { onDelete: 'SET NULL' })
    @JoinColumn({ name: 'assignee_id' })
    assignee: User;

    @Column({ nullable: true })
    assignee_id: number;

    @OneToMany(() => Comment, (comment) => comment.task)
    comments: Comment[];
}
