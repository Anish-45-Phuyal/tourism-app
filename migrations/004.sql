ALTER TABLE payments ADD COLUMN discount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN platform_fee INTEGER NOT NULL DEFAULT 0;
INSERT INTO settings VALUES
  ('subscriptionPrice','999'),('promotionPrice','499'),
  ('commissionPercent','0'),('couponCode',''),('couponPercent','0');
