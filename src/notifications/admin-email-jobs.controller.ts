import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { AdminEmailJobsQueryDto } from './dto/admin-email-jobs.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Admin Email Jobs')
@ApiBearerAuth('access-token')
@UseGuards(AdminAuthGuard)
@Controller('api/admin/email-jobs')
export class AdminEmailJobsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get email jobs for admin monitoring' })
  @ApiOkResponse({ description: 'Email jobs fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Admin access required.' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'processing', 'sent', 'failed'],
  })
  @ApiQuery({
    name: 'template_key',
    required: false,
    enum: [
      'order_created',
      'order_processing',
      'order_rejected',
      'daily_revenue_report',
    ],
  })
  @ApiQuery({ name: 'recipient_email', required: false, type: String })
  getEmailJobs(@Query() query: AdminEmailJobsQueryDto) {
    return this.notificationsService.getEmailJobs(query);
  }

  @Get(':jobId')
  @ApiOperation({ summary: 'Get email job detail by id' })
  @ApiOkResponse({ description: 'Email job fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Admin access required.' })
  @ApiNotFoundResponse({ description: 'Email job not found.' })
  getEmailJobById(@Param('jobId', ParseIntPipe) jobId: number) {
    return this.notificationsService.getEmailJobById(String(jobId));
  }

  @Post(':jobId/retry')
  @HttpCode(200)
  @ApiOperation({ summary: 'Retry a failed email job' })
  @ApiOkResponse({ description: 'Email job queued for retry successfully.' })
  @ApiBadRequestResponse({ description: 'Email job is not retryable.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Admin access required.' })
  @ApiNotFoundResponse({ description: 'Email job not found.' })
  retryEmailJob(@Param('jobId', ParseIntPipe) jobId: number) {
    return this.notificationsService.retryEmailJob(String(jobId));
  }
}
