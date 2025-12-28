import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    OneToMany,
} from 'typeorm';
import { Role } from '../../../common/enums/role.enum';
import { Board } from '../../boards/entities/board.entity';

@Entity('users')
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true })
    email: string;

    @Column({ select: false, nullable: true })
    password_hash: string;

    @Column()
    first_name: string;

    @Column()
    last_name: string;

    @Column({
        type: 'enum',
        enum: Role,
        default: Role.MEMBER,
    })
    role: Role;

    @Column({ default: false })
    is_deleted: boolean;

    @Column({ nullable: true })
    created_by: number;

    @Column({ nullable: true })
    updated_by: number;

    @CreateDateColumn()
    created_at: Date;

    @UpdateDateColumn()
    updated_at: Date;

    @Column({ nullable: true })
    google_id: string;

    @Column({ nullable: true })
    full_name: string;

    @Column({ nullable: true })
    profile_image: string;

    @Column({ default: 'GOOGLE' })
    auth_provider: string;

    @Column({ default: true })
    is_active: boolean;

    @OneToMany(() => Board, (board) => board.owner)
    boards: Board[];

    @OneToMany('Notification', (notification: any) => notification.user)
    notifications: any[];
}
