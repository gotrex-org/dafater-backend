-- مركز الإشعارات: كل إشعار محفوظ لكل مستخدم مع وقت قراءته
CREATE TABLE "Notification" (
  "id"        SERIAL PRIMARY KEY,
  "uid"       TEXT NOT NULL,
  "userId"    INTEGER NOT NULL,
  "title"     TEXT NOT NULL,
  "body"      TEXT NOT NULL,
  "url"       TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt"    TIMESTAMP(3),
  CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Notification_uid_key" ON "Notification"("uid");
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
