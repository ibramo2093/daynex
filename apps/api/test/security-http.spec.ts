import { ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ResponseEnvelopeInterceptor } from '../src/common/interceptors/response-envelope.interceptor';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { AuthController } from '../src/modules/auth/auth.controller';
import { AuthService } from '../src/modules/auth/auth.service';
import { JwtAuthGuard } from '../src/modules/auth/jwt-auth.guard';
import { CreateWorkspaceDto } from '../src/modules/workspaces/dto/workspace.dto';
import { WorkspaceController } from '../src/modules/workspaces/workspace.controller';
import { WorkspaceService } from '../src/modules/workspaces/workspace.service';

describe('HTTP Security, Validation, CSRF & Swagger Integration', () => {
  let app: any;
  let jwtService: JwtService;

  beforeAll(async () => {
    const prismaMock = {
      user: { findUnique: vi.fn(), create: vi.fn() },
      workspace: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() },
      auditEvent: { create: vi.fn() },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'test-jwt-secret' })],
        }),
        JwtModule.register({ secret: 'test-jwt-secret' }),
      ],
      controllers: [AuthController, WorkspaceController],
      providers: [
        AuthService,
        WorkspaceService,
        JwtAuthGuard,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: { record: vi.fn() } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('rejects unauthenticated requests to protected routes with typed UNAUTHORIZED envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/workspaces').expect(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects unknown DTO fields via ValidationPipe (mass assignment protection)', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        {
          type: 'PROGRAMMING',
          name: 'Cloud',
          unexpectedAdminFlag: true,
        },
        { type: 'body', metatype: CreateWorkspaceDto },
      ),
    ).rejects.toThrow();
  });

  it('blocks cookie-authenticated mutations without matching X-CSRF-Token', async () => {
    const token = await jwtService.signAsync({
      sub: 'user-1',
      email: 'a@b.com',
      name: 'A',
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Cookie', [`daynex_session=${token}`, 'daynex_csrf=expected-csrf'])
      .send({ type: 'PROGRAMMING', name: 'Cloud' })
      .expect(403);

    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('generates valid Swagger OpenAPI v1 specification', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('DAYNEX API').setVersion('1.0.0').build(),
    );
    expect(doc.paths['/api/v1/workspaces']).toBeDefined();
    expect(doc.paths['/api/v1/auth/login']).toBeDefined();
  });
});
