import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import { LoginDto } from './dto/login.dto';
import { CreateUserDto } from '../users/dto/create-user.dto';

const scryptAsync = promisify(scrypt);

@Injectable()
export class AuthService {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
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
}

