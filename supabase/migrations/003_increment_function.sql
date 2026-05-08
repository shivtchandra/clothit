-- Add function to increment brand clicks atomically
CREATE OR REPLACE FUNCTION increment_brand_clicks(brand_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE brands
  SET 
    total_clicks = total_clicks + 1,
    last_click_at = NOW(),
    updated_at = NOW()
  WHERE id = brand_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
