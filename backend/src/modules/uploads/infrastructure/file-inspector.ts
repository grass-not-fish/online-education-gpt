import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import sharp from 'sharp';

interface DetectedFile {
  extension: string;
  mimeType: string;
}

export interface InspectedImage extends DetectedFile {
  width: number;
  height: number;
}

@Injectable()
export class FileInspector {
  detect(bytes: Buffer): DetectedFile {
    if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      return { extension: 'png', mimeType: 'image/png' };
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { extension: 'jpg', mimeType: 'image/jpeg' };
    }
    if (
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { extension: 'webp', mimeType: 'image/webp' };
    }
    if (
      bytes.subarray(0, 3).toString('ascii') === 'ID3' ||
      (bytes[0] === 0xff && (bytes[1] ?? 0) >= 0xe0)
    ) {
      return { extension: 'mp3', mimeType: 'audio/mpeg' };
    }
    if (bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
      return { extension: 'webm', mimeType: 'video/webm' };
    }
    if (bytes.subarray(4, 8).toString('ascii') === 'ftyp') {
      const brand = bytes.subarray(8, 12).toString('ascii');
      return brand.startsWith('M4A')
        ? { extension: 'm4a', mimeType: 'audio/mp4' }
        : { extension: 'mp4', mimeType: 'video/mp4' };
    }
    throw new UnprocessableEntityException({
      code: 'UNSUPPORTED_FILE_TYPE',
      message: '文件实际类型不受支持',
    });
  }

  async inspectImage(bytes: Buffer): Promise<InspectedImage> {
    const detected = this.detect(bytes);
    if (!detected.mimeType.startsWith('image/')) return this.invalidImage();
    try {
      const metadata = await sharp(bytes, { failOn: 'error' }).metadata();
      if (!metadata.width || !metadata.height) return this.invalidImage();
      await sharp(bytes, { failOn: 'error' }).toBuffer();
      return { ...detected, width: metadata.width, height: metadata.height };
    } catch {
      return this.invalidImage();
    }
  }

  private invalidImage(): never {
    throw new UnprocessableEntityException({
      code: 'INVALID_IMAGE',
      message: '图片无法解码',
    });
  }
}
