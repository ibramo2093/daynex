export enum WorkspaceType {
  PROGRAMMING = 'PROGRAMMING',
  INSTITUTE = 'INSTITUTE',
}

export enum LearningPathStatus {
  PLANNED = 'PLANNED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  DEFERRED = 'DEFERRED',
}

export enum TopicStatus {
  PLANNED = 'PLANNED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  DEFERRED = 'DEFERRED',
}

export enum ResourceType {
  PDF = 'PDF',
  VIDEO = 'VIDEO',
  LINK = 'LINK',
  NOTE = 'NOTE',
}

export enum StudyTaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  SKIPPED = 'SKIPPED',
  MISSED = 'MISSED',
}

export enum StudySessionOutcome {
  COMPLETED = 'COMPLETED',
  PAUSED = 'PAUSED',
  INTERRUPTED = 'INTERRUPTED',
  SKIPPED = 'SKIPPED',
}

export enum QuizStatus {
  QUEUED = 'QUEUED',
  GENERATING = 'GENERATING',
  VALIDATING = 'VALIDATING',
  READY = 'READY',
  REJECTED = 'REJECTED',
  FAILED = 'FAILED',
}

export enum QuestionType {
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  SHORT_ANSWER = 'SHORT_ANSWER',
  SCENARIO = 'SCENARIO',
}

export enum DriveConnectionStatus {
  CONNECTED = 'CONNECTED',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
  DISCONNECTED = 'DISCONNECTED',
}

export enum ProposalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum CourseRecommendationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SAVED = 'SAVED',
  DISMISSED = 'DISMISSED',
}

export enum ApprovalDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum DailyPlanStatus {
  DRAFT = 'DRAFT',
  PROPOSED = 'PROPOSED',
  CONFIRMED = 'CONFIRMED',
  REJECTED = 'REJECTED',
}

export enum PdfExtractionStatus {
  QUEUED = 'QUEUED',
  EXTRACTING = 'EXTRACTING',
  EXTRACTED = 'EXTRACTED',
  OCR_REQUIRED = 'OCR_REQUIRED',
  FAILED = 'FAILED',
}
