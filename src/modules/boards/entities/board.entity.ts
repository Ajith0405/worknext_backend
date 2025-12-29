import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('boards')
export class Board extends BaseEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ default: 'Untitled Board' })
    title: string;

    @Column({ default: 'Personal' })
    category: string;

    @Column({ default: 'Medium' })
    priority: string;

    @Column({ default: 'purple' })
    color: string;

    @Column({ type: 'json', nullable: true })
    members: any[];

    @Column({ nullable: true })
    description: string;

    @Column({ name: 'owner_id' })
    ownerId: string;

    @ManyToOne(() => User, (user) => user.boards)
    @JoinColumn({ name: 'owner_id' })
    owner: User;
}
