import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { BadRequestException, Injectable } from '@nestjs/common';
import sharp from 'sharp';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface ImageVariantSizes {
  normal: { width: number; height: number; quality?: number };
  thumbnail: { width: number; height: number; quality?: number };
}

export const AVATAR_IMAGE_SIZES: ImageVariantSizes = {
  normal: { width: 512, height: 512, quality: 82 },
  thumbnail: { width: 128, height: 128, quality: 78 },
};

export interface ProcessedImageResult {
  normalUrl: string;
  thumbnailUrl: string;
  normalPath: string;
  thumbnailPath: string;
}

export interface SaveImageOptions {
  folder: string;
  prefix: string;
  sizes?: ImageVariantSizes;
}

/**
 * Reusable image validation, cropping, and WebP variant generator.
 * Produces both a `normal` and a `thumbnail` cropped variant for any upload.
 */
@Injectable()
export class ImageProcessingService {
  private readonly uploadsRoot = resolve(process.cwd(), 'uploads');

  /**
   * Validates MIME type, file size, and magic bytes before processing an image.
   */
  validateImageFile(
    file: { mimetype: string; size: number; buffer: Buffer } | undefined,
  ): asserts file is { mimetype: string; size: number; buffer: Buffer } {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('El archivo de imagen es obligatorio');
    }

    if (file.size > MAX_IMAGE_BYTES || file.buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException('La imagen debe pesar 5 MB o menos');
    }

    if (
      !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.mimetype)
    ) {
      throw new BadRequestException(
        'Solo se permiten imágenes JPEG, PNG y WebP',
      );
    }

    if (!this.hasValidMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        'El contenido del archivo no corresponde a una imagen JPEG, PNG o WebP válida',
      );
    }
  }

  /**
   * Crops the source buffer to `normal` and `thumbnail` WebP variants and writes them to disk.
   */
  async processAndSave(
    buffer: Buffer,
    options: SaveImageOptions,
  ): Promise<ProcessedImageResult> {
    const sizes = options.sizes ?? AVATAR_IMAGE_SIZES;
    const safeFolder = options.folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const safePrefix = options.prefix.replace(/[^a-zA-Z0-9_-]/g, '');
    const token = randomUUID().slice(0, 8);

    const targetDir = join(this.uploadsRoot, safeFolder);
    await mkdir(targetDir, { recursive: true });

    const normalFilename = `${safePrefix}-${token}.webp`;
    const thumbnailFilename = `${safePrefix}-${token}-thumb.webp`;

    const [normalBuffer, thumbnailBuffer] = await Promise.all([
      this.cropToWebp(buffer, sizes.normal),
      this.cropToWebp(buffer, sizes.thumbnail),
    ]);

    const normalPath = join(targetDir, normalFilename);
    const thumbnailPath = join(targetDir, thumbnailFilename);

    await Promise.all([
      writeFile(normalPath, normalBuffer),
      writeFile(thumbnailPath, thumbnailBuffer),
    ]);

    const publicPrefix = `/uploads/${safeFolder}`;
    return {
      normalUrl: `${publicPrefix}/${normalFilename}`,
      thumbnailUrl: `${publicPrefix}/${thumbnailFilename}`,
      normalPath,
      thumbnailPath,
    };
  }

  private async cropToWebp(
    buffer: Buffer,
    size: { width: number; height: number; quality?: number },
  ): Promise<Buffer> {
    return sharp(buffer)
      .rotate()
      .resize(size.width, size.height, { fit: 'cover', position: 'centre' })
      .webp({ quality: size.quality ?? 80 })
      .toBuffer();
  }

  private hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 12) return false;

    if (mimeType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    if (mimeType === 'image/png') {
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    }

    if (mimeType === 'image/webp') {
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }

    return false;
  }
}
