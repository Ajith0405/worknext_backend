import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Expose } from 'class-transformer';
import { Task } from './task.entity';
import { User } from '../../users/entities/user.entity';

@Entity('task_attachments')
export class TaskAttachment {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    task_id: number;

    @ManyToOne(() => Task, (task) => task.attachmentsList, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'task_id' })
    task: Task;

    @Column()
    original_name: string;

    @Column()
    stored_name: string;

    @Column()
    mime_type: string;

    @Column()
    file_extension: string;

    @Column('int')
    file_size: number;

    @Column()
    storage_path: string;

    @Column()
    uploaded_by_id: number;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'uploaded_by_id' })
    uploaded_by: User;

    @CreateDateColumn()
    uploaded_at: Date;

    @Expose()
    get url(): string {
        // Assumes API base URL or relative path logic on frontend.
        // Returning full relative path matches useStaticAssets config.
        return `/uploads/attachments/${this.stored_name}`;
    }
}
