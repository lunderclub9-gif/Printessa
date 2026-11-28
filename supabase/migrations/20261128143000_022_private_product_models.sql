-- 022 — les modèles 3D des produits ne sont plus exposés comme bucket public.
-- Les visiteurs peuvent obtenir un lien signé uniquement pour un modèle lié
-- à un produit publié. Le propriétaire conserve l'accès aux modèles de brouillon.

UPDATE storage.buckets
SET public = false
WHERE id = 'product-models';

-- Les images de catalogue restent publiques. Les modèles 3D ont leurs propres
-- règles de lecture, car ils peuvent contenir des créations non publiées.
DROP POLICY IF EXISTS "public_read_product_storage" ON storage.objects;
CREATE POLICY "public_read_product_storage" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "owner_read_product_models" ON storage.objects;
CREATE POLICY "owner_read_product_models" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'product-models' AND public.is_owner());

DROP POLICY IF EXISTS "published_read_product_models" ON storage.objects;
CREATE POLICY "published_read_product_models" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'product-models'
    AND EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.status = 'published'
        AND right(p.model_url, length('/product-models/' || storage.objects.name))
          = '/product-models/' || storage.objects.name
    )
  );
