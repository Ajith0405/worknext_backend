import { Injectable, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';

import { Role } from '../../common/enums/role.enum';

@Injectable()
export class UsersService {
    constructor(
        @InjectRepository(User)
        private usersRepository: Repository<User>,
    ) { }

    async create(createUserDto: CreateUserDto, passwordHash: string, createdBy?: number, role: Role = Role.MEMBER): Promise<User> {
        const existingUser = await this.findByEmail(createUserDto.email);
        if (existingUser) {
            throw new ConflictException('User with this email already exists');
        }

        const newUser = this.usersRepository.create({
            ...createUserDto,
            full_name: `${createUserDto.first_name} ${createUserDto.last_name}`,
            password_hash: passwordHash,
            created_by: createdBy,
            role: role
        });

        return this.usersRepository.save(newUser);
    }

    async findByEmail(email: string): Promise<User | null> {
        return this.usersRepository.findOne({
            where: { email },
            select: ['id', 'email', 'password_hash', 'first_name', 'last_name', 'role', 'full_name', 'profile_image', 'registration_status'],
        });
    }

    async lookupUsers(adminId: number, search: string) {
        const query = this.usersRepository.createQueryBuilder('user')
            .where('user.invited_by_user_id = :adminId', { adminId })
            .andWhere('user.is_active = :isActive', { isActive: true })
            .andWhere('user.registration_status = :status', { status: 'ACTIVE' });

        if (search) {
            query.andWhere(
                '(user.email ILIKE :search OR user.full_name ILIKE :search)',
                { search: `%${search}%` }
            );
        }

        const userList = await query
            .select(['user.id', 'user.email', 'user.full_name', 'user.profile_image', 'user.role', 'user.invited_by_user_id', 'user.first_name', 'user.last_name'])
            .limit(10)
            .getMany();

        return userList.map(user => ({
            ...user,
            full_name: user.full_name || `${user.first_name} ${user.last_name}`,
        }));
    }

    async findOne(id: number): Promise<User | null> {
        return this.usersRepository.findOne({ where: { id } });
    }
    async createGoogleUser(user: Partial<User>, createdBy?: number): Promise<User> {
        const newUser = this.usersRepository.create({
            ...user,
            created_by: createdBy
        });
        return this.usersRepository.save(newUser);
    }

    async findAll(): Promise<User[]> {
        const userList = await this.usersRepository.find({
            select: ['id', 'email', 'full_name', 'first_name', 'last_name', 'role', 'profile_image'],
        });
        return userList.map(user => ({
            ...user,
            full_name: user.full_name || `${user.first_name} ${user.last_name}`,
        }));
    }

    async save(user: User): Promise<User> {
        return this.usersRepository.save(user);
    }
}

