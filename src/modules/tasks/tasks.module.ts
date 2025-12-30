import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { Task } from './entities/task.entity';
import { Comment } from './entities/comment.entity';
import { TaskAttachment } from './entities/task-attachment.entity';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { Board } from '../boards/entities/board.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([Task, Comment, TaskAttachment, Board]),
        FilesModule,
        NotificationsModule,
        UsersModule
    ],
    controllers: [TasksController],
    providers: [TasksService],
    exports: [TasksService],
})
export class TasksModule { }
