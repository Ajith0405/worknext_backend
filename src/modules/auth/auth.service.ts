import { Injectable, UnauthorizedException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import { LoginDto } from './dto/login.dto';
import { CreateUserDto } from '../users/dto/create-user.dto';
import * as admin from 'firebase-admin';
import { User } from '../users/entities/user.entity';
import { Role } from '../../common/enums/role.enum';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Board } from '../boards/entities/board.entity';
import { NotificationsService } from '../notifications/notifications.service';

const scryptAsync = promisify(scrypt);

import { EmailService } from '../email/email.service';

@Injectable()
export class AuthService implements OnModuleInit {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
        private emailService: EmailService,
        @InjectRepository(Board)
        private boardsRepository: Repository<Board>,
        private notificationsService: NotificationsService,
        @InjectRepository(User)
        private usersRepository: Repository<User>,
    ) { }

    async register(createUserDto: CreateUserDto) {
        // Generate a salt (optional, but good practice if not built-in to the hash method logic you chose, 
        // here we'll just use a simple approach or rely on manual salt if needed, 
        // for simplicity we'll just hash the password + salt if we were doing it manually, 
        // but here I'll just hash the password directly to keep it simple as per prompt instructions regarding 'crypto' module placeholder).
        // Actually, for a proper implementation let's just use scrypt with a fixed salt or random salt stored with it.
        // Simplifying to match the prompt's implied complexity:

        const salt = randomBytes(16).toString('hex');
        const hash = (await scryptAsync(createUserDto.password, salt, 64)) as Buffer;
        const passwordHash = `${salt}:${hash.toString('hex')}`;

        // Check for pending board invitations to determine creator
        const inviterId = await this.findInviterForNewUser(createUserDto.email);

        // Implementation: Self-registered users are ADMIN, invited users are MEMBER
        const role = inviterId ? Role.MEMBER : Role.ADMIN;

        const user = await this.usersService.create(createUserDto, passwordHash, inviterId, role);

        // Send welcome email
        this.emailService.sendWelcomeEmail(user.email, user.first_name);

        // Check for pending board invitations
        await this.activatePendingBoardMemberships(user);

        const { password_hash, ...result } = user;
        return result;
    }

    async registerFromInvite(token: string, createUserDto: CreateUserDto) {
        try {
            const payload = this.jwtService.verify(token); // Verify signature
            if (payload.type !== 'INVITE') {
                throw new BadRequestException('Invalid token type');
            }
            if (payload.email !== createUserDto.email) {
                throw new BadRequestException('Token email does not match registration email');
            }

            const salt = randomBytes(16).toString('hex');
            const hash = (await scryptAsync(createUserDto.password, salt, 64)) as Buffer;
            const passwordHash = `${salt}:${hash.toString('hex')}`;

            // Extract and normalize role from token (default to MEMBER if missing)
            const tokenRole = payload.role ? (payload.role.toUpperCase() as Role) : Role.MEMBER;

            // Create user with explicit invitation details
            const user = await this.usersRepository.save(
                this.usersRepository.create({
                    ...createUserDto,
                    full_name: `${createUserDto.first_name} ${createUserDto.last_name}`,
                    password_hash: passwordHash,
                    invited_by_user_id: payload.invited_by,
                    invited_via_board_id: payload.board_id,
                    role: tokenRole, // Apply role from token
                    registration_status: 'ACTIVE',
                    created_by: payload.invited_by // Also set generic created_by
                })
            );

            // Send welcome email
            this.emailService.sendWelcomeEmail(user.email, user.first_name);

            // Activate membership specifically for the board in token (and others)
            await this.activatePendingBoardMemberships(user);

            const { password_hash: ph, ...result } = user;
            return result;
        } catch (e) {
            throw new BadRequestException('Invalid or expired invitation token');
        }
    }

    async validateUser(email: string, pass: string): Promise<any> {
        const user = await this.usersService.findByEmail(email);
        if (!user) return null;

        const [salt, storedHash] = user.password_hash.split(':');
        if (!salt || !storedHash) return null;

        const hash = (await scryptAsync(pass, salt, 64)) as Buffer;
        if (storedHash === hash.toString('hex')) {
            const { password_hash, ...result } = user;
            return result;
        }
        return null;
    }

    async login(loginDto: LoginDto) {
        const user = await this.validateUser(loginDto.email, loginDto.password);
        if (!user) {
            throw new UnauthorizedException('Invalid credentials');
        }
        const payload = { email: user.email, sub: user.id, role: user.role };
        return {
            access_token: this.jwtService.sign(payload),
            user,
        };
    }
    async onModuleInit() {
        const adminConfig = {
            projectId: process.env.FIREBASE_PROJECT_ID,
            privateKey: process.env.FIREBASE_PRIVATE_KEY,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        };

        if (adminConfig.privateKey) {
            // Handle escaped newlines (e.g. from .env files)
            adminConfig.privateKey = adminConfig.privateKey.replace(/\\n/g, '\n');

            // Basic validation
            if (!adminConfig.privateKey.includes('-----BEGIN PRIVATE KEY-----')) {
                console.error('FIREBASE_PRIVATE_KEY seems malformed. It does not contain "-----BEGIN PRIVATE KEY-----".');
                console.error('It starts with:', adminConfig.privateKey.substring(0, 50) + '...');
            }
        }

        if (adminConfig.projectId && adminConfig.privateKey && adminConfig.clientEmail) {
            if (admin.apps.length === 0) {
                try {
                    admin.initializeApp({
                        credential: admin.credential.cert(adminConfig),
                    });
                    console.log(`Firebase Admin Initialized for project: ${adminConfig.projectId}`);
                } catch (e: any) {
                    console.error('Failed to initialize Firebase Admin:', e.message);
                }
            }
        } else {
            console.warn('MISSING ENV VARS: Firebase Admin not fully configured.', {
                pid: !!adminConfig.projectId,
                pk: !!adminConfig.privateKey,
                email: !!adminConfig.clientEmail
            });
            // Try default as fallback (unlikely to work if env vars are partial)
            if (admin.apps.length === 0) {
                try {
                    admin.initializeApp({
                        credential: admin.credential.applicationDefault()
                    });
                } catch (e) {
                    // ignore
                }
            }
        }
    }

    async googleLogin(idToken: string) {
        try {
            const decodedToken = await admin.auth().verifyIdToken(idToken);
            const { email, name, picture, uid } = decodedToken;

            if (!email) {
                throw new BadRequestException('Email not found in Google Token');
            }

            let user = await this.usersService.findByEmail(email);

            if (user) {
                let updated = false;
                if (!user.google_id) {
                    user.google_id = uid;
                    updated = true;
                }
                if (user.full_name !== (name || '')) {
                    user.full_name = name || '';
                    updated = true;
                }
                if (user.profile_image !== (picture || '')) {
                    user.profile_image = picture || '';
                    updated = true;
                }
                if (updated) {
                    await this.usersService.save(user);
                }
            } else {
                // Check for pending board invitations to determine creator
                const inviterId = await this.findInviterForNewUser(email);

                // Implementation: Self-registered users are ADMIN, invited users are MEMBER
                const role = inviterId ? Role.MEMBER : Role.ADMIN;

                user = await this.usersService.createGoogleUser({
                    email,
                    full_name: name || '',
                    profile_image: picture || '',
                    google_id: uid,
                    role: role,
                    auth_provider: 'GOOGLE',
                    first_name: name ? name.split(' ')[0] : 'User',
                    last_name: name ? name.split(' ').slice(1).join(' ') : '',
                    is_active: true
                }, inviterId);

                // Send welcome email
                this.emailService.sendWelcomeEmail(user.email, user.full_name || user.first_name);

                // Check for pending board invitations
                await this.activatePendingBoardMemberships(user);
            }

            const payload = { email: user.email, sub: user.id, role: user.role };
            return {
                status: true,
                status_code: 200,
                message: "Login successful",
                data: {
                    token: this.jwtService.sign(payload),
                    user: {
                        id: user.id,
                        email: user.email,
                        role: user.role,
                        full_name: user.full_name,
                        profile_image: user.profile_image
                    }
                }
            };

        } catch (error: any) {
            console.error('Google Login Error:', error);
            throw new UnauthorizedException(`Invalid Firebase Token: ${error.message}`);
        }
    }
    async getUserProfile(id: number) {
        const user = await this.usersService.findOne(id);
        if (!user) {
            throw new UnauthorizedException('User not found');
        }
        const { password_hash, ...result } = user;
        return result;
    }
    async activatePendingBoardMemberships(user: any) {
        // Find boards where this user is listed as PENDING_REGISTRATION
        // Using TypeORM JSON query syntax if possible, or fallback to fetching boards and filtering.
        // QueryBuilder with JSON contains for Postgres: members @> '[{"email": "user@email.com", "status": "PENDING_REGISTRATION"}]'

        const boards = await this.boardsRepository.createQueryBuilder('board')
            .where("board.members ::jsonb @> :criteria", {
                criteria: JSON.stringify([{ email: user.email, status: 'INVITED' }])
            })
            .getMany();

        for (const board of boards) {
            let updated = false;

            if (board.members && Array.isArray(board.members)) {
                board.members = board.members.map(member => {
                    if (member.email === user.email && member.status === 'INVITED') {
                        updated = true;

                        // Notify Board Owner
                        const ownerId = Number(board.ownerId);
                        if (!isNaN(ownerId)) {
                            this.notificationsService.create(
                                ownerId,
                                `${user.full_name || user.email} has joined your board: ${board.title}`,
                                'MEMBER_REGISTERED',
                                'New Member Joined',
                                user.id,
                                { board_id: board.id }
                            ).catch(e => console.error("Failed to notify owner", e));
                        }

                        return {
                            ...member,
                            user_id: user.id,
                            status: 'ACTIVE',
                            is_registered: true,
                            name: user.full_name || user.first_name
                        };
                    }
                    return member;
                });
            }

            if (updated) {
                await this.boardsRepository.save(board);
            }
        }
    }


    async findInviterForNewUser(email: string): Promise<number | undefined> {
        // Find a board where this email is PENDING_REGISTRATION to get the inviter
        const board = await this.boardsRepository.createQueryBuilder('board')
            .where("board.members ::jsonb @> :criteria", {
                criteria: JSON.stringify([{ email: email, status: 'INVITED' }])
            })
            .getOne();

        if (board && board.members && Array.isArray(board.members)) {
            const member = board.members.find(m => m.email === email && m.status === 'INVITED');
            if (member && member.invited_by) {
                return member.invited_by;
            }
            // Fallback to board owner if invited_by missing (legacy invites)
            const ownerId = Number(board.ownerId);
            return !isNaN(ownerId) ? ownerId : undefined;
        }
        return undefined;
    }
}

