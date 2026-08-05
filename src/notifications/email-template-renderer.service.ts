import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import Handlebars, { type TemplateDelegate } from 'handlebars';
import { EmailTemplateKey } from '../database/entities';

type TemplateContext = Record<string, unknown>;

const TEMPLATE_FILE_BY_KEY: Record<EmailTemplateKey, string> = {
  [EmailTemplateKey.ORDER_CREATED]: 'order-created.hbs',
  [EmailTemplateKey.ORDER_PROCESSING]: 'order-processing.hbs',
  [EmailTemplateKey.ORDER_REJECTED]: 'order-rejected.hbs',
  [EmailTemplateKey.DAILY_REVENUE_REPORT]: 'daily-revenue-report.hbs',
};

@Injectable()
export class EmailTemplateRendererService {
  private readonly handlebars = Handlebars.create();
  private readonly compiledTemplateCache = new Map<EmailTemplateKey, TemplateDelegate>();

  constructor() {
    this.registerHelpers();
  }

  render(templateKey: EmailTemplateKey, context: TemplateContext): string {
    const compiledTemplate = this.getCompiledTemplate(templateKey);
    return compiledTemplate(context);
  }

  private getCompiledTemplate(
    templateKey: EmailTemplateKey,
  ): TemplateDelegate {
    const cachedTemplate = this.compiledTemplateCache.get(templateKey);

    if (cachedTemplate) {
      return cachedTemplate;
    }

    const templateSource = readFileSync(this.resolveTemplatePath(templateKey), 'utf-8');
    const compiledTemplate = this.handlebars.compile(templateSource);
    this.compiledTemplateCache.set(templateKey, compiledTemplate);

    return compiledTemplate;
  }

  private resolveTemplatePath(templateKey: EmailTemplateKey): string {
    const templateFileName = TEMPLATE_FILE_BY_KEY[templateKey];
    const candidatePaths = [
      join(process.cwd(), 'src', 'notifications', 'templates', templateFileName),
      join(
        process.cwd(),
        'dist',
        'src',
        'notifications',
        'templates',
        templateFileName,
      ),
    ];

    const matchedPath = candidatePaths.find((path) => existsSync(path));

    if (!matchedPath) {
      throw new Error(`Email template file not found for ${templateKey}`);
    }

    return matchedPath;
  }

  private registerHelpers(): void {
    this.handlebars.registerHelper('formatCurrency', (value: unknown) => {
      const amount = typeof value === 'number' ? value : Number(value ?? 0);
      return amount.toLocaleString('vi-VN');
    });

    this.handlebars.registerHelper('formatDateTime', (value: unknown) => {
      if (typeof value !== 'string' && !(value instanceof Date)) {
        return '';
      }

      const date = value instanceof Date ? value : new Date(value);
      return date.toLocaleString('vi-VN');
    });
  }
}
