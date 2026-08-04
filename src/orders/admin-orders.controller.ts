import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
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
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard';
import { AdminOrdersQueryDto, UpdateAdminOrderStatusDto } from './dto/orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Admin Orders')
@ApiBearerAuth('access-token')
@UseGuards(AdminAuthGuard)
@Controller('api/admin/orders')
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all orders for admin management' })
  @ApiOkResponse({ description: 'Orders fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Admin access required.' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected'],
  })
  @ApiQuery({ name: 'date_from', required: false, type: String })
  @ApiQuery({ name: 'date_to', required: false, type: String })
  getOrders(@Query() query: AdminOrdersQueryDto) {
    return this.ordersService.getAdminOrders(query);
  }

  @Get(':orderId')
  @ApiOperation({ summary: 'Get order detail by id for admin' })
  @ApiOkResponse({ description: 'Order fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Admin access required.' })
  @ApiNotFoundResponse({ description: 'Order not found.' })
  getOrderById(@Param('orderId', ParseIntPipe) orderId: number) {
    return this.ordersService.getAdminOrderById(orderId);
  }

  @Patch(':orderId/status')
  @ApiOperation({ summary: 'Update order status as admin' })
  @ApiOkResponse({ description: 'Order status updated successfully.' })
  @ApiBadRequestResponse({
    description: 'Invalid status transition or reject reason is missing.',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Admin access required.' })
  @ApiNotFoundResponse({ description: 'Order not found.' })
  updateOrderStatus(
    @Req() request: AuthenticatedRequest,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() payload: UpdateAdminOrderStatusDto,
  ) {
    return this.ordersService.updateAdminOrderStatus(
      orderId,
      payload,
      request.user!.sub,
    );
  }
}
