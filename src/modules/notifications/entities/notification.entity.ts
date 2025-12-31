import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('notifications')
export class Notification extends BaseEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ nullable: true })
    title: string;

    @Column()
    message: string;

    @Column({ default: 'INFO' })
    type: string;

    @Column({ type: 'simple-json', nullable: true })
    metadata: any;

    @Column({ default: false, name: 'is_read' })
    is_read: boolean;

    @ManyToOne(() => User, (user) => user.notifications, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Column({ name: 'user_id' })
    user_id: number;

    @ManyToOne(() => User, { nullable: true })
    @JoinColumn({ name: 'actor_user_id' })
    actor: User;

    @Column({ name: 'actor_user_id', nullable: true })
    actor_user_id: number;
}
