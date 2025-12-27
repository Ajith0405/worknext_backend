import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBoardDto {
    @ApiProperty({ example: 'Project Alpha', description: 'The name of the board' })
    @IsNotEmpty()
    @IsString()
    name: string;

    @ApiProperty({ example: 'Main project tracking board', description: 'Description of the board', required: false })
    @IsOptional()
    @IsString()
    description?: string;
}
