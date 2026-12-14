-- طلبات الحذف من غير المالك، بانتظار موافقته
CREATE TABLE "DeleteRequest" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "summary" TEXT,
    "requestedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeleteRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DeleteRequest_uid_key" ON "DeleteRequest"("uid");
CREATE UNIQUE INDEX "DeleteRequest_path_key" ON "DeleteRequest"("path");
ALTER TABLE "DeleteRequest" ADD CONSTRAINT "DeleteRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
