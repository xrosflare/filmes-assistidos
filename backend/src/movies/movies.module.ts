import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module.js';
import { Movie } from './movie.entity.js';
import { MoviesController } from './movies.controller.js';
import { MoviesRefresher } from './movies.refresher.js';
import { MoviesService } from './movies.service.js';

@Module({
  imports: [CatalogModule, TypeOrmModule.forFeature([Movie])],
  controllers: [MoviesController],
  providers: [MoviesService, MoviesRefresher],
  exports: [MoviesService],
})
export class MoviesModule {}
