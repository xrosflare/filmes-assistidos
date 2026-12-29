import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MoviesModule } from '../movies/movies.module.js';
import { RecordingsModule } from '../recordings/recordings.module.js';
import { Viewing } from './viewing.entity.js';
import { ViewingsController } from './viewings.controller.js';
import { ViewingsService } from './viewings.service.js';

@Module({
  imports: [
    MoviesModule,
    RecordingsModule,
    TypeOrmModule.forFeature([Viewing]),
  ],
  controllers: [ViewingsController],
  providers: [ViewingsService],
  exports: [ViewingsService],
})
export class ViewingsModule {}
