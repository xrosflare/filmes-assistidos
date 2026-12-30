import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Viewing } from '../viewings/viewing.entity.js';
import { MediaStore } from './media-store.js';
import { Recording } from './recording.entity.js';
import { RecordingsCleaner } from './recordings.cleaner.js';
import { RecordingsController } from './recordings.controller.js';
import { RecordingsService } from './recordings.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Recording, Viewing])],
  controllers: [RecordingsController],
  providers: [MediaStore, RecordingsService, RecordingsCleaner],
  exports: [RecordingsService],
})
export class RecordingsModule {}
