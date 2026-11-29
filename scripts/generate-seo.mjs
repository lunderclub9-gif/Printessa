import fs from 'node:fs'
import path from 'node:path'
import { loadEnv } from 'vite'

// Vite charge automatiquement les fichiers .env pendant `vite build`, mais ce
// script Node indépendant ne les reçoit pas. Chargeons le même environnement
// de production, puis laissons les variables injectées par Vercel (process.env)
// prendre priorité sur les valeurs des fichiers locaux.
const fileEnv = loadEnv('production', process.cwd(), '')
const env = { ...fileEnv, ...process.env }

const supabaseUrl = env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '')
const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim()
const configuredSiteUrl = env.VITE_SITE_URL?.trim()
const PAGE_SIZE = 1000

if (!supabaseUrl || !anonKey) {
  const message = '[SEO] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY manquants : le storefront ne peut pas fonctionner sans sa configuration Supabase.'
  if (process.env.VERCEL === '1') throw new Error(message)
  console.warn(message + ' Génération SEO ignorée pour un build local non configuré.')
  process.exit(0)
}

const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
async function fetchRows(table, query) {
  const rows = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, {
      headers: { ...headers, 'Range-Unit': 'items', Range: `${offset}-${offset + PAGE_SIZE - 1}` },
    })
    if (!response.ok) {
      const body = await response.text()
      let details = {}
      try { details = JSON.parse(body) } catch { /* keep the raw response for diagnostics */ }
      const error = new Error(`[SEO] Supabase ${table}: HTTP ${response.status} ${body}`)
      error.status = response.status
      error.code = details.code
      throw error
    }
    const page = await response.json()
    if (!Array.isArray(page)) throw new Error(`[SEO] Supabase ${table}: réponse inattendue (un tableau était attendu).`)
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}

async function fetchOptionalSeoRows(table, query, label, missingColumns) {
  try {
    return await fetchRows(table, query)
  } catch (error) {
    const missingColumn = error.code === '42703'
      || error.code === 'PGRST204'
      || (error.status === 400 && /column .* does not exist|could not find .*column/i.test(error.message))
    const namesExpected = missingColumns.some((column) => error.message.includes(column))
    if (!missingColumn || !namesExpected) throw error
    console.warn(`[SEO] ${label} indisponible : appliquez la migration correspondante.`)
    return []
  }
}

const settings = await fetchRows('store_settings', 'select=key,value&key=in.(seo_title,seo_description,seo_keywords,seo_site_url)')
const settingsMap = Object.fromEntries(settings.map((row) => [row.key, row.value ?? '']))
const siteUrl = (configuredSiteUrl || settingsMap.seo_site_url || '').replace(/\/$/, '')
let validSiteUrl = false
try {
  const parsedSiteUrl = new URL(siteUrl)
  validSiteUrl = parsedSiteUrl.protocol === 'https:'
    && parsedSiteUrl.hostname.includes('.')
    && !/\.(?:example|invalid|test|localhost)$/i.test(parsedSiteUrl.hostname)
    && !['example.com', 'www.example.com'].includes(parsedSiteUrl.hostname.toLowerCase())
    && !parsedSiteUrl.username
    && !parsedSiteUrl.password
    && !parsedSiteUrl.search
    && !parsedSiteUrl.hash
} catch {
  validSiteUrl = false
}
if (!validSiteUrl) {
  const message = '[SEO] URL publique absente ou invalide. Le déploiement initial continue sans génération SEO ; renseignez VITE_SITE_URL après attribution du domaine Vercel pour activer les pages SEO, le sitemap et robots.txt.'
  console.warn(message)
  process.exit(0)
}

const [products, categories, productKeywords, categorySeo] = await Promise.all([
  fetchRows('products', 'select=id,name,slug,sku,description,price_dzd,stock_quantity,made_to_order,status,seo_title,seo_description,updated_at,category_id&status=eq.published&order=updated_at.desc'),
  fetchRows('categories', 'select=id,name,slug,description&is_active=eq.true'),
  fetchOptionalSeoRows('products', 'select=id,seo_keywords&status=eq.published', 'products.seo_keywords', ['seo_keywords']),
  fetchOptionalSeoRows('categories', 'select=id,seo_title,seo_description,seo_keywords&is_active=eq.true', 'métadonnées SEO des catégories', ['seo_title', 'seo_description', 'seo_keywords']),
])
const productKeywordsById = new Map(productKeywords.map((row) => [row.id, row.seo_keywords || []]))
const categorySeoById = new Map(categorySeo.map((row) => [row.id, row]))
const images = products.length
  ? await fetchRows('product_images', `select=product_id,image_url,alt_text,is_primary&product_id=in.(${products.map((item) => item.id).join(',')})`)
  : []
const imageByProduct = new Map()
for (const image of images) {
  const list = imageByProduct.get(image.product_id) || []
  list.push(image)
  imageByProduct.set(image.product_id, list)
}

const dist = path.resolve('dist')
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const esc = (value = '') => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const jsonLd = (value) => JSON.stringify(value).replace(/</g, '\\u003c')
const safeLastmod = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}
// A database slug is data, not a trusted filesystem path. Keep each generated
// page inside its intended route directory and skip malformed path segments.
const isSafeSlug = (value) =>
  typeof value === 'string' && value.length > 0 && value !== '.' && value !== '..' && !value.includes('/') && !value.includes('\\') && !value.includes(String.fromCharCode(0))
function pageHtml({ title, description, keywords = [], canonical, image, schema, type = 'website' }) {
  let html = template
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`)
  html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${esc(description)}" />`)
  html = html.replace(/<meta\s+property=["']og:[^>]*>/gi, '')
  html = html.replace(/<meta\s+name=["']twitter:[^>]*>/gi, '')
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '')
  const extras = [
    `<meta name="keywords" content="${esc(keywords.join(', '))}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    ...(image ? [`<meta property="og:image" content="${esc(image)}" />`] : []),
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    ...(image ? [`<meta name="twitter:image" content="${esc(image)}" />`] : []),
    `<script type="application/ld+json">${jsonLd(schema)}</script>`,
  ].join('\n    ')
  return html.replace('</head>', `    ${extras}\n  </head>`)
}

const globalTitle = settingsMap.seo_title || `PRINTESSA · STUDIO 3D — Impression 3D en Algérie`
const globalDescription = settingsMap.seo_description || 'Impression 3D et fabrication sur mesure en Algérie. Découvrez le catalogue PRINTESSA · STUDIO 3D.'
const globalKeywords = (settingsMap.seo_keywords || '').split(',').map((word) => word.trim()).filter(Boolean)
fs.writeFileSync(path.join(dist, 'index.html'), pageHtml({
  title: globalTitle,
  description: globalDescription,
  keywords: globalKeywords,
  canonical: `${siteUrl}/boutique`,
  schema: { '@context': 'https://schema.org', '@type': 'Store', name: "PRINTESSA · STUDIO 3D", url: `${siteUrl}/boutique`, description: globalDescription, areaServed: { '@type': 'Country', name: 'Algeria' } },
}))

const staticPages = [
  { path: 'sur-mesure', title: 'Fabrication sur mesure | PRINTESSA · STUDIO 3D', description: 'Décrivez votre projet et demandez une fabrication 3D sur mesure en Algérie.' },
  { path: 'informations', title: 'Informations et politiques | PRINTESSA · STUDIO 3D', description: 'Retrouvez les informations, conditions et politiques de PRINTESSA · STUDIO 3D.' },
]
for (const page of staticPages) {
  const filename = path.join(dist, 'boutique', `${page.path}.html`)
  fs.mkdirSync(path.dirname(filename), { recursive: true })
  fs.writeFileSync(filename, pageHtml({ title: page.title, description: page.description, canonical: `${siteUrl}/boutique/${page.path}`, schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: page.title, description: page.description, url: `${siteUrl}/boutique/${page.path}` } }))
}

const urls = [
  { loc: `${siteUrl}/boutique`, changefreq: 'weekly', priority: '1.0' },
  { loc: `${siteUrl}/boutique/produits`, changefreq: 'daily', priority: '0.9' },
  { loc: `${siteUrl}/boutique/sur-mesure`, changefreq: 'monthly', priority: '0.7' },
  { loc: `${siteUrl}/boutique/informations`, changefreq: 'monthly', priority: '0.4' },
]

const listingPath = path.join(dist, 'boutique', 'produits.html')
fs.mkdirSync(path.dirname(listingPath), { recursive: true })
fs.writeFileSync(listingPath, pageHtml({ title: settingsMap.seo_title || 'Boutique | PRINTESSA · STUDIO 3D', description: globalDescription, keywords: globalKeywords, canonical: `${siteUrl}/boutique/produits`, schema: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Boutique PRINTESSA · STUDIO 3D', url: `${siteUrl}/boutique/produits`, mainEntity: { '@type': 'ItemList', itemListElement: products.filter((product) => isSafeSlug(product.slug)).map((product, index) => ({ '@type': 'ListItem', position: index + 1, url: `${siteUrl}/boutique/produits/${encodeURIComponent(product.slug)}`, name: product.name })) } } }))

for (const product of products) {
  if (!isSafeSlug(product.slug)) continue
  const productUrl = `${siteUrl}/boutique/produits/${encodeURIComponent(product.slug)}`
  const productImages = (imageByProduct.get(product.id) || []).sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
  const image = productImages[0]?.image_url || undefined
  const description = product.seo_description || product.description || `${product.name} disponible chez PRINTESSA · STUDIO 3D en Algérie.`
  const title = product.seo_title || `${product.name} | PRINTESSA · STUDIO 3D`
  const schema = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, description,
    sku: product.sku || product.id, url: productUrl, ...(image ? { image: productImages.map((item) => item.image_url) } : {}),
    offers: { '@type': 'Offer', priceCurrency: 'DZD', price: product.price_dzd, availability: product.made_to_order ? 'https://schema.org/PreOrder' : product.stock_quantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: productUrl },
  }
  const filename = path.join(dist, 'boutique', 'produits', `${product.slug}.html`)
  fs.mkdirSync(path.dirname(filename), { recursive: true })
  fs.writeFileSync(filename, pageHtml({ title, description, keywords: productKeywordsById.get(product.id) || [], canonical: productUrl, image, schema, type: 'product' }))
  urls.push({ loc: productUrl, lastmod: product.updated_at, changefreq: 'weekly', priority: '0.8' })
}

for (const category of categories) {
  if (!isSafeSlug(category.slug)) continue
  const categoryUrl = `${siteUrl}/boutique/categories/${encodeURIComponent(category.slug)}`
  const categoryProducts = products.filter((product) => product.category_id === category.id && isSafeSlug(product.slug))
  const seo = categorySeoById.get(category.id) || {}
  const description = seo.seo_description || category.description || `Découvrez les produits de la catégorie ${category.name} chez PRINTESSA · STUDIO 3D.`
  const title = seo.seo_title || `${category.name} | PRINTESSA · STUDIO 3D`
  const schema = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: category.name, description, url: categoryUrl, mainEntity: { '@type': 'ItemList', itemListElement: categoryProducts.map((product, index) => ({ '@type': 'ListItem', position: index + 1, url: `${siteUrl}/boutique/produits/${encodeURIComponent(product.slug)}`, name: product.name })) } }
  const filename = path.join(dist, 'boutique', 'categories', `${category.slug}.html`)
  fs.mkdirSync(path.dirname(filename), { recursive: true })
  fs.writeFileSync(filename, pageHtml({ title, description, keywords: seo.seo_keywords || [], canonical: categoryUrl, schema }))
  urls.push({ loc: categoryUrl, changefreq: 'weekly', priority: '0.7' })
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((item) => `  <url><loc>${esc(item.loc)}</loc>${safeLastmod(item.lastmod) ? `<lastmod>${safeLastmod(item.lastmod)}</lastmod>` : ''}<changefreq>${item.changefreq}</changefreq><priority>${item.priority}</priority></url>`).join('\n')}\n</urlset>\n`
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap)
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /boutique/\nDisallow: /admin\nDisallow: /boutique/panier\nDisallow: /boutique/commande\nDisallow: /boutique/suivi\nSitemap: ${siteUrl}/sitemap.xml\n`)
console.log(`[SEO] Pages statiques générées : ${products.length} produits, ${categories.length} catégories. Sitemap et robots.txt prêts.`)
