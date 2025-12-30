import { Type } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsDateString, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TaskStatus, TaskPriority } from '../entities/task.entity';

export class CreateTaskDto {
    @ApiProperty({ example: 'Implement Login Page' })
    @IsNotEmpty()
    @IsString()
    title: string;

    @ApiProperty({ example: 'Create the login UI with email and password fields', required: false })
    @IsOptional()
    @IsString()
    description?: string;

    @ApiProperty({ enum: TaskStatus, default: TaskStatus.PENDING })
    @IsOptional()
    @IsEnum(TaskStatus)
    status?: TaskStatus;

    @ApiProperty({ enum: TaskPriority, default: TaskPriority.MEDIUM })
    @IsOptional()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;

    @ApiProperty({ example: '2025-12-31T23:59:59Z', required: false })
    @IsOptional()
    @IsDateString()
    due_date?: string;

    @ApiProperty({ example: '10:00', description: 'Start time in HH:mm format', required: false })
    @IsOptional()
    @IsString()
    start_time?: string;

    @ApiProperty({ example: '10:45', description: 'End time in HH:mm format', required: false })
    @IsOptional()
    @IsString()
    end_time?: string;

    @ApiProperty({ example: 'uuid-string', description: 'Board ID where the task belongs' })
    @IsNotEmpty()
    @IsString()
    board_id: string;

    @ApiProperty({ example: 5, description: 'User ID of the assignee', required: false })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    assignee_id?: number;

    @ApiProperty({ example: ['file1.png', 'file2.pdf'], required: false })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    attachments?: string[];
}
