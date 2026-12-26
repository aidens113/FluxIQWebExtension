// 200-Website Commercial Industry Symbolic Chrome Lab benchmark suite.
// 20 major commercial industries x 10 unique live HTTP-200-verified public stores each = 200 sites.
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

import { COMMERCE_200_ELECTRONICS_COMPUTING } from "./electronics-computing.mjs";
import { COMMERCE_200_HOME_IMPROVEMENT_TOOLS } from "./home-improvement-tools.mjs";
import { COMMERCE_200_FURNITURE_DECOR } from "./furniture-decor.mjs";
import { COMMERCE_200_FASHION_APPAREL } from "./fashion-apparel.mjs";
import { COMMERCE_200_OUTDOOR_SPORTS } from "./outdoor-sports.mjs";
import { COMMERCE_200_BEAUTY_PERSONAL_CARE } from "./beauty-personal-care.mjs";
import { COMMERCE_200_SPECIALTY_FOOD_BEVERAGE } from "./specialty-food-beverage.mjs";
import { COMMERCE_200_KITCHEN_COOKWARE } from "./kitchen-cookware.mjs";
import { COMMERCE_200_AUTOMOTIVE_PARTS } from "./automotive-parts.mjs";
import { COMMERCE_200_TOYS_HOBBIES_GAMES } from "./toys-hobbies-games.mjs";
import { COMMERCE_200_BOOKS_STATIONERY_OFFICE } from "./books-stationery-office.mjs";
import { COMMERCE_200_MUSICAL_INSTRUMENTS_AUDIO } from "./musical-instruments-audio.mjs";
import { COMMERCE_200_PET_SUPPLIES } from "./pet-supplies.mjs";
import { COMMERCE_200_HEALTH_WELLNESS_SUPPLEMENTS } from "./health-wellness-supplements.mjs";
import { COMMERCE_200_INDUSTRIAL_B2B_MRO } from "./industrial-b2b-mro.mjs";
import { COMMERCE_200_TRAVEL_LUGGAGE_HOSPITALITY } from "./travel-luggage-hospitality.mjs";
import { COMMERCE_200_REAL_ESTATE_HOME_SERVICES } from "./real-estate-home-services.mjs";
import { COMMERCE_200_CRAFTS_ART_SUPPLIES } from "./crafts-art-supplies.mjs";
import { COMMERCE_200_CYCLING_POWERSPORTS_MARINE } from "./cycling-powersports-marine.mjs";
import { COMMERCE_200_WATCHES_EYEWEAR_ACCESSORIES } from "./watches-eyewear-accessories.mjs";

export const COMMERCE_200_BY_INDUSTRY = Object.freeze({
  "electronics-computing": COMMERCE_200_ELECTRONICS_COMPUTING,
  "home-improvement-tools": COMMERCE_200_HOME_IMPROVEMENT_TOOLS,
  "furniture-decor": COMMERCE_200_FURNITURE_DECOR,
  "fashion-apparel": COMMERCE_200_FASHION_APPAREL,
  "outdoor-sports": COMMERCE_200_OUTDOOR_SPORTS,
  "beauty-personal-care": COMMERCE_200_BEAUTY_PERSONAL_CARE,
  "specialty-food-beverage": COMMERCE_200_SPECIALTY_FOOD_BEVERAGE,
  "kitchen-cookware": COMMERCE_200_KITCHEN_COOKWARE,
  "automotive-parts": COMMERCE_200_AUTOMOTIVE_PARTS,
  "toys-hobbies-games": COMMERCE_200_TOYS_HOBBIES_GAMES,
  "books-stationery-office": COMMERCE_200_BOOKS_STATIONERY_OFFICE,
  "musical-instruments-audio": COMMERCE_200_MUSICAL_INSTRUMENTS_AUDIO,
  "pet-supplies": COMMERCE_200_PET_SUPPLIES,
  "health-wellness-supplements": COMMERCE_200_HEALTH_WELLNESS_SUPPLEMENTS,
  "industrial-b2b-mro": COMMERCE_200_INDUSTRIAL_B2B_MRO,
  "travel-luggage-hospitality": COMMERCE_200_TRAVEL_LUGGAGE_HOSPITALITY,
  "real-estate-home-services": COMMERCE_200_REAL_ESTATE_HOME_SERVICES,
  "crafts-art-supplies": COMMERCE_200_CRAFTS_ART_SUPPLIES,
  "cycling-powersports-marine": COMMERCE_200_CYCLING_POWERSPORTS_MARINE,
  "watches-eyewear-accessories": COMMERCE_200_WATCHES_EYEWEAR_ACCESSORIES
});

export const COMMERCE_200_TASKS = Object.freeze([
  ...COMMERCE_200_ELECTRONICS_COMPUTING,
  ...COMMERCE_200_HOME_IMPROVEMENT_TOOLS,
  ...COMMERCE_200_FURNITURE_DECOR,
  ...COMMERCE_200_FASHION_APPAREL,
  ...COMMERCE_200_OUTDOOR_SPORTS,
  ...COMMERCE_200_BEAUTY_PERSONAL_CARE,
  ...COMMERCE_200_SPECIALTY_FOOD_BEVERAGE,
  ...COMMERCE_200_KITCHEN_COOKWARE,
  ...COMMERCE_200_AUTOMOTIVE_PARTS,
  ...COMMERCE_200_TOYS_HOBBIES_GAMES,
  ...COMMERCE_200_BOOKS_STATIONERY_OFFICE,
  ...COMMERCE_200_MUSICAL_INSTRUMENTS_AUDIO,
  ...COMMERCE_200_PET_SUPPLIES,
  ...COMMERCE_200_HEALTH_WELLNESS_SUPPLEMENTS,
  ...COMMERCE_200_INDUSTRIAL_B2B_MRO,
  ...COMMERCE_200_TRAVEL_LUGGAGE_HOSPITALITY,
  ...COMMERCE_200_REAL_ESTATE_HOME_SERVICES,
  ...COMMERCE_200_CRAFTS_ART_SUPPLIES,
  ...COMMERCE_200_CYCLING_POWERSPORTS_MARINE,
  ...COMMERCE_200_WATCHES_EYEWEAR_ACCESSORIES
]);

/** 8 balanced batches of 25 commercial websites each (spanning all 20 industries). */
export const COMMERCE_200_BATCHES = Object.freeze({
  1: Object.freeze(COMMERCE_200_TASKS.slice(0, 25)),
  2: Object.freeze(COMMERCE_200_TASKS.slice(25, 50)),
  3: Object.freeze(COMMERCE_200_TASKS.slice(50, 75)),
  4: Object.freeze(COMMERCE_200_TASKS.slice(75, 100)),
  5: Object.freeze(COMMERCE_200_TASKS.slice(100, 125)),
  6: Object.freeze(COMMERCE_200_TASKS.slice(125, 150)),
  7: Object.freeze(COMMERCE_200_TASKS.slice(150, 175)),
  8: Object.freeze(COMMERCE_200_TASKS.slice(175, 200))
});
