import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Board } from './entities/board.entity';
import { CreateBoardDto } from './dto/create-board.dto';
// import { User } from '../../users/entities/user.entity';

@Injectable()
export class BoardsService {
    constructor(
        @InjectRepository(Board)
        private boardsRepository: Repository<Board>,
    ) { }

    async create(createBoardDto: CreateBoardDto, user: any): Promise<Board> {
        const board = this.boardsRepository.create({
            ...createBoardDto,
            owner: user,
            ownerId: user.id,
            created_by: user.id,
            updated_by: user.id,
        });
        return await this.boardsRepository.save(board);
    }

    async findAll(user: any): Promise<Board[]> {
        return await this.boardsRepository.find({
            where: { ownerId: user.id, is_deleted: false },
            order: { created_at: 'DESC' },
        });
    }

    async findOne(id: string, user: any): Promise<Board> {
        const board = await this.boardsRepository.findOne({
            where: { id, ownerId: user.id, is_deleted: false },
        });

        if (!board) {
            throw new NotFoundException(`Board with ID ${id} not found`);
        }

        return board;
    }

    async update(id: string, updateBoardDto: CreateBoardDto, user: any): Promise<Board> {
        const board = await this.findOne(id, user);
        Object.assign(board, updateBoardDto);
        board.updated_by = user.id;
        return await this.boardsRepository.save(board);
    }

    async remove(id: string, user: any): Promise<void> {
        const board = await this.findOne(id, user);
        // Soft delete
        board.is_deleted = true;
        board.deleted_by = user.id;
        board.deleted_at = new Date();
        await this.boardsRepository.save(board);
        // await this.boardsRepository.softRemove(board); // Alternatively use softRemove if we relied purely on @DeleteDateColumn
    }
}
