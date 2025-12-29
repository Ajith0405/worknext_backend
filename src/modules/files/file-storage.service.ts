import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FileStorageService {
    private readonly uploadDir = './uploads/attachments';

    constructor() {
        this.ensureUploadDir();
    }

    private ensureUploadDir() {
        if (!fs.existsSync(this.uploadDir)) {
            fs.mkdirSync(this.uploadDir, { recursive: true });
        }
    }

    async saveFile(file: Express.Multer.File): Promise<{
        storedName: string;
        storagePath: string;
        originalName: string;
        mimeType: string;
        size: number;
        extension: string;
    }> {
        const originalName = file.originalname;
        const extension = path.extname(originalName).toLowerCase().replace('.', '');
        const storedName = `${uuidv4()}.${extension}`;
        const storagePath = path.join(this.uploadDir, storedName);

        // Write file to disk
        await fs.promises.writeFile(storagePath, file.buffer);

        return {
            storedName,
            storagePath, // Relative or absolute? Storing relative is usually safer for migration
            originalName,
            mimeType: file.mimetype,
            size: file.size,
            extension,
        };
    }

    async deleteFile(storagePath: string): Promise<void> {
        if (fs.existsSync(storagePath)) {
            await fs.promises.unlink(storagePath);
        }
    }
}
