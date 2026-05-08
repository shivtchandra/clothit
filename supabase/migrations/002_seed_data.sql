-- Seed Categories
INSERT INTO categories (name, slug, display_order) VALUES
  ('Streetwear', 'streetwear', 1),
  ('Formals', 'formals', 2),
  ('Ethnic / Fusion', 'ethnic-fusion', 3),
  ('Athleisure', 'athleisure', 4),
  ('Accessories', 'accessories', 5),
  ('Footwear', 'footwear', 6),
  ('Kids', 'kids', 7),
  ('Lifestyle / Merch', 'lifestyle-merch', 8);

-- Seed Tags: Streetwear - Fit
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('Oversized', 'oversized', 'fit', 'streetwear'),
  ('Boxy', 'boxy', 'fit', 'streetwear'),
  ('Relaxed', 'relaxed', 'fit', 'streetwear'),
  ('Regular', 'regular', 'fit', 'streetwear'),
  ('Tailored-street', 'tailored-street', 'fit', 'streetwear');

-- Seed Tags: Streetwear - Drop Model
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('Limited Drops', 'limited-drops', 'drop_model', 'streetwear'),
  ('Seasonal Drops', 'seasonal-drops', 'drop_model', 'streetwear'),
  ('Always-on Catalog', 'always-on-catalog', 'drop_model', 'streetwear'),
  ('BOGO / Bundle-heavy', 'bogo-bundle', 'drop_model', 'streetwear');

-- Seed Tags: Streetwear - Aesthetic
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('Graphic-heavy', 'graphic-heavy', 'aesthetic', 'streetwear'),
  ('Minimal', 'minimal', 'aesthetic', 'streetwear'),
  ('Techwear', 'techwear', 'aesthetic', 'streetwear'),
  ('Dark / Gothic', 'dark-gothic', 'aesthetic', 'streetwear'),
  ('Old-money', 'old-money', 'aesthetic', 'streetwear'),
  ('Pop-culture', 'pop-culture', 'aesthetic', 'streetwear'),
  ('Spiritual / Cultural', 'spiritual-cultural', 'aesthetic', 'streetwear'),
  ('Sports / Motorsport', 'sports-motorsport', 'aesthetic', 'streetwear'),
  ('Anime / Fandom', 'anime-fandom', 'aesthetic', 'streetwear'),
  ('Sarcastic / Meme', 'sarcastic-meme', 'aesthetic', 'streetwear');

-- Seed Tags: Streetwear - Fabric
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('180-200 GSM', '180-200-gsm', 'fabric', 'streetwear'),
  ('220-240 GSM', '220-240-gsm', 'fabric', 'streetwear'),
  ('260-280 GSM', '260-280-gsm', 'fabric', 'streetwear'),
  ('300+ GSM', '300-plus-gsm', 'fabric', 'streetwear'),
  ('Corduroy', 'corduroy', 'fabric', 'streetwear'),
  ('Denim-heavy', 'denim-heavy', 'fabric', 'streetwear'),
  ('Cotton Basics', 'cotton-basics', 'fabric', 'streetwear'),
  ('Blended / Performance', 'blended-performance', 'fabric', 'streetwear');

-- Seed Tags: Formals - Product Focus
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('Shirts', 'shirts', 'product_focus', 'formals'),
  ('Trousers', 'trousers', 'product_focus', 'formals'),
  ('Chinos', 'chinos', 'product_focus', 'formals'),
  ('Blazers', 'blazers', 'product_focus', 'formals'),
  ('Co-ords', 'co-ords', 'product_focus', 'formals');

-- Seed Tags: Formals - Fit
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('Slim', 'slim', 'fit', 'formals'),
  ('Regular Fit', 'regular-formal', 'fit', 'formals'),
  ('Tailored', 'tailored', 'fit', 'formals'),
  ('Made-to-measure', 'made-to-measure', 'fit', 'formals');

-- Seed Tags: Formals - Use Case
INSERT INTO tags (name, slug, category, applicable_to) VALUES
  ('Office Daily', 'office-daily', 'use_case', 'formals'),
  ('Startup Casual', 'startup-casual', 'use_case', 'formals'),
  ('Business Formal', 'business-formal', 'use_case', 'formals'),
  ('Wedding / Occasion', 'wedding-occasion', 'use_case', 'formals'),
  ('Travel-friendly', 'travel-friendly', 'use_case', 'formals');
