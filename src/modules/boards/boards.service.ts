import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { Board } from './entities/board.entity';
import { CreateBoardDto } from './dto/create-board.dto';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import { NotificationsService } from '../notifications/notifications.service';
// import { User } from '../../users/entities/user.entity';

@Injectable()
export class BoardsService {
    constructor(
        @InjectRepository(Board)
        private boardsRepository: Repository<Board>,
        private usersService: UsersService,
        private emailService: EmailService,
        private notificationsService: NotificationsService,
        private jwtService: JwtService,
    ) { }

    async create(createBoardDto: CreateBoardDto, user: any): Promise<Board> {
        const board = this.boardsRepository.create({
            ...createBoardDto,
            members: [], // Start empty, populate after saving to get ID for token
            owner: user,
            ownerId: user.id,
            created_by: user.id,
            updated_by: user.id,
        });
        const savedBoard = await this.boardsRepository.save(board);

        const enrichedMembers = [];

        if (createBoardDto.members && Array.isArray(createBoardDto.members)) {
            for (const member of createBoardDto.members) {
                // Skip if email is missing
                if (!member.email) continue;

                const existingUser = await this.usersService.findByEmail(member.email);
                console.log('Existing user:', existingUser);
                if (existingUser) {
                    // Case A: User Exists
                    const isActive = existingUser.registration_status === 'ACTIVE';

                    console.log('User exists:', existingUser);
                    console.log('Is active:', isActive);
                    enrichedMembers.push({
                        email: member.email,
                        user_id: existingUser.id,
                        role: member.role || 'MEMBER',
                        // Fix: If user is already active, add them as ACTIVE immediately
                        status: isActive ? 'ACTIVE' : 'INVITED',
                        is_registered: isActive,
                        name: existingUser.full_name || existingUser.email,
                        invited_by: user.id
                    });

                    // Send Invitation Email (Non-blocking)
                    this.emailService.sendInvitationEmail(
                        member.email,
                        savedBoard.title,
                        user.full_name || user.email,
                    );

                    // Create Notification
                    await this.notificationsService.create(
                        existingUser.id,
                        `You have been added to the board "${savedBoard.title}" by ${user.full_name || user.email}`,
                        'INFO'
                    );

                } else {
                    // Case B: User Does NOT Exist
                    enrichedMembers.push({
                        email: member.email,
                        user_id: null,
                        role: member.role || 'MEMBER',
                        status: 'INVITED', // Requirement says status: INVITED for all
                        is_registered: false, // Internal flag to track registration
                        name: member.name || member.email.split('@')[0],
                        invited_by: user.id
                    });

                    // Generate Secure Token
                    const token = this.jwtService.sign({
                        email: member.email,
                        board_id: savedBoard.id,
                        invited_by: user.id,
                        role: member.role || 'MEMBER',
                        type: 'INVITE'
                    }); // Standard 1d expiry from module config

                    console.log('Sending registration email to', token);
                    // Send Registration Email (Non-blocking)
                    this.emailService.sendRegistrationEmail(
                        member.email,
                        savedBoard.title,
                        user.full_name || user.email,
                        token
                    );
                }
            }
        }

        savedBoard.members = enrichedMembers;
        return await this.boardsRepository.save(savedBoard);
    }

    async findAll(user: any): Promise<Board[]> {
        return await this.boardsRepository.createQueryBuilder('board')
            .where('board.ownerId = :userId', { userId: user.id })
            .orWhere("board.members ::jsonb @> :memberCriteria", {
                memberCriteria: JSON.stringify([{ user_id: user.id, status: 'ACTIVE' }])
            })
            .andWhere('board.is_deleted = :isDeleted', { isDeleted: false })
            .orderBy('board.created_at', 'DESC')
            .getMany();
    }

    async findOne(id: string, user: any): Promise<Board> {
        const board = await this.boardsRepository.createQueryBuilder('board')
            .where('board.id = :id', { id })
            .andWhere('board.is_deleted = :isDeleted', { isDeleted: false })
            .andWhere(
                '(board.ownerId = :userId OR board.members ::jsonb @> :memberCriteria)',
                { userId: user.id, memberCriteria: JSON.stringify([{ user_id: user.id, status: 'ACTIVE' }]) }
            )
            .getOne();

        if (!board) {
            throw new NotFoundException(`Board with ID ${id} not found or you do not have access`);
        }

        return board;
    }

    async update(id: string, updateBoardDto: CreateBoardDto, user: any): Promise<Board> {
        const board = await this.findOne(id, user);
        Object.assign(board, updateBoardDto);
        board.updated_by = user.id;
        return await this.boardsRepository.save(board);
    }

    async remove(id: string, user: any): Promise<void> {
        console.log('Removing board with ID:', id);
        const board = await this.findOne(id, user);

        // Soft delete
        board.is_deleted = true;
        board.deleted_by = user.id;
        board.deleted_at = new Date();
        await this.boardsRepository.save(board);
        // await this.boardsRepository.softRemove(board); // Alternatively use softRemove if we relied purely on @DeleteDateColumn
    }
}
