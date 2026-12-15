-- تصفية الشحن بقت خيار إضافي مع أي طريقة (Partner.shippingPercent > 0)، مش طريقة لوحدها.
-- اسم اتعمل بطريقة «تصفية شحن» يرجع تصفية ثابتة ونسبته وعربياته زي ما هم.
UPDATE "Partner" SET "shareBasis" = 'FIXED' WHERE "shareBasis" = 'SHIPPING';
