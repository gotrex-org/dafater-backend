-- فاتورة بيع معلقة: بدون تأثير لحد ما تترحّل
ALTER TABLE "Invoice" ADD COLUMN "pending" BOOLEAN NOT NULL DEFAULT false;
