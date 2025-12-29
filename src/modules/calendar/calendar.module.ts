import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Task } from '../tasks/entities/task.entity';

import { AuthModule } from '../auth/auth.module';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';

@Module({
    imports: [
        TypeOrmModule.forFeature([Task]),
        AuthModule
    ],
    controllers: [CalendarController],
    providers: [CalendarService],
})
export class CalendarModule { }
