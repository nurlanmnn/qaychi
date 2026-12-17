-- Removes the Qaychi demo data (ids 900000-900999, phones +994 50 000 xx xx). Real shops are untouched.
BEGIN;
DELETE FROM appointments WHERE shop_id BETWEEN 900000 AND 900999 OR customer_phone LIKE '+99450000%';
DELETE FROM customer_flags WHERE shop_id BETWEEN 900000 AND 900999;
DELETE FROM work_photos WHERE shop_id BETWEEN 900000 AND 900999;
DELETE FROM shops WHERE id BETWEEN 900000 AND 900999;
COMMIT;
