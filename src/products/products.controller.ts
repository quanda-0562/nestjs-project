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
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import {
  AdminProductListQueryDto,
  CreateAdminProductDto,
  UpdateAdminProductDto,
} from './dto/admin-product.dto';
import {
  buildProductImageAbsoluteUrl,
  buildProductImagePublicPath,
  productImageMulterOptions,
} from './product-upload.utils';
import { ProductsService } from './products.service';

type UploadedProductFile = {
  filename: string;
};

@ApiTags('Admin Products')
@ApiBearerAuth('access-token')
@UseGuards(AdminAuthGuard)
@Controller('api/admin/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  private readonly mapImageUrl = (request: Request) => (imagePath: string) =>
    buildProductImageAbsoluteUrl(request, imagePath);

  @Get()
  @ApiOperation({ summary: 'List products for admin with pagination and filters' })
  @ApiOkResponse({ description: 'Products fetched successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Only admin users can access this route.' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'keyword', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'include_deleted', required: false, type: Boolean })
  getAdminProducts(@Query() query: AdminProductListQueryDto, @Req() request: Request) {
    return this.productsService.getAdminProducts(query, this.mapImageUrl(request));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product details by id for admin' })
  @ApiOkResponse({ description: 'Product fetched successfully.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Only admin users can access this route.' })
  getAdminProductById(@Param('id', ParseIntPipe) id: number, @Req() request: Request) {
    return this.productsService.getAdminProductById(id, this.mapImageUrl(request));
  }

  @Post()
  @UseInterceptors(FilesInterceptor('images', 10, productImageMulterOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'price', 'stock_quantity'],
      properties: {
        name: { type: 'string', example: 'Tai nghe Bluetooth Sony WH-1000XM5' },
        slug: { type: 'string', example: 'tai-nghe-bluetooth-sony-wh-1000xm5' },
        description: {
          type: 'string',
          example: 'Tai nghe chống ồn chủ động không dây cao cấp từ Sony...',
        },
        price: { type: 'number', example: 7500000 },
        original_price: { type: 'number', example: 8500000, nullable: true },
        stock_quantity: { type: 'integer', example: 50 },
        attributes: {
          type: 'string',
          example: '{"warranty":"12 tháng"}',
          description: 'JSON string for product attributes',
        },
        status: { type: 'string', enum: ['active', 'inactive'] },
        is_featured: { type: 'boolean', example: false },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @ApiOperation({ summary: 'Create a new product as admin' })
  @ApiCreatedResponse({ description: 'Product created successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid product payload.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Only admin users can access this route.' })
  createAdminProduct(
    @Body() payload: CreateAdminProductDto,
    @Req() request: Request,
    @UploadedFiles() files: UploadedProductFile[] = [],
  ) {
    return this.productsService.createAdminProduct(
      payload,
      files.map((file) => buildProductImagePublicPath(file.filename)),
      this.mapImageUrl(request),
    );
  }

  @Put(':id')
  @UseInterceptors(FilesInterceptor('images', 10, productImageMulterOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'Tai nghe Bluetooth Sony WH-1000XM5 Gen 2' },
        slug: { type: 'string', example: 'tai-nghe-bluetooth-sony-wh-1000xm5-gen-2' },
        description: { type: 'string', example: 'Mô tả mới cho sản phẩm' },
        price: { type: 'number', example: 7900000 },
        original_price: { type: 'number', example: 8900000, nullable: true },
        stock_quantity: { type: 'integer', example: 48 },
        attributes: {
          type: 'string',
          example: '{"warranty":"24 tháng"}',
          description: 'JSON string for product attributes',
        },
        status: { type: 'string', enum: ['active', 'inactive'] },
        is_featured: { type: 'boolean', example: true },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @ApiOperation({ summary: 'Update an existing product as admin' })
  @ApiOkResponse({ description: 'Product updated successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid product payload.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Only admin users can access this route.' })
  updateAdminProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() payload: UpdateAdminProductDto,
    @Req() request: Request,
    @UploadedFiles() files: UploadedProductFile[] = [],
  ) {
    return this.productsService.updateAdminProduct(
      id,
      payload,
      files.length > 0
        ? files.map((file) => buildProductImagePublicPath(file.filename))
        : undefined,
      this.mapImageUrl(request),
    );
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Soft delete a product as admin' })
  @ApiOkResponse({ description: 'Product deleted successfully.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiForbiddenResponse({ description: 'Only admin users can access this route.' })
  deleteAdminProduct(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.deleteAdminProduct(id);
  }
}
