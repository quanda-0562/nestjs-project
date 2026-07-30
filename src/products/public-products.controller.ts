import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  FeaturedProductsQueryDto,
  PublicProductsQueryDto,
} from './dto/public-product.dto';
import { buildProductImageAbsoluteUrl } from './product-upload.utils';
import { ProductsService } from './products.service';

@ApiTags('Products')
@Controller('api/products')
export class PublicProductsController {
  constructor(private readonly productsService: ProductsService) {}

  private readonly mapImageUrl = (request: Request) => (imagePath: string) =>
    buildProductImageAbsoluteUrl(request, imagePath);

  @Get('featured')
  @ApiOperation({ summary: 'Get featured products' })
  @ApiOkResponse({ description: 'Featured products fetched successfully.' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getFeaturedProducts(
    @Query() query: FeaturedProductsQueryDto,
    @Req() request: Request,
  ) {
    return this.productsService.getFeaturedProducts(
      query,
      this.mapImageUrl(request),
    );
  }

  @Get()
  @ApiOperation({ summary: 'List and search public products' })
  @ApiOkResponse({ description: 'Products fetched successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid query params.' })
  @ApiQuery({ name: 'keyword', required: false, type: String })
  @ApiQuery({ name: 'min_price', required: false, type: Number })
  @ApiQuery({ name: 'max_price', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'sort_by',
    required: false,
    enum: ['newest', 'price_asc', 'price_desc'],
  })
  getPublicProducts(
    @Query() query: PublicProductsQueryDto,
    @Req() request: Request,
  ) {
    return this.productsService.getPublicProducts(query, this.mapImageUrl(request));
  }

  @Get(':identifier')
  @ApiOperation({ summary: 'Get public product detail by slug or id' })
  @ApiOkResponse({ description: 'Product fetched successfully.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  getPublicProductByIdentifier(
    @Param('identifier') identifier: string,
    @Req() request: Request,
  ) {
    return this.productsService.getPublicProductByIdentifier(
      identifier,
      this.mapImageUrl(request),
    );
  }
}
