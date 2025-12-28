import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBoardDto {
    @ApiProperty({ example: 'Project Alpha', description: 'The title of the board' })
    @IsNotEmpty()
    @IsString()
    title: string;

    @ApiProperty({ example: 'Work', description: 'Category of the board' })
    @IsNotEmpty()
    @IsString()
    category: string;

    @ApiProperty({ example: 'High', description: 'Priority of the board' })
    @IsNotEmpty()
    @IsString()
    priority: string;

    @ApiProperty({ example: 'blue', description: 'Color theme of the board' })
    @IsNotEmpty()
    @IsString()
    color: string;

    @ApiProperty({ example: '[{ "name": "user", "email": "user@test.com" }]', description: 'List of board members', required: false })
    @IsOptional()
    members?: any[];

    @ApiProperty({ example: 'Main project tracking board', description: 'Description of the board', required: false })
    @IsNotEmpty()
    @IsString()
    description: string;
}
