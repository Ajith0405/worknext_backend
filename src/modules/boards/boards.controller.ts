import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Request } from '@nestjs/common';
import { BoardsService } from './boards.service';
import { CreateBoardDto } from './dto/create-board.dto';
// import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('boards')
@ApiBearerAuth()
// @UseGuards(JwtAuthGuard)
@Controller('boards')
export class BoardsController {
    constructor(private readonly boardsService: BoardsService) { }

    @Post()
    @ApiOperation({ summary: 'Create a new board' })
    @ApiResponse({ status: 201, description: 'Board created successfully.' })
    create(@Body() createBoardDto: CreateBoardDto, @Request() req: any) {
        return this.boardsService.create(createBoardDto, req.user);
    }

    @Get()
    @ApiOperation({ summary: 'Get all boards for the current user' })
    findAll(@Request() req: any) {
        return this.boardsService.findAll(req.user);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a specific board by ID' })
    async findOne(@Param('id') id: string, @Request() req: any) {
        return await this.boardsService.findOne(id, req.user);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a board' })
    update(@Param('id') id: string, @Body() updateBoardDto: CreateBoardDto, @Request() req: any) {
        return this.boardsService.update(id, updateBoardDto, req.user);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a board' })
    remove(@Param('id') id: string, @Request() req: any) {
        return this.boardsService.remove(id, req.user);
    }
}
