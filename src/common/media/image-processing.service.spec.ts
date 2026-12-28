import { rm } from 'node:fs/promises';
import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import {
  AVATAR_IMAGE_SIZES,
  ImageProcessingService,
  MAX_IMAGE_BYTES,
} from './image-processing.service.js';

describe('ImageProcessingService', () => {
  const service = new ImageProcessingService();

  it('rejects missing files, oversized files, invalid MIME types, and spoofed bytes', () => {
    expect(() => service.validateImageFile(undefined)).toThrow(
      BadRequestException,
    );

    expect(() =>
      service.validateImageFile({
        mimetype: 'image/gif',
        size: 100,
        buffer: Buffer.alloc(100),
      }),
    ).toThrow('Only JPEG, PNG, and WebP images are allowed');

    expect(() =>
      service.validateImageFile({
        mimetype: 'image/png',
        size: MAX_IMAGE_BYTES + 1,
        buffer: Buffer.alloc(32),
      }),
    ).toThrow('5 MB or smaller');

    expect(() =>
      service.validateImageFile({
        mimetype: 'image/png',
        size: 16,
        buffer: Buffer.from('not-a-real-png!!'),
      }),
    ).toThrow('do not match');
  });

  it('validates real PNG buffers and produces cropped normal and thumbnail WebP variants', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 800,
        height: 400,
        channels: 4,
        background: { r: 245, g: 196, b: 0, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    expect(() =>
      service.validateImageFile({
        mimetype: 'image/png',
        size: pngBuffer.length,
        buffer: pngBuffer,
      }),
    ).not.toThrow();

    const saved = await service.processAndSave(pngBuffer, {
      folder: 'avatars-test',
      prefix: 'user-1',
      sizes: AVATAR_IMAGE_SIZES,
    });

    try {
      expect(saved.normalUrl).toMatch(/^\/uploads\/avatars-test\/user-1-.+\.webp$/);
      expect(saved.thumbnailUrl).toMatch(
        /^\/uploads\/avatars-test\/user-1-.+-thumb\.webp$/,
      );

      const normalMeta = await sharp(saved.normalPath).metadata();
      const thumbMeta = await sharp(saved.thumbnailPath).metadata();
      expect(normalMeta.width).toBe(512);
      expect(normalMeta.height).toBe(512);
      expect(normalMeta.format).toBe('webp');
      expect(thumbMeta.width).toBe(128);
      expect(thumbMeta.height).toBe(128);
      expect(thumbMeta.format).toBe('webp');
    } finally {
      await rm(saved.normalPath, { force: true });
      await rm(saved.thumbnailPath, { force: true });
    }
  });
});
