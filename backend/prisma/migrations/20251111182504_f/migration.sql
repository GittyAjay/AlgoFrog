-- CreateTable
CREATE TABLE "UserSession" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActive" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "label" VARCHAR(120),

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlgorithmRun" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "language" VARCHAR(32) NOT NULL,
    "code" TEXT NOT NULL,
    "inputPayload" JSONB NOT NULL,
    "trace" JSONB NOT NULL,
    "summary" JSONB,
    "sessionId" TEXT,

    CONSTRAINT "AlgorithmRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiExplanation" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prompt" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "runId" TEXT NOT NULL,

    CONSTRAINT "AiExplanation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SharedReplay" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" VARCHAR(120) NOT NULL,
    "runId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "SharedReplay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SharedReplay_slug_key" ON "SharedReplay"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "SharedReplay_runId_key" ON "SharedReplay"("runId");

-- AddForeignKey
ALTER TABLE "AlgorithmRun" ADD CONSTRAINT "AlgorithmRun_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "UserSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiExplanation" ADD CONSTRAINT "AiExplanation_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AlgorithmRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SharedReplay" ADD CONSTRAINT "SharedReplay_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AlgorithmRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
