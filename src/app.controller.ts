import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Get localized welcome message' })
  @ApiOkResponse({
    description: 'Returns the welcome message in the resolved request language.',
    schema: {
      type: 'string',
      example: 'Welcome to NestJS',
    },
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
