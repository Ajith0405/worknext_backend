import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    OneToMany,
} from 'typeorm';
import { Role } from '../../../common/enums/role.enum';
import { Board } from '../../boards/entities/board.entity';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('users')
export class User extends BaseEntity {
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

    @Column({ nullable: true })
    invited_by_user_id: number;

    @Column({ nullable: true })
    invited_via_board_id: string;

    @Column({
        type: 'enum',
        enum: ['INVITED', 'ACTIVE'],
        default: 'INVITED'
    })
    registration_status: string;

    @OneToMany(() => Board, (board) => board.owner)
    boards: Board[];

    @OneToMany('Notification', (notification: any) => notification.user)
    notifications: any[];
}
