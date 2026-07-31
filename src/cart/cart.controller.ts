import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard, type AuthenticatedRequest } from '../auth/guards/jwt-auth.guard';
import { CartService } from './cart.service';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto';

@ApiTags('Cart')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('api/cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Add a product to the authenticated user cart' })
  @ApiOkResponse({ description: 'Cart item added successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid payload or quantity exceeds stock.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  addItem(@Req() request: AuthenticatedRequest, @Body() payload: AddCartItemDto) {
    return this.cartService.addItem(request.user!.sub, payload);
  }

  @Put(':productId')
  @ApiOperation({ summary: 'Update cart item quantity for the authenticated user' })
  @ApiOkResponse({ description: 'Cart item updated successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid payload or quantity exceeds stock.' })
  @ApiNotFoundResponse({ description: 'Product or cart item not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  updateItem(
    @Req() request: AuthenticatedRequest,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() payload: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(request.user!.sub, productId, payload);
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Delete one item from the authenticated user cart' })
  @ApiOkResponse({ description: 'Cart item deleted successfully.' })
  @ApiNotFoundResponse({ description: 'Cart item not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  deleteItem(
    @Req() request: AuthenticatedRequest,
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    return this.cartService.deleteItem(request.user!.sub, productId);
  }

  @Delete()
  @ApiOperation({ summary: 'Clear the authenticated user cart' })
  @ApiOkResponse({ description: 'Cart cleared successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  clearCart(@Req() request: AuthenticatedRequest) {
    return this.cartService.clearCart(request.user!.sub);
  }

  @Get()
  @ApiOperation({ summary: 'Get the authenticated user cart items' })
  @ApiOkResponse({ description: 'Cart fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  getCart(@Req() request: AuthenticatedRequest) {
    return this.cartService.getCart(request.user!.sub);
  }
}
