import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('boards')
export class Board {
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

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}
