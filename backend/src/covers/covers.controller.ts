import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { User } from '../users/user.entity.js';
import type { CoversResponse } from './cover.response.js';
import { CoversService } from './covers.service.js';

/** As capas do menu inicial, com o que a pessoa da sessão já viu. */
@Can.Anyone()
@Controller('covers')
export class CoversController {
  constructor(private readonly covers: CoversService) {}

  @Get()
  findAll(@CurrentUser() user: User): Promise<CoversResponse> {
    return this.covers.findAll(user.id);
  }
}
