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

    @Column({ select: false })
    password_hash: string;

    @Column()
    first_name: string;

    @Column()
    last_name: string;

    @Column({
        type: 'enum',
        enum: Role,
        default: Role.VIEWER,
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

    @OneToMany(() => Board, (board) => board.owner)
    boards: Board[];
}
