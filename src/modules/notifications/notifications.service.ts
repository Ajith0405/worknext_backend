import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
    constructor(
        @InjectRepository(Notification)
        private notificationsRepository: Repository<Notification>,
    ) { }

    async create(user_id: number, message: string, type: string = 'INFO', title?: string, actor_user_id?: number, metadata?: any): Promise<Notification> {
        const notification = this.notificationsRepository.create({
            user_id,
            message,
            type,
            title,
            actor_user_id,
            metadata: metadata || {}
        });
        return this.notificationsRepository.save(notification);
    }

    async findAllByUser(user_id: number): Promise<Notification[]> {
        return this.notificationsRepository.find({
            where: { user_id },
            order: { created_at: 'DESC' },
        });
    }

    async markAsRead(id: string): Promise<void> {
        await this.notificationsRepository.update(id, { is_read: true });
    }

    async markAllAsRead(user_id: number): Promise<void> {
        await this.notificationsRepository.update({ user_id, is_read: false }, { is_read: true });
    }
}
