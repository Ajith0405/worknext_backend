import { Injectable, UnauthorizedException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import { LoginDto } from './dto/login.dto';
import { CreateUserDto } from '../users/dto/create-user.dto';
import * as admin from 'firebase-admin';
import { Role } from '../../common/enums/role.enum';

const scryptAsync = promisify(scrypt);

import { EmailService } from '../email/email.service';

@Injectable()
export class AuthService implements OnModuleInit {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
        private emailService: EmailService,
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

        const user = await this.usersService.create(createUserDto, passwordHash);

        // Send welcome email
        this.emailService.sendWelcomeEmail(user.email, user.first_name);

        const { password_hash, ...result } = user;
        return result;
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
                user = await this.usersService.createGoogleUser({
                    email,
                    full_name: name || '',
                    profile_image: picture || '',
                    google_id: uid,
                    role: Role.MEMBER,
                    auth_provider: 'GOOGLE',
                    first_name: name ? name.split(' ')[0] : 'User',
                    last_name: name ? name.split(' ').slice(1).join(' ') : '',
                    is_active: true
                });

                // Send welcome email
                this.emailService.sendWelcomeEmail(user.email, user.full_name || user.first_name);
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
}

