import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard, type AuthenticatedRequest } from '../auth/guards/jwt-auth.guard';
import { CancelOrderDto, CreateOrderDto, OrdersQueryDto } from './dto/orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('api/orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Create an order from the authenticated user cart' })
  @ApiCreatedResponse({ description: 'Order created successfully.' })
  @ApiBadRequestResponse({ description: 'Cart is empty or shipping data is invalid.' })
  @ApiConflictResponse({ description: 'Product stock is no longer available.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  createOrder(
    @Req() request: AuthenticatedRequest,
    @Body() payload: CreateOrderDto,
  ) {
    return this.ordersService.createOrder(request.user!.sub, payload);
  }

  @Get()
  @ApiOperation({ summary: 'Get authenticated user order history' })
  @ApiOkResponse({ description: 'Orders fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected'],
  })
  getOrders(
    @Req() request: AuthenticatedRequest,
    @Query() query: OrdersQueryDto,
  ) {
    return this.ordersService.getOrders(request.user!.sub, query);
  }

  @Get(':orderId')
  @ApiOperation({ summary: 'Get authenticated user order detail by id' })
  @ApiOkResponse({ description: 'Order fetched successfully.' })
  @ApiForbiddenResponse({ description: 'Cannot access another user order.' })
  @ApiNotFoundResponse({ description: 'Order not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  getOrderById(
    @Req() request: AuthenticatedRequest,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.ordersService.getOrderById(request.user!.sub, orderId);
  }

  @Put(':orderId/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a pending order and restore stock' })
  @ApiOkResponse({ description: 'Order cancelled successfully.' })
  @ApiBadRequestResponse({ description: 'Order can no longer be cancelled.' })
  @ApiForbiddenResponse({ description: 'Cannot cancel another user order.' })
  @ApiNotFoundResponse({ description: 'Order not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  cancelOrder(
    @Req() request: AuthenticatedRequest,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() payload: CancelOrderDto,
  ) {
    return this.ordersService.cancelOrder(request.user!.sub, orderId, payload);
  }
}
