import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { idParam } from '../common/schemas.js';
import { User } from '../users/user.entity.js';
import type { ViewingResponse } from './viewing.response.js';
import {
  createViewingSchema,
  replaceViewingSchema,
  type CreateViewingDto,
  type ReplaceViewingDto,
} from './viewings.schemas.js';
import { ViewingsService } from './viewings.service.js';

/** Os registros de quem está na sessão: o serviço filtra tudo pelo dono. */
@Can.Anyone()
@Controller('viewings')
export class ViewingsController {
  constructor(private readonly viewings: ViewingsService) {}

  @Get()
  findAll(@CurrentUser() user: User): Promise<ViewingResponse[]> {
    return this.viewings.findAll(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createViewingSchema }) body: CreateViewingDto,
  ): Promise<ViewingResponse> {
    return this.viewings.create(user.id, body);
  }

  @Put(':id')
  replace(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: replaceViewingSchema }) body: ReplaceViewingDto,
  ): Promise<ViewingResponse> {
    return this.viewings.replace(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.viewings.remove(user.id, id);
  }
}
