const CURATED_EXPERIENCES = [
  {
    slug: "organic-farming",
    title: "Organic Farming",
    category: "Farming Experiences",
  },
  {
    slug: "village-cooking",
    title: "Village Cooking",
    category: "Traditional Food",
  },
  {
    slug: "pottery-workshops",
    title: "Pottery Workshops",
    category: "Cultural Experiences",
  },
  {
    slug: "bullock-cart-rides",
    title: "Bullock Cart Rides",
    category: "Village Lifestyle",
  },
  {
    slug: "dairy-farming",
    title: "Dairy Farming",
    category: "Village Lifestyle",
  },
  {
    slug: "nature-walks",
    title: "Nature Walks",
    category: "Nature and Wildlife",
  },
  {
    slug: "coffee-pepper-estate-harvest",
    title: "Coffee & Pepper Harvest",
    category: "Farming Experiences",
  },
  {
    slug: "ayurvedic-spice-sadya",
    title: "Spice Garden & Plantain Sadya",
    category: "Traditional Food",
  },
  {
    slug: "tirthan-orchard-river-trek",
    title: "Orchard Ridge & River Trek",
    category: "Adventure Activities",
  },
  {
    slug: "aravalli-stepwell-cycling",
    title: "Aravalli Village Cycling Trail",
    category: "Adventure Activities",
  },
  {
    slug: "wayanad-canopy-birding",
    title: "Spice Canopy & Birding Dawn",
    category: "Nature and Wildlife",
  },
  {
    slug: "baul-folk-courtyard-evening",
    title: "Baul Folk & Craft Courtyard",
    category: "Cultural Experiences",
  },
];

const EXPERIENCE_ALIASES = {
  "pottery-workshop": "pottery-workshops",
  "traditional-cooking": "village-cooking",
  "village-walk": "nature-walks",
  "harvesting-experience": "organic-farming",
  "handicraft-making": "pottery-workshops",
};

const VALID_SLUGS = new Set(CURATED_EXPERIENCES.map((e) => e.slug));

function resolveExperienceSlug(raw) {
  if (!raw || typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (VALID_SLUGS.has(normalized)) return normalized;
  if (EXPERIENCE_ALIASES[normalized]) return EXPERIENCE_ALIASES[normalized];
  return null;
}

function getExperienceBySlug(slug) {
  const resolved = resolveExperienceSlug(slug);
  if (!resolved) return null;
  return CURATED_EXPERIENCES.find((e) => e.slug === resolved) || null;
}

module.exports = {
  CURATED_EXPERIENCES,
  EXPERIENCE_ALIASES,
  resolveExperienceSlug,
  getExperienceBySlug,
};
