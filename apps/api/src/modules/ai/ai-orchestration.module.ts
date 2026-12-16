import { Global, Module } from '@nestjs/common';
import { AiOrchestrationService } from './ai-orchestration.service';

@Global()
@Module({
  providers: [AiOrchestrationService],
  exports: [AiOrchestrationService],
})
export class AiOrchestrationModule {}
