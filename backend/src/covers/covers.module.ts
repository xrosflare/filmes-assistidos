import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { ViewingsModule } from '../viewings/viewings.module.js';
import { CoversController } from './covers.controller.js';
import { CoversService } from './covers.service.js';

@Module({
  imports: [CatalogModule, ViewingsModule],
  controllers: [CoversController],
  providers: [CoversService],
})
export class CoversModule {}
