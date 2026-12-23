import { Injectable } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

export class MediaProbeInfrastructureError extends Error {
  override readonly name = 'MediaProbeInfrastructureError';
}

export class InvalidMediaError extends Error {
  override readonly name = 'InvalidMediaError';
}

@Injectable()
export class MediaProbe {
  async inspect(path: string) {
    let stdout: string;
    try {
      ({ stdout } = await execute(
        'ffprobe',
        ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name', '-of', 'json', path],
        { timeout: 30_000, maxBuffer: 1024 * 1024 },
      ));
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ETIMEDOUT') {
        throw new MediaProbeInfrastructureError(
          code === 'ENOENT' ? 'ffprobe is unavailable' : 'ffprobe timed out',
        );
      }
      throw new InvalidMediaError('媒体容器或编码无效');
    }
    const result = JSON.parse(stdout) as {
      format?: { duration?: string };
      streams?: Array<{ codec_name?: string }>;
    };
    const durationSeconds = Number(result.format?.duration);
    const codec = result.streams?.find((stream) => stream.codec_name)?.codec_name;
    if (!Number.isFinite(durationSeconds) || durationSeconds < 0 || !codec) {
      throw new InvalidMediaError('媒体缺少可用的音视频流');
    }
    return { durationSeconds, codec };
  }
}
